export class WebSocketClient {
  constructor(url, options = {}) {
    this.url = url;
    this.protocols = options.protocols || [];
    this.reconnect = options.reconnect !== false;
    this.reconnectDelay = options.reconnectDelay || 1000;
    this.reconnectAttempts = options.reconnectAttempts || Infinity;
    this.heartbeatInterval = options.heartbeatInterval || 30000;
    this.heartbeatMessage = options.heartbeatMessage || 'ping';
    this.ws = null;
    this.reconnectCount = 0;
    this.heartbeatTimer = null;
    this.listeners = new Map();
    this.messageQueue = [];
    this.connected = false;
  }

  connect() {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.url, this.protocols);

        this.ws.onopen = (event) => {
          this.connected = true;
          this.reconnectCount = 0;
          this._startHeartbeat();
          this._flushQueue();
          this._emit('open', event);
          resolve();
        };

        this.ws.onclose = (event) => {
          this.connected = false;
          this._stopHeartbeat();
          this._emit('close', event);

          if (this.reconnect && this.reconnectCount < this.reconnectAttempts) {
            this._reconnect();
          }
        };

        this.ws.onerror = (error) => {
          this._emit('error', error);
          reject(error);
        };

        this.ws.onmessage = (event) => {
          this._emit('message', event.data);
        };

      } catch (error) {
        reject(error);
      }
    });
  }

  disconnect() {
    this.reconnect = false;
    this._stopHeartbeat();

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    this.connected = false;
  }

  send(data) {
    if (!this.connected) {
      this.messageQueue.push(data);
      return false;
    }

    try {
      const message = typeof data === 'string' ? data : JSON.stringify(data);
      this.ws.send(message);
      return true;
    } catch (error) {
      this._emit('error', error);
      return false;
    }
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }

    this.listeners.get(event).push(callback);

    return () => this.off(event, callback);
  }

  off(event, callback) {
    if (!this.listeners.has(event)) {
      return;
    }

    const callbacks = this.listeners.get(event);
    const index = callbacks.indexOf(callback);

    if (index > -1) {
      callbacks.splice(index, 1);
    }
  }

  _emit(event, data) {
    if (!this.listeners.has(event)) {
      return;
    }

    this.listeners.get(event).forEach(callback => {
      callback(data);
    });
  }

  _reconnect() {
    this.reconnectCount++;

    setTimeout(() => {
      this.connect().catch(() => {
        if (this.reconnectCount >= this.reconnectAttempts) {
          this._emit('reconnect-failed');
        }
      });
    }, this.reconnectDelay * Math.pow(2, this.reconnectCount - 1));
  }

  _startHeartbeat() {
    if (this.heartbeatInterval <= 0) {
      return;
    }

    this.heartbeatTimer = setInterval(() => {
      if (this.connected) {
        this.send(this.heartbeatMessage);
      }
    }, this.heartbeatInterval);
  }

  _stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  _flushQueue() {
    while (this.messageQueue.length > 0) {
      const message = this.messageQueue.shift();
      this.send(message);
    }
  }

  isConnected() {
    return this.connected;
  }

  getReadyState() {
    return this.ws ? this.ws.readyState : WebSocket.CLOSED;
  }
}

export function createWebSocket(url, options) {
  return new WebSocketClient(url, options);
}

export class SSEClient {
  constructor(url, options = {}) {
    this.url = url;
    this.withCredentials = options.withCredentials || false;
    this.eventSource = null;
    this.listeners = new Map();
    this.connected = false;
  }

  connect() {
    return new Promise((resolve, reject) => {
      try {
        this.eventSource = new EventSource(this.url, {
          withCredentials: this.withCredentials
        });

        this.eventSource.onopen = (event) => {
          this.connected = true;
          this._emit('open', event);
          resolve();
        };

        this.eventSource.onerror = (error) => {
          this.connected = false;
          this._emit('error', error);
          reject(error);
        };

        this.eventSource.onmessage = (event) => {
          this._emit('message', event.data);
        };

      } catch (error) {
        reject(error);
      }
    });
  }

  disconnect() {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }

    this.connected = false;
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }

    this.listeners.get(event).push(callback);

    if (this.eventSource && event !== 'open' && event !== 'error' && event !== 'message') {
      this.eventSource.addEventListener(event, (e) => {
        this._emit(event, e.data);
      });
    }

    return () => this.off(event, callback);
  }

  off(event, callback) {
    if (!this.listeners.has(event)) {
      return;
    }

    const callbacks = this.listeners.get(event);
    const index = callbacks.indexOf(callback);

    if (index > -1) {
      callbacks.splice(index, 1);
    }
  }

  _emit(event, data) {
    if (!this.listeners.has(event)) {
      return;
    }

    this.listeners.get(event).forEach(callback => {
      callback(data);
    });
  }

  isConnected() {
    return this.connected;
  }

  getReadyState() {
    return this.eventSource ? this.eventSource.readyState : EventSource.CLOSED;
  }
}

export function createSSE(url, options) {
  return new SSEClient(url, options);
}

export class Polling {
  constructor(fn, options = {}) {
    this.fn = fn;
    this.interval = options.interval || 5000;
    this.immediate = options.immediate !== false;
    this.onError = options.onError || null;
    this.timer = null;
    this.running = false;
  }

  start() {
    if (this.running) {
      return;
    }

    this.running = true;

    if (this.immediate) {
      this._execute();
    }

    this.timer = setInterval(() => {
      this._execute();
    }, this.interval);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }

    this.running = false;
  }

  async _execute() {
    try {
      await this.fn();
    } catch (error) {
      if (this.onError) {
        this.onError(error);
      }
    }
  }

  isRunning() {
    return this.running;
  }

  setInterval(interval) {
    this.interval = interval;

    if (this.running) {
      this.stop();
      this.start();
    }
  }
}

export function createPolling(fn, options) {
  return new Polling(fn, options);
}
