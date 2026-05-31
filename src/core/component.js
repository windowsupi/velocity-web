import { effect } from './reactive.js';

export class Component {
  constructor(options = {}) {
    this.props = options.props || {};
    this.state = options.state || {};
    this.template = options.template || (() => '');
    this.styles = options.styles || '';
    this.lifecycle = options.lifecycle || {};
    this.methods = options.methods || {};
    this.computed = options.computed || {};
    this.watchers = options.watchers || {};
    this.refs = {};
    this.children = [];
    this.parent = null;
    this.mounted = false;
    this.element = null;
    this._effects = [];
    this._cleanups = [];

    this._initializeComputed();
    this._initializeWatchers();
    this._bindMethods();
  }

  _bindMethods() {
    for (const key in this.methods) {
      this[key] = this.methods[key].bind(this);
    }
  }

  _initializeComputed() {
    for (const key in this.computed) {
      Object.defineProperty(this, key, {
        get: () => this.computed[key].call(this),
        enumerable: true
      });
    }
  }

  _initializeWatchers() {
    for (const key in this.watchers) {
      const watcher = this.watchers[key];
      let oldValue = this.state[key];

      const watchEffect = effect(() => {
        const newValue = this.state[key];
        if (newValue !== oldValue) {
          watcher.call(this, newValue, oldValue);
          oldValue = newValue;
        }
      });

      this._effects.push(watchEffect);
    }
  }

  render() {
    const html = this.template.call(this);
    return this._processTemplate(html);
  }

  _processTemplate(html) {
    const div = document.createElement('div');
    div.innerHTML = html;

    this._processDirectives(div);
    this._processEventListeners(div);
    this._processRefs(div);

    return div.firstElementChild || div;
  }

  _processDirectives(element) {
    const elements = element.querySelectorAll('[v-if], [v-show], [v-for], [v-model], [v-bind], [v-text], [v-html]');

    elements.forEach(el => {
      if (el.hasAttribute('v-if')) {
        this._handleVIf(el);
      }
      if (el.hasAttribute('v-show')) {
        this._handleVShow(el);
      }
      if (el.hasAttribute('v-for')) {
        this._handleVFor(el);
      }
      if (el.hasAttribute('v-model')) {
        this._handleVModel(el);
      }
      if (el.hasAttribute('v-bind')) {
        this._handleVBind(el);
      }
      if (el.hasAttribute('v-text')) {
        this._handleVText(el);
      }
      if (el.hasAttribute('v-html')) {
        this._handleVHtml(el);
      }
    });
  }

  _handleVIf(element) {
    const condition = element.getAttribute('v-if');
    const shouldShow = this._evaluateExpression(condition);

    if (!shouldShow) {
      element.remove();
    }
  }

  _handleVShow(element) {
    const condition = element.getAttribute('v-show');
    const shouldShow = this._evaluateExpression(condition);

    element.style.display = shouldShow ? '' : 'none';
  }

  _handleVFor(element) {
    const expression = element.getAttribute('v-for');
    const match = expression.match(/(\w+)\s+in\s+(.+)/);

    if (match) {
      const [, itemName, arrayExpr] = match;
      const array = this._evaluateExpression(arrayExpr);
      const parent = element.parentNode;
      const template = element.cloneNode(true);
      template.removeAttribute('v-for');

      element.remove();

      array.forEach((item, index) => {
        const clone = template.cloneNode(true);
        const context = { ...this, [itemName]: item, $index: index };
        this._processTemplateWithContext(clone, context);
        parent.appendChild(clone);
      });
    }
  }

  _handleVModel(element) {
    const prop = element.getAttribute('v-model');
    element.value = this.state[prop];

    element.addEventListener('input', (e) => {
      this.state[prop] = e.target.value;
      this.update();
    });
  }

  _handleVBind(element) {
    const bindings = element.getAttribute('v-bind');
    const pairs = bindings.split(',');

    pairs.forEach(pair => {
      const [attr, expr] = pair.split(':').map(s => s.trim());
      const value = this._evaluateExpression(expr);
      element.setAttribute(attr, value);
    });
  }

  _handleVText(element) {
    const expression = element.getAttribute('v-text');
    const value = this._evaluateExpression(expression);
    element.textContent = value;
  }

  _handleVHtml(element) {
    const expression = element.getAttribute('v-html');
    const value = this._evaluateExpression(expression);
    element.innerHTML = value;
  }

