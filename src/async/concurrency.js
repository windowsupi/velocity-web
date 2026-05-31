export class Scheduler {
  constructor() {
    this.tasks = new Map();
    this.running = false;
    this.currentTask = null;
  }

  schedule(name, fn, options = {}) {
    const task = {
      name,
      fn,
      priority: options.priority || 0,
      delay: options.delay || 0,
      repeat: options.repeat || false,
      interval: options.interval || 0,
      timeout: null,
      status: 'pending'
    };

    this.tasks.set(name, task);

    if (task.delay > 0) {
      task.timeout = setTimeout(() => this._execute(name), task.delay);
    } else {
      this._execute(name);
    }

    return () => this.cancel(name);
  }

  async _execute(name) {
    const task = this.tasks.get(name);

    if (!task || task.status === 'cancelled') {
      return;
    }

    task.status = 'running';
    this.currentTask = name;

    try {
      await task.fn();
      task.status = 'completed';

      if (task.repeat && task.interval > 0) {
        task.status = 'pending';
        task.timeout = setTimeout(() => this._execute(name), task.interval);
      }
    } catch (error) {
      task.status = 'failed';
      task.error = error;
      console.error(`Task ${name} failed:`, error);
    } finally {
      this.currentTask = null;
    }
  }

  cancel(name) {
    const task = this.tasks.get(name);

    if (task) {
      task.status = 'cancelled';

      if (task.timeout) {
        clearTimeout(task.timeout);
        task.timeout = null;
      }

      this.tasks.delete(name);
    }
  }

  cancelAll() {
    this.tasks.forEach((_, name) => this.cancel(name));
  }

  getTask(name) {
    return this.tasks.get(name);
  }

  getTasks() {
    return Array.from(this.tasks.values());
  }

  getStatus(name) {
    const task = this.tasks.get(name);
    return task ? task.status : null;
  }
}

export function createScheduler() {
  return new Scheduler();
}

export class TaskQueue {
  constructor(options = {}) {
    this.concurrency = options.concurrency || 1;
    this.queue = [];
    this.running = [];
    this.completed = [];
    this.failed = [];
    this.paused = false;
    this.onTaskComplete = options.onTaskComplete || null;
    this.onTaskFail = options.onTaskFail || null;
    this.onQueueEmpty = options.onQueueEmpty || null;
  }

  add(task, priority = 0) {
    return new Promise((resolve, reject) => {
      this.queue.push({
        task,
        priority,
        resolve,
        reject,
        id: Date.now() + Math.random()
      });

      this.queue.sort((a, b) => b.priority - a.priority);
      this._process();
    });
  }

  async _process() {
    if (this.paused || this.running.length >= this.concurrency || this.queue.length === 0) {
      return;
    }

    const item = this.queue.shift();
    this.running.push(item);

    try {
      const result = await item.task();
      this.completed.push(item);
      item.resolve(result);

      if (this.onTaskComplete) {
        this.onTaskComplete(result, item);
      }
    } catch (error) {
      this.failed.push(item);
      item.reject(error);

      if (this.onTaskFail) {
        this.onTaskFail(error, item);
      }
    } finally {
      const index = this.running.indexOf(item);
      if (index > -1) {
        this.running.splice(index, 1);
      }

      if (this.queue.length === 0 && this.running.length === 0 && this.onQueueEmpty) {
        this.onQueueEmpty();
      }

      this._process();
    }
  }

  pause() {
    this.paused = true;
  }

  resume() {
    this.paused = false;
    this._process();
  }

  clear() {
    this.queue = [];
  }

  size() {
    return this.queue.length;
  }

  getStats() {
    return {
      queued: this.queue.length,
      running: this.running.length,
      completed: this.completed.length,
      failed: this.failed.length
    };
  }
}

export function createTaskQueue(options) {
  return new TaskQueue(options);
}

export class WorkerPool {
  constructor(workerScript, options = {}) {
    this.workerScript = workerScript;
    this.poolSize = options.poolSize || navigator.hardwareConcurrency || 4;
    this.workers = [];
    this.available = [];
    this.tasks = [];

    this._init();
  }

