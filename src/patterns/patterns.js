export class Middleware {
  constructor() {
    this.stack = [];
  }

  use(fn) {
    this.stack.push(fn);
    return this;
  }

  async execute(context) {
    let index = 0;

    const next = async () => {
      if (index >= this.stack.length) {
        return;
      }

      const middleware = this.stack[index++];
      await middleware(context, next);
    };

    await next();
    return context;
  }

  clear() {
    this.stack = [];
  }

  remove(fn) {
    const index = this.stack.indexOf(fn);
    if (index > -1) {
      this.stack.splice(index, 1);
    }
  }
}

export function createMiddleware() {
  return new Middleware();
}

export class Pipeline {
  constructor() {
    this.steps = [];
  }

  pipe(fn) {
    this.steps.push(fn);
    return this;
  }

  async execute(input) {
    let result = input;

    for (const step of this.steps) {
      result = await step(result);
    }

    return result;
  }

  clear() {
    this.steps = [];
  }
}

export function createPipeline() {
  return new Pipeline();
}

export class Queue {
  constructor(options = {}) {
    this.items = [];
    this.processing = false;
    this.concurrency = options.concurrency || 1;
    this.activeCount = 0;
    this.onComplete = options.onComplete || null;
    this.onError = options.onError || null;
  }

  add(task) {
    return new Promise((resolve, reject) => {
      this.items.push({
        task,
        resolve,
        reject
      });

      this._process();
    });
  }

  async _process() {
    if (this.processing || this.items.length === 0) {
      return;
    }

    this.processing = true;

    while (this.items.length > 0 && this.activeCount < this.concurrency) {
      const item = this.items.shift();
      this.activeCount++;

      this._executeTask(item);
    }

    this.processing = false;
  }

  async _executeTask(item) {
    try {
      const result = await item.task();
      item.resolve(result);

      if (this.onComplete) {
        this.onComplete(result);
      }
    } catch (error) {
      item.reject(error);

      if (this.onError) {
        this.onError(error);
      }
    } finally {
      this.activeCount--;
      this._process();
    }
  }

  clear() {
    this.items = [];
  }

  size() {
    return this.items.length;
  }

  isEmpty() {
    return this.items.length === 0;
  }
}

export function createQueue(options) {
  return new Queue(options);
}

export class Cache {
  constructor(options = {}) {
    this.store = new Map();
    this.maxSize = options.maxSize || 100;
    this.ttl = options.ttl || 0;
    this.onEvict = options.onEvict || null;
  }

  set(key, value, ttl) {
    if (this.store.size >= this.maxSize && !this.store.has(key)) {
      const firstKey = this.store.keys().next().value;
      this._evict(firstKey);
    }

    const expiresAt = ttl || this.ttl ? Date.now() + (ttl || this.ttl) : null;

    this.store.set(key, {
      value,
      expiresAt,
      accessCount: 0,
      lastAccess: Date.now()
    });

    return this;
  }

  get(key) {
    const item = this.store.get(key);

    if (!item) {
      return undefined;
    }

    if (item.expiresAt && Date.now() > item.expiresAt) {
      this._evict(key);
      return undefined;
    }

    item.accessCount++;
    item.lastAccess = Date.now();

    return item.value;
  }

  has(key) {
    const item = this.store.get(key);

    if (!item) {
      return false;
    }

    if (item.expiresAt && Date.now() > item.expiresAt) {
      this._evict(key);
      return false;
    }

    return true;
  }

  delete(key) {
    return this._evict(key);
  }

  _evict(key) {
    const item = this.store.get(key);

    if (item && this.onEvict) {
      this.onEvict(key, item.value);
    }

    return this.store.delete(key);
  }

  clear() {
    this.store.clear();
  }

  size() {
    return this.store.size;
  }

  keys() {
    return Array.from(this.store.keys());
  }

  values() {
    return Array.from(this.store.values()).map(item => item.value);
  }

