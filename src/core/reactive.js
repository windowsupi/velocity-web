export class Signal {
  constructor(value) {
    this._value = value;
    this._subscribers = new Set();
  }

  get value() {
    if (Signal.currentEffect) {
      this._subscribers.add(Signal.currentEffect);
    }
    return this._value;
  }

  set value(newValue) {
    if (this._value !== newValue) {
      this._value = newValue;
      this._notify();
    }
  }

  _notify() {
    this._subscribers.forEach(effect => effect());
  }

  subscribe(callback) {
    this._subscribers.add(callback);
    return () => this._subscribers.delete(callback);
  }
}

Signal.currentEffect = null;

export function effect(fn) {
  const execute = () => {
    Signal.currentEffect = execute;
    try {
      fn();
    } finally {
      Signal.currentEffect = null;
    }
  };
  execute();
  return execute;
}

export class Computed {
  constructor(fn) {
    this._fn = fn;
    this._value = undefined;
    this._dirty = true;
    this._subscribers = new Set();

    effect(() => {
      this._dirty = true;
      this._value = this._fn();
      this._notify();
    });
  }

  get value() {
    if (this._dirty) {
      this._value = this._fn();
      this._dirty = false;
    }
    if (Signal.currentEffect) {
      this._subscribers.add(Signal.currentEffect);
    }
    return this._value;
  }

  _notify() {
    this._subscribers.forEach(effect => effect());
  }
}

export function computed(fn) {
  return new Computed(fn);
}

export class Store {
  constructor(initialState = {}) {
    this._state = {};
    this._signals = {};

    for (const key in initialState) {
      this._signals[key] = new Signal(initialState[key]);
      Object.defineProperty(this._state, key, {
        get: () => this._signals[key].value,
        set: (value) => { this._signals[key].value = value; },
        enumerable: true
      });
    }
  }

  get state() {
    return this._state;
  }

  watch(key, callback) {
    if (this._signals[key]) {
      return this._signals[key].subscribe(callback);
    }
    throw new Error(`Property ${key} does not exist in store`);
  }

  batch(fn) {
    const updates = [];
    const originalNotify = Signal.prototype._notify;

    Signal.prototype._notify = function() {
      updates.push(this);
    };

    fn();

    Signal.prototype._notify = originalNotify;
    updates.forEach(signal => signal._notify());
  }

  derive(fn) {
    return computed(fn);
  }

  addProperty(key, initialValue) {
    if (this._signals[key]) {
      throw new Error(`Property ${key} already exists`);
    }

    this._signals[key] = new Signal(initialValue);
    Object.defineProperty(this._state, key, {
      get: () => this._signals[key].value,
      set: (value) => { this._signals[key].value = value; },
      enumerable: true
    });
  }

  removeProperty(key) {
    if (this._signals[key]) {
      delete this._signals[key];
      delete this._state[key];
    }
  }

  reset(newState = {}) {
    for (const key in this._signals) {
      this.removeProperty(key);
    }
    for (const key in newState) {
      this.addProperty(key, newState[key]);
    }
  }

  toJSON() {
    const result = {};
    for (const key in this._state) {
      result[key] = this._state[key];
    }
    return result;
  }

  fromJSON(json) {
    for (const key in json) {
      if (this._signals[key]) {
        this._state[key] = json[key];
      } else {
        this.addProperty(key, json[key]);
      }
    }
  }
}

export function createStore(initialState) {
  return new Store(initialState);
}

export class ReactiveArray {
  constructor(items = []) {
    this._items = new Signal(items);
    this._length = computed(() => this._items.value.length);
  }

  get length() {
    return this._length.value;
  }

  get items() {
    return this._items.value;
  }

  push(...items) {
    this._items.value = [...this._items.value, ...items];
  }

  pop() {
    const items = this._items.value;
    const last = items[items.length - 1];
    this._items.value = items.slice(0, -1);
    return last;
  }

  shift() {
    const items = this._items.value;
    const first = items[0];
    this._items.value = items.slice(1);
    return first;
  }

  unshift(...items) {
    this._items.value = [...items, ...this._items.value];
  }

  splice(start, deleteCount, ...items) {
    const arr = [...this._items.value];
    const deleted = arr.splice(start, deleteCount, ...items);
    this._items.value = arr;
    return deleted;
  }

  map(fn) {
    return this._items.value.map(fn);
  }

  filter(fn) {
    return this._items.value.filter(fn);
  }

  find(fn) {
    return this._items.value.find(fn);
  }

  findIndex(fn) {
    return this._items.value.findIndex(fn);
  }

  forEach(fn) {
    this._items.value.forEach(fn);
  }

  sort(compareFn) {
    this._items.value = [...this._items.value].sort(compareFn);
  }

  reverse() {
    this._items.value = [...this._items.value].reverse();
  }

  clear() {
    this._items.value = [];
  }

  at(index) {
    return this._items.value[index];
  }

  set(index, value) {
    const items = [...this._items.value];
    items[index] = value;
    this._items.value = items;
  }
}

export function reactiveArray(items) {
  return new ReactiveArray(items);
}