  _init() {
    for (let i = 0; i < this.poolSize; i++) {
      const worker = new Worker(this.workerScript);
      this.workers.push(worker);
      this.available.push(worker);

      worker.onmessage = (e) => this._handleMessage(worker, e);
      worker.onerror = (e) => this._handleError(worker, e);
    }
  }

  async execute(data) {
    return new Promise((resolve, reject) => {
      this.tasks.push({ data, resolve, reject });
      this._process();
    });
  }

  _process() {
    if (this.available.length === 0 || this.tasks.length === 0) {
      return;
    }

    const worker = this.available.shift();
    const task = this.tasks.shift();

    worker._currentTask = task;
    worker.postMessage(task.data);
  }

  _handleMessage(worker, event) {
    if (worker._currentTask) {
      worker._currentTask.resolve(event.data);
      worker._currentTask = null;
    }

    this.available.push(worker);
    this._process();
  }

  _handleError(worker, error) {
    if (worker._currentTask) {
      worker._currentTask.reject(error);
      worker._currentTask = null;
    }

    this.available.push(worker);
    this._process();
  }

  terminate() {
    this.workers.forEach(worker => worker.terminate());
    this.workers = [];
    this.available = [];
    this.tasks = [];
  }

  getStats() {
    return {
      poolSize: this.poolSize,
      available: this.available.length,
      busy: this.poolSize - this.available.length,
      queued: this.tasks.length
    };
  }
}

export function createWorkerPool(workerScript, options) {
  return new WorkerPool(workerScript, options);
}

export class Batch {
  constructor(options = {}) {
    this.batchSize = options.batchSize || 10;
    this.delay = options.delay || 100;
    this.items = [];
    this.timer = null;
    this.processor = options.processor || null;
  }

  add(item) {
    return new Promise((resolve, reject) => {
      this.items.push({ item, resolve, reject });

      if (this.items.length >= this.batchSize) {
        this._flush();
      } else if (!this.timer) {
        this.timer = setTimeout(() => this._flush(), this.delay);
      }
    });
  }

  async _flush() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    if (this.items.length === 0) {
      return;
    }

    const batch = this.items.splice(0, this.batchSize);

    if (this.processor) {
      try {
        const results = await this.processor(batch.map(b => b.item));
        batch.forEach((b, index) => b.resolve(results[index]));
      } catch (error) {
        batch.forEach(b => b.reject(error));
      }
    }
  }

  flush() {
    return this._flush();
  }

  clear() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.items = [];
  }

  size() {
    return this.items.length;
  }
}

export function createBatch(options) {
  return new Batch(options);
}

export class RateLimiter {
  constructor(options = {}) {
    this.maxRequests = options.maxRequests || 10;
    this.interval = options.interval || 1000;
    this.queue = [];
    this.requests = [];
  }

  async execute(fn) {
    return new Promise((resolve, reject) => {
      this.queue.push({ fn, resolve, reject });
      this._process();
    });
  }

  async _process() {
    this._cleanupRequests();

    if (this.requests.length >= this.maxRequests) {
      const oldestRequest = this.requests[0];
      const waitTime = this.interval - (Date.now() - oldestRequest);

      if (waitTime > 0) {
        setTimeout(() => this._process(), waitTime);
        return;
      }
    }

    if (this.queue.length === 0) {
      return;
    }

    const item = this.queue.shift();
    this.requests.push(Date.now());

    try {
      const result = await item.fn();
      item.resolve(result);
    } catch (error) {
      item.reject(error);
    }

    this._process();
  }

  _cleanupRequests() {
    const now = Date.now();
    this.requests = this.requests.filter(time => now - time < this.interval);
  }

  getStats() {
    this._cleanupRequests();
    return {
      current: this.requests.length,
      max: this.maxRequests,
      queued: this.queue.length,
      available: this.maxRequests - this.requests.length
    };
  }

