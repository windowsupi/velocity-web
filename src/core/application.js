export class Plugin {
  constructor(name, options = {}) {
    this.name = name;
    this.options = options;
    this.installed = false;
  }

  install(app) {
    if (this.installed) {
      console.warn(`Plugin ${this.name} is already installed`);
      return;
    }

    this.installed = true;
  }

  uninstall(app) {
    this.installed = false;
  }
}

export class PluginManager {
  constructor() {
    this.plugins = new Map();
  }

  register(plugin) {
    if (this.plugins.has(plugin.name)) {
      throw new Error(`Plugin ${plugin.name} is already registered`);
    }

    this.plugins.set(plugin.name, plugin);
    return this;
  }

  install(app, pluginName) {
    const plugin = this.plugins.get(pluginName);

    if (!plugin) {
      throw new Error(`Plugin ${pluginName} not found`);
    }

    plugin.install(app);
    return this;
  }

  uninstall(app, pluginName) {
    const plugin = this.plugins.get(pluginName);

    if (!plugin) {
      throw new Error(`Plugin ${pluginName} not found`);
    }

    plugin.uninstall(app);
    return this;
  }

  has(pluginName) {
    return this.plugins.has(pluginName);
  }

  get(pluginName) {
    return this.plugins.get(pluginName);
  }

  getAll() {
    return Array.from(this.plugins.values());
  }

  clear() {
    this.plugins.clear();
  }
}

export function createPlugin(name, install, options = {}) {
  return new Plugin(name, { ...options, install });
}

export class Application {
  constructor(options = {}) {
    this.options = options;
    this.plugins = new PluginManager();
    this.components = new Map();
    this.directives = new Map();
    this.filters = new Map();
    this.mixins = [];
    this.config = {
      errorHandler: options.errorHandler || null,
      warnHandler: options.warnHandler || null,
      performance: options.performance || false
    };
  }

  use(plugin, options = {}) {
    if (typeof plugin === 'function') {
      plugin(this, options);
    } else if (plugin && typeof plugin.install === 'function') {
      plugin.install(this, options);
    }

    return this;
  }

  component(name, component) {
    if (component) {
      this.components.set(name, component);
      return this;
    }
    return this.components.get(name);
  }

  directive(name, directive) {
    if (directive) {
      this.directives.set(name, directive);
      return this;
    }
    return this.directives.get(name);
  }

  filter(name, filter) {
    if (filter) {
      this.filters.set(name, filter);
      return this;
    }
    return this.filters.get(name);
  }

  mixin(mixin) {
    this.mixins.push(mixin);
    return this;
  }

  mount(selector) {
    const element = typeof selector === 'string' ? document.querySelector(selector) : selector;

    if (!element) {
      throw new Error('Mount target not found');
    }

    return this;
  }

  unmount() {
    return this;
  }

  provide(key, value) {
    if (!this._provided) {
      this._provided = {};
    }
    this._provided[key] = value;
    return this;
  }

  inject(key) {
    return this._provided ? this._provided[key] : undefined;
  }
}

export function createApp(options) {
  return new Application(options);
}

export class Directive {
  constructor(name, hooks = {}) {
    this.name = name;
    this.mounted = hooks.mounted || null;
    this.updated = hooks.updated || null;
    this.unmounted = hooks.unmounted || null;
    this.beforeMount = hooks.beforeMount || null;
    this.beforeUpdate = hooks.beforeUpdate || null;
    this.beforeUnmount = hooks.beforeUnmount || null;
  }

  bind(element, binding, vnode) {
    if (this.beforeMount) {
      this.beforeMount(element, binding, vnode);
    }
  }

  inserted(element, binding, vnode) {
    if (this.mounted) {
      this.mounted(element, binding, vnode);
    }
  }

  update(element, binding, vnode, oldVnode) {
    if (this.beforeUpdate) {
      this.beforeUpdate(element, binding, vnode, oldVnode);
    }
  }

  componentUpdated(element, binding, vnode, oldVnode) {
    if (this.updated) {
      this.updated(element, binding, vnode, oldVnode);
    }
  }

  unbind(element, binding, vnode) {
    if (this.beforeUnmount) {
      this.beforeUnmount(element, binding, vnode);
    }
    if (this.unmounted) {
      this.unmounted(element, binding, vnode);
    }
  }
}

export function defineDirective(name, hooks) {
  return new Directive(name, hooks);
}

export class Filter {
  constructor(name, fn) {
    this.name = name;
    this.fn = fn;
  }

  apply(value, ...args) {
    return this.fn(value, ...args);
  }
}

export function defineFilter(name, fn) {
  return new Filter(name, fn);
}

export const builtInFilters = {
  uppercase: (value) => String(value).toUpperCase(),
  lowercase: (value) => String(value).toLowerCase(),
  capitalize: (value) => {
    const str = String(value);
    return str.charAt(0).toUpperCase() + str.slice(1);
  },
  truncate: (value, length = 50, suffix = '...') => {
    const str = String(value);
    if (str.length <= length) return str;
    return str.slice(0, length - suffix.length) + suffix;
  },
  currency: (value, symbol = '$', decimals = 2) => {
    const num = parseFloat(value);
    if (isNaN(num)) return value;
    return symbol + num.toFixed(decimals);
  },
  date: (value, format = 'YYYY-MM-DD') => {
    const d = new Date(value);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return format.replace('YYYY', year).replace('MM', month).replace('DD', day);
  },
  json: (value, indent = 2) => {
    return JSON.stringify(value, null, indent);
  },
  reverse: (value) => {
    if (Array.isArray(value)) return [...value].reverse();
    return String(value).split('').reverse().join('');
  },
  join: (value, separator = ', ') => {
    if (Array.isArray(value)) return value.join(separator);
    return value;
  },
  slice: (value, start, end) => {
    if (Array.isArray(value)) return value.slice(start, end);
    return String(value).slice(start, end);
  },
  default: (value, defaultValue) => {
    return value || defaultValue;
  }
};

export class Mixin {
  constructor(options = {}) {
    this.data = options.data || null;
    this.methods = options.methods || {};
    this.computed = options.computed || {};
    this.lifecycle = options.lifecycle || {};
    this.watchers = options.watchers || {};
  }

  apply(component) {
    if (this.data) {
      const mixinData = typeof this.data === 'function' ? this.data() : this.data;
      component.state = { ...mixinData, ...component.state };
    }

    if (this.methods) {
      component.methods = { ...this.methods, ...component.methods };
    }

    if (this.computed) {
      component.computed = { ...this.computed, ...component.computed };
    }

    if (this.lifecycle) {
      Object.entries(this.lifecycle).forEach(([hook, fn]) => {
        const original = component.lifecycle[hook];
        component.lifecycle[hook] = function(...args) {
          fn.apply(this, args);
          if (original) {
            original.apply(this, args);
          }
        };
      });
    }

    if (this.watchers) {
      component.watchers = { ...this.watchers, ...component.watchers };
    }

    return component;
  }
}

export function defineMixin(options) {
  return new Mixin(options);
}

export function applyMixins(component, mixins) {
  mixins.forEach(mixin => {
    if (mixin instanceof Mixin) {
      mixin.apply(component);
    } else {
      const mixinInstance = new Mixin(mixin);
      mixinInstance.apply(component);
    }
  });
  return component;
}