  _processEventListeners(element) {
    const elements = element.querySelectorAll('[v-on]');

    elements.forEach(el => {
      const events = el.getAttribute('v-on');
      const pairs = events.split(',');

      pairs.forEach(pair => {
        const [event, handler] = pair.split(':').map(s => s.trim());
        el.addEventListener(event, (e) => {
          if (this.methods[handler]) {
            this.methods[handler].call(this, e);
          }
        });
      });
    });
  }

  _processRefs(element) {
    const elements = element.querySelectorAll('[ref]');

    elements.forEach(el => {
      const refName = el.getAttribute('ref');
      this.refs[refName] = el;
    });
  }

  _processTemplateWithContext(element, context) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const nodes = [];

    while (walker.nextNode()) {
      nodes.push(walker.currentNode);
    }

    nodes.forEach(node => {
      const text = node.textContent;
      const matches = text.match(/\{\{(.+?)\}\}/g);

      if (matches) {
        let result = text;
        matches.forEach(match => {
          const expr = match.slice(2, -2).trim();
          const value = this._evaluateExpressionWithContext(expr, context);
          result = result.replace(match, value);
        });
        node.textContent = result;
      }
    });
  }

  _evaluateExpression(expr) {
    try {
      const fn = new Function('component', `with(component) { return ${expr}; }`);
      return fn(this);
    } catch (e) {
      console.error(`Error evaluating expression: ${expr}`, e);
      return '';
    }
  }

  _evaluateExpressionWithContext(expr, context) {
    try {
      const fn = new Function('context', `with(context) { return ${expr}; }`);
      return fn(context);
    } catch (e) {
      console.error(`Error evaluating expression: ${expr}`, e);
      return '';
    }
  }

  mount(target) {
    if (typeof target === 'string') {
      target = document.querySelector(target);
    }

    if (!target) {
      throw new Error('Mount target not found');
    }

    this._callLifecycle('beforeMount');

    this.element = this.render();

    if (this.styles) {
      this._injectStyles();
    }

    target.appendChild(this.element);
    this.mounted = true;

    this._setupReactivity();
    this._callLifecycle('mounted');

    return this;
  }

  _injectStyles() {
    const styleId = `velocity-style-${this.constructor.name}`;

    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = this.styles;
      document.head.appendChild(style);
    }
  }

  _setupReactivity() {
    const updateEffect = effect(() => {
      if (this.mounted && this.element) {
        this.update();
      }
    });

    this._effects.push(updateEffect);
  }

  update() {
    if (!this.mounted || !this.element) return;

    this._callLifecycle('beforeUpdate');

    const newElement = this.render();
    this.element.replaceWith(newElement);
    this.element = newElement;

    this._callLifecycle('updated');
  }

  unmount() {
    if (!this.mounted) return;

    this._callLifecycle('beforeUnmount');

    this._effects.forEach(effect => {
      if (typeof effect === 'function') effect();
    });

    this._cleanups.forEach(cleanup => cleanup());

    if (this.element && this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }

    this.children.forEach(child => child.unmount());

    this.mounted = false;
    this.element = null;

    this._callLifecycle('unmounted');
  }

  _callLifecycle(hook) {
    if (this.lifecycle[hook]) {
      this.lifecycle[hook].call(this);
    }
  }

  emit(event, data) {
    if (this.parent) {
      this.parent._handleChildEvent(event, data, this);
    }

    const customEvent = new CustomEvent(event, { detail: data });
    if (this.element) {
      this.element.dispatchEvent(customEvent);
    }
  }

  _handleChildEvent(event, data, child) {
    const handler = this.methods[`on${event.charAt(0).toUpperCase()}${event.slice(1)}`];
    if (handler) {
      handler.call(this, data, child);
    }
  }

  addChild(component) {
    component.parent = this;
    this.children.push(component);
    return component;
  }

  removeChild(component) {
    const index = this.children.indexOf(component);
    if (index > -1) {
      this.children.splice(index, 1);
      component.parent = null;
    }
  }

  onCleanup(fn) {
    this._cleanups.push(fn);
  }
}

export function defineComponent(options) {
  return class extends Component {
    constructor(props = {}) {
      super({ ...options, props });
    }
  };
}

export function createComponent(options) {
  return new Component(options);
}