  clear() {
    this.queue = [];
    this.requests = [];
  }
}

export function createRateLimiter(options) {
  return new RateLimiter(options);
}

export class CircuitBreaker {
  constructor(fn, options = {}) {
    this.fn = fn;
    this.threshold = options.threshold || 5;
    this.timeout = options.timeout || 60000;
    this.resetTimeout = options.resetTimeout || 30000;
    this.state = 'closed';
    this.failures = 0;
    this.lastFailureTime = null;
    this.onOpen = options.onOpen || null;
    this.onClose = options.onClose || null;
    this.onHalfOpen = options.onHalfOpen || null;
  }

  async execute(...args) {
    if (this.state === 'open') {
      if (Date.now() - this.lastFailureTime >= this.resetTimeout) {
        this._halfOpen();
      } else {
        throw new Error('Circuit breaker is open');
      }
    }

    try {
      const result = await Promise.race([
        this.fn(...args),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Timeout')), this.timeout)
        )
      ]);

      this._success();
      return result;
    } catch (error) {
      this._failure();
      throw error;
    }
  }

  _success() {
    this.failures = 0;

    if (this.state === 'half-open') {
      this._close();
    }
  }

  _failure() {
    this.failures++;
    this.lastFailureTime = Date.now();

    if (this.failures >= this.threshold) {
      this._open();
    }
  }

  _open() {
    this.state = 'open';
    if (this.onOpen) {
      this.onOpen();
    }
  }

  _close() {
    this.state = 'closed';
    this.failures = 0;
    if (this.onClose) {
      this.onClose();
    }
  }

  _halfOpen() {
    this.state = 'half-open';
    if (this.onHalfOpen) {
      this.onHalfOpen();
    }
  }

  getState() {
    return {
      state: this.state,
      failures: this.failures,
      lastFailureTime: this.lastFailureTime
    };
  }

  reset() {
    this._close();
  }
}

export function createCircuitBreaker(fn, options) {
  return new CircuitBreaker(fn, options);
}

export class Semaphore {
  constructor(capacity) {
    this.capacity = capacity;
    this.available = capacity;
    this.queue = [];
  }

  async acquire() {
    if (this.available > 0) {
      this.available--;
      return () => this.release();
    }

    return new Promise(resolve => {
      this.queue.push(resolve);
    });
  }

  release() {
    if (this.queue.length > 0) {
      const resolve = this.queue.shift();
      resolve(() => this.release());
    } else {
      this.available++;
    }
  }

  getAvailable() {
    return this.available;
  }

  getWaiting() {
    return this.queue.length;
  }
}

export function createSemaphore(capacity) {
  return new Semaphore(capacity);
}

export class Mutex {
  constructor() {
    this.locked = false;
    this.queue = [];
  }

  async lock() {
    if (!this.locked) {
      this.locked = true;
      return () => this.unlock();
    }

    return new Promise(resolve => {
      this.queue.push(resolve);
    });
  }

  unlock() {
    if (this.queue.length > 0) {
      const resolve = this.queue.shift();
      resolve(() => this.unlock());
    } else {
      this.locked = false;
    }
  }

  isLocked() {
    return this.locked;
  }
}

export function createMutex() {
  return new Mutex();
}

export class AsyncPool {
  constructor(limit) {
    this.limit = limit;
    this.running = 0;
    this.queue = [];
  }

  async run(tasks) {
    const results = [];

    for (const task of tasks) {
      results.push(this._execute(task));
    }

    return Promise.all(results);
  }

  async _execute(task) {
    while (this.running >= this.limit) {
      await new Promise(resolve => this.queue.push(resolve));
    }

    this.running++;

    try {
      return await task();
    } finally {
      this.running--;

      if (this.queue.length > 0) {
        const resolve = this.queue.shift();
        resolve();
      }
    }
  }

  getStats() {
    return {
      limit: this.limit,
      running: this.running,
      queued: this.queue.length
    };
  }
}

export function createAsyncPool(limit) {
  return new AsyncPool(limit);
}
