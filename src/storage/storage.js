export class LocalStorage {
  constructor(prefix = '') {
    this.prefix = prefix;
    this.storage = window.localStorage;
  }

  _getKey(key) {
    return this.prefix ? `${this.prefix}:${key}` : key;
  }

  set(key, value, options = {}) {
    const data = {
      value,
      timestamp: Date.now()
    };

    if (options.expires) {
      data.expires = Date.now() + options.expires;
    }

    try {
      this.storage.setItem(this._getKey(key), JSON.stringify(data));
      return true;
    } catch (error) {
      console.error('LocalStorage set error:', error);
      return false;
    }
  }

  get(key, defaultValue = null) {
    try {
      const item = this.storage.getItem(this._getKey(key));
      if (!item) return defaultValue;

      const data = JSON.parse(item);

      if (data.expires && Date.now() > data.expires) {
        this.remove(key);
        return defaultValue;
      }

      return data.value;
    } catch (error) {
      console.error('LocalStorage get error:', error);
      return defaultValue;
    }
  }

  remove(key) {
    try {
      this.storage.removeItem(this._getKey(key));
      return true;
    } catch (error) {
      console.error('LocalStorage remove error:', error);
      return false;
    }
  }

  clear() {
    if (this.prefix) {
      const keys = this.keys();
      keys.forEach(key => this.remove(key));
    } else {
      this.storage.clear();
    }
  }

  has(key) {
    return this.storage.getItem(this._getKey(key)) !== null;
  }

  keys() {
    const keys = [];
    for (let i = 0; i < this.storage.length; i++) {
      const key = this.storage.key(i);
      if (this.prefix) {
        if (key.startsWith(this.prefix + ':')) {
          keys.push(key.slice(this.prefix.length + 1));
        }
      } else {
        keys.push(key);
      }
    }
    return keys;
  }

  size() {
    return this.keys().length;
  }

  getAll() {
    const result = {};
    this.keys().forEach(key => {
      result[key] = this.get(key);
    });
    return result;
  }
}

export class SessionStorage extends LocalStorage {
  constructor(prefix = '') {
    super(prefix);
    this.storage = window.sessionStorage;
  }
}

export class CookieStorage {
  constructor(options = {}) {
    this.path = options.path || '/';
    this.domain = options.domain || '';
    this.secure = options.secure || false;
    this.sameSite = options.sameSite || 'Lax';
  }

  set(key, value, options = {}) {
    const expires = options.expires || 365 * 24 * 60 * 60 * 1000;
    const date = new Date(Date.now() + expires);

    let cookie = `${encodeURIComponent(key)}=${encodeURIComponent(JSON.stringify(value))}`;
    cookie += `; expires=${date.toUTCString()}`;
    cookie += `; path=${options.path || this.path}`;

    if (options.domain || this.domain) {
      cookie += `; domain=${options.domain || this.domain}`;
    }

    if (options.secure || this.secure) {
      cookie += '; secure';
    }

    cookie += `; samesite=${options.sameSite || this.sameSite}`;

    document.cookie = cookie;
    return true;
  }

  get(key, defaultValue = null) {
    const cookies = document.cookie.split(';');

    for (const cookie of cookies) {
      const [cookieKey, cookieValue] = cookie.trim().split('=');

      if (decodeURIComponent(cookieKey) === key) {
        try {
          return JSON.parse(decodeURIComponent(cookieValue));
        } catch {
          return decodeURIComponent(cookieValue);
        }
      }
    }

    return defaultValue;
  }

  remove(key, options = {}) {
    this.set(key, '', { ...options, expires: -1 });
    return true;
  }

  has(key) {
    return this.get(key) !== null;
  }

  keys() {
    return document.cookie
      .split(';')
      .map(cookie => decodeURIComponent(cookie.trim().split('=')[0]))
      .filter(key => key);
  }

  clear() {
    this.keys().forEach(key => this.remove(key));
  }
}

export class MemoryStorage {
  constructor() {
    this.data = new Map();
  }

  set(key, value, options = {}) {
    const data = {
      value,
      timestamp: Date.now()
    };

    if (options.expires) {
      data.expires = Date.now() + options.expires;
    }

    this.data.set(key, data);
    return true;
  }

  get(key, defaultValue = null) {
    if (!this.data.has(key)) return defaultValue;

    const data = this.data.get(key);

    if (data.expires && Date.now() > data.expires) {
      this.remove(key);
      return defaultValue;
    }

    return data.value;
  }

  remove(key) {
    return this.data.delete(key);
  }

  clear() {
    this.data.clear();
  }

  has(key) {
    return this.data.has(key);
  }

  keys() {
    return Array.from(this.data.keys());
  }

  size() {
    return this.data.size;
  }

  getAll() {
    const result = {};
    this.data.forEach((data, key) => {
      result[key] = data.value;
    });
    return result;
  }
}

export function createStorage(type = 'local', options = {}) {
  switch (type) {
    case 'local':
      return new LocalStorage(options.prefix);
    case 'session':
      return new SessionStorage(options.prefix);
    case 'cookie':
      return new CookieStorage(options);
    case 'memory':
      return new MemoryStorage();
    default:
      throw new Error(`Unknown storage type: ${type}`);
  }
}

export const storage = new LocalStorage();
export const sessionStorage = new SessionStorage();
export const cookieStorage = new CookieStorage();
export const memoryStorage = new MemoryStorage();
