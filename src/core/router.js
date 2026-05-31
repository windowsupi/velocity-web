import { Signal } from './reactive.js';

export class Router {
  constructor(options = {}) {
    this.routes = options.routes || [];
    this.mode = options.mode || 'hash';
    this.base = options.base || '';
    this.currentRoute = new Signal(null);
    this.beforeHooks = [];
    this.afterHooks = [];
    this.errorHandlers = [];
    this.notFoundHandler = options.notFound || null;
    this.scrollBehavior = options.scrollBehavior || null;
    this.linkActiveClass = options.linkActiveClass || 'router-link-active';
    this.linkExactActiveClass = options.linkExactActiveClass || 'router-link-exact-active';

    this._setupRoutes();
    this._listen();
  }

  _setupRoutes() {
    this.routeMap = new Map();

    this.routes.forEach(route => {
      this._addRoute(route);
    });
  }

  _addRoute(route, parent = '') {
    const fullPath = parent + route.path;
    const pattern = this._pathToRegex(fullPath);

    this.routeMap.set(fullPath, {
      ...route,
      pattern,
      fullPath
    });

    if (route.children) {
      route.children.forEach(child => {
        this._addRoute(child, fullPath);
      });
    }
  }

  _pathToRegex(path) {
    const paramNames = [];
    const pattern = path
      .replace(/\//g, '\\/')
      .replace(/:(\w+)/g, (match, paramName) => {
        paramNames.push(paramName);
        return '([^\\/]+)';
      })
      .replace(/\*/g, '(.*)');

    return {
      regex: new RegExp(`^${pattern}$`),
      paramNames
    };
  }

  _listen() {
    if (this.mode === 'hash') {
      window.addEventListener('hashchange', () => this._handleRouteChange());
      this._handleRouteChange();
    } else if (this.mode === 'history') {
      window.addEventListener('popstate', () => this._handleRouteChange());
      this._interceptLinks();
      this._handleRouteChange();
    }
  }

  _interceptLinks() {
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[href]');

      if (link && this._isInternalLink(link)) {
        e.preventDefault();
        const href = link.getAttribute('href');
        this.push(href);
      }
    });
  }

  _isInternalLink(link) {
    const href = link.getAttribute('href');
    return href &&
           !href.startsWith('http') &&
           !href.startsWith('//') &&
           !link.hasAttribute('target') &&
           !link.hasAttribute('download');
  }

  async _handleRouteChange() {
    const path = this._getCurrentPath();
    const route = this._matchRoute(path);

    if (!route) {
      if (this.notFoundHandler) {
        this.notFoundHandler(path);
      }
      return;
    }

    const from = this.currentRoute.value;
    const to = {
      path: route.fullPath,
      params: route.params,
      query: this._parseQuery(),
      hash: this._getHash(),
      meta: route.meta || {},
      component: route.component
    };

    try {
      const canNavigate = await this._runBeforeHooks(to, from);

      if (!canNavigate) {
        return;
      }

      this.currentRoute.value = to;

      if (this.scrollBehavior) {
        const position = this.scrollBehavior(to, from);
        if (position) {
          window.scrollTo(position.x || 0, position.y || 0);
        }
      }

      this._runAfterHooks(to, from);
      this._updateActiveLinks();

    } catch (error) {
      this._handleError(error, to, from);
    }
  }

  _getCurrentPath() {
    if (this.mode === 'hash') {
      const hash = window.location.hash.slice(1);
      return hash || '/';
    } else {
      let path = window.location.pathname;
      if (this.base && path.startsWith(this.base)) {
        path = path.slice(this.base.length);
      }
      return path || '/';
    }
  }

  _matchRoute(path) {
    for (const [routePath, route] of this.routeMap) {
      const match = path.match(route.pattern.regex);

      if (match) {
        const params = {};
        route.pattern.paramNames.forEach((name, index) => {
          params[name] = match[index + 1];
        });

        return {
          ...route,
          params
        };
      }
    }

    return null;
  }

  _parseQuery() {
    const query = {};
    const search = window.location.search.slice(1);

    if (search) {
      search.split('&').forEach(pair => {
        const [key, value] = pair.split('=');
        query[decodeURIComponent(key)] = decodeURIComponent(value || '');
      });
    }

    return query;
  }

  _getHash() {
    if (this.mode === 'history') {
      return window.location.hash;
    }
    return '';
  }

  async _runBeforeHooks(to, from) {
    for (const hook of this.beforeHooks) {
      const result = await hook(to, from);
      if (result === false) {
        return false;
      }
      if (typeof result === 'string') {
        this.push(result);
        return false;
      }
    }
    return true;
  }

  _runAfterHooks(to, from) {
    this.afterHooks.forEach(hook => {
      hook(to, from);
    });
  }

  _handleError(error, to, from) {
    console.error('Router error:', error);

    this.errorHandlers.forEach(handler => {
      handler(error, to, from);
    });
  }

  _updateActiveLinks() {
    const links = document.querySelectorAll('a[href]');
    const currentPath = this._getCurrentPath();

    links.forEach(link => {
      const href = link.getAttribute('href');

      if (this._isInternalLink(link)) {
        const linkPath = this.mode === 'hash' ? href.slice(1) : href;

        if (linkPath === currentPath) {
          link.classList.add(this.linkExactActiveClass);
          link.classList.add(this.linkActiveClass);
        } else if (currentPath.startsWith(linkPath) && linkPath !== '/') {
          link.classList.add(this.linkActiveClass);
          link.classList.remove(this.linkExactActiveClass);
        } else {
          link.classList.remove(this.linkActiveClass);
          link.classList.remove(this.linkExactActiveClass);
        }
      }
    });
  }

  push(path) {
    if (this.mode === 'hash') {
      window.location.hash = path;
    } else {
      const url = this.base + path;
      window.history.pushState({}, '', url);
      this._handleRouteChange();
    }
  }

  replace(path) {
    if (this.mode === 'hash') {
      const href = window.location.href.replace(/#.*$/, '') + '#' + path;
      window.location.replace(href);
    } else {
      const url = this.base + path;
      window.history.replaceState({}, '', url);
      this._handleRouteChange();
    }
  }

  go(n) {
    window.history.go(n);
  }

  back() {
    this.go(-1);
  }

  forward() {
    this.go(1);
  }

  beforeEach(hook) {
    this.beforeHooks.push(hook);
    return () => {
      const index = this.beforeHooks.indexOf(hook);
      if (index > -1) {
        this.beforeHooks.splice(index, 1);
      }
    };
  }

  afterEach(hook) {
    this.afterHooks.push(hook);
    return () => {
      const index = this.afterHooks.indexOf(hook);
      if (index > -1) {
        this.afterHooks.splice(index, 1);
      }
    };
  }

  onError(handler) {
    this.errorHandlers.push(handler);
    return () => {
      const index = this.errorHandlers.indexOf(handler);
      if (index > -1) {
        this.errorHandlers.splice(index, 1);
      }
    };
  }

  addRoute(route, parent) {
    if (parent) {
      const parentRoute = this.routeMap.get(parent);
      if (parentRoute) {
        if (!parentRoute.children) {
          parentRoute.children = [];
        }
        parentRoute.children.push(route);
        this._addRoute(route, parent);
      }
    } else {
      this.routes.push(route);
      this._addRoute(route);
    }
  }

  removeRoute(path) {
    this.routeMap.delete(path);
    const index = this.routes.findIndex(r => r.path === path);
    if (index > -1) {
      this.routes.splice(index, 1);
    }
  }

  hasRoute(path) {
    return this.routeMap.has(path);
  }

  getRoutes() {
    return Array.from(this.routeMap.values());
  }

  resolve(path) {
    return this._matchRoute(path);
  }
}

export function createRouter(options) {
  return new Router(options);
}