  entries() {
    return Array.from(this.store.entries()).map(([key, item]) => [key, item.value]);
  }

  prune() {
    const now = Date.now();
    const keysToDelete = [];

    this.store.forEach((item, key) => {
      if (item.expiresAt && now > item.expiresAt) {
        keysToDelete.push(key);
      }
    });

    keysToDelete.forEach(key => this._evict(key));

    return keysToDelete.length;
  }

  stats() {
    const items = Array.from(this.store.values());

    return {
      size: this.store.size,
      maxSize: this.maxSize,
      totalAccesses: items.reduce((sum, item) => sum + item.accessCount, 0),
      avgAccesses: items.length > 0 ? items.reduce((sum, item) => sum + item.accessCount, 0) / items.length : 0
    };
  }
}

export function createCache(options) {
  return new Cache(options);
}

export class LRUCache extends Cache {
  get(key) {
    const value = super.get(key);

    if (value !== undefined) {
      this.store.delete(key);
      this.store.set(key, this.store.get(key));
    }

    return value;
  }

  set(key, value, ttl) {
    if (this.store.size >= this.maxSize && !this.store.has(key)) {
      const firstKey = this.store.keys().next().value;
      this._evict(firstKey);
    }

    return super.set(key, value, ttl);
  }
}

export function createLRUCache(options) {
  return new LRUCache(options);
}

export class Observer {
  constructor() {
    this.observers = new Map();
  }

  subscribe(event, callback) {
    if (!this.observers.has(event)) {
      this.observers.set(event, []);
    }

    this.observers.get(event).push(callback);

    return () => this.unsubscribe(event, callback);
  }

  unsubscribe(event, callback) {
    if (!this.observers.has(event)) {
      return;
    }

    const callbacks = this.observers.get(event);
    const index = callbacks.indexOf(callback);

    if (index > -1) {
      callbacks.splice(index, 1);
    }
  }

  notify(event, data) {
    if (!this.observers.has(event)) {
      return;
    }

    this.observers.get(event).forEach(callback => {
      callback(data);
    });
  }

  clear(event) {
    if (event) {
      this.observers.delete(event);
    } else {
      this.observers.clear();
    }
  }

  hasObservers(event) {
    return this.observers.has(event) && this.observers.get(event).length > 0;
  }

  observerCount(event) {
    return this.observers.has(event) ? this.observers.get(event).length : 0;
  }
}

export function createObserver() {
  return new Observer();
}

export class StateMachine {
  constructor(config) {
    this.states = config.states || {};
    this.transitions = config.transitions || {};
    this.currentState = config.initial || null;
    this.context = config.context || {};
    this.onTransition = config.onTransition || null;
    this.onEnter = config.onEnter || {};
    this.onExit = config.onExit || {};
  }

  getState() {
    return this.currentState;
  }

  can(transition) {
    const allowed = this.transitions[this.currentState];
    return allowed && allowed.includes(transition);
  }

  async transition(name, data = {}) {
    if (!this.can(name)) {
      throw new Error(`Transition "${name}" not allowed from state "${this.currentState}"`);
    }

    const from = this.currentState;
    const to = this._getNextState(name);

    if (this.onExit[from]) {
      await this.onExit[from](this.context, data);
    }

    this.currentState = to;

    if (this.onEnter[to]) {
      await this.onEnter[to](this.context, data);
    }

    if (this.onTransition) {
      await this.onTransition(from, to, data);
    }

    return to;
  }

  _getNextState(transition) {
    const config = this.states[this.currentState];

    if (config && config[transition]) {
      return config[transition];
    }

    return transition;
  }

  reset() {
    this.currentState = this.states.initial || null;
  }

  getContext() {
    return this.context;
  }

  setContext(context) {
    this.context = { ...this.context, ...context };
  }
}

export function createStateMachine(config) {
  return new StateMachine(config);
}
