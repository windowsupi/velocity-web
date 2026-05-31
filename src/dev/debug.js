export class Logger {
  constructor(options = {}) {
    this.level = options.level || 'info';
    this.prefix = options.prefix || '';
    this.timestamp = options.timestamp !== false;
    this.colors = options.colors !== false;
    this.outputs = options.outputs || [console];
    this.levels = {
      trace: 0,
      debug: 1,
      info: 2,
      warn: 3,
      error: 4,
      fatal: 5
    };
    this.colorMap = {
      trace: '\x1b[90m',
      debug: '\x1b[36m',
      info: '\x1b[32m',
      warn: '\x1b[33m',
      error: '\x1b[31m',
      fatal: '\x1b[35m',
      reset: '\x1b[0m'
    };
  }

  _shouldLog(level) {
    return this.levels[level] >= this.levels[this.level];
  }

  _format(level, message, ...args) {
    let output = '';

    if (this.timestamp) {
      output += `[${new Date().toISOString()}] `;
    }

    if (this.prefix) {
      output += `[${this.prefix}] `;
    }

    if (this.colors && typeof window === 'undefined') {
      output += `${this.colorMap[level]}${level.toUpperCase()}${this.colorMap.reset} `;
    } else {
      output += `${level.toUpperCase()} `;
    }

    output += message;

    return [output, ...args];
  }

  _log(level, message, ...args) {
    if (!this._shouldLog(level)) return;

    const formatted = this._format(level, message, ...args);

    this.outputs.forEach(output => {
      if (output[level]) {
        output[level](...formatted);
      } else if (output.log) {
        output.log(...formatted);
      }
    });
  }

  trace(message, ...args) {
    this._log('trace', message, ...args);
  }

  debug(message, ...args) {
    this._log('debug', message, ...args);
  }

  info(message, ...args) {
    this._log('info', message, ...args);
  }

  warn(message, ...args) {
    this._log('warn', message, ...args);
  }

  error(message, ...args) {
    this._log('error', message, ...args);
  }

  fatal(message, ...args) {
    this._log('fatal', message, ...args);
  }

  setLevel(level) {
    if (this.levels[level] !== undefined) {
      this.level = level;
    }
  }

  addOutput(output) {
    this.outputs.push(output);
  }

  removeOutput(output) {
    const index = this.outputs.indexOf(output);
    if (index > -1) {
      this.outputs.splice(index, 1);
    }
  }
}

export function createLogger(options) {
  return new Logger(options);
}

export class Performance {
  constructor() {
    this.marks = new Map();
    this.measures = new Map();
  }

  mark(name) {
    this.marks.set(name, performance.now());
  }

  measure(name, startMark, endMark) {
    const start = this.marks.get(startMark);
    const end = endMark ? this.marks.get(endMark) : performance.now();

    if (start === undefined) {
      throw new Error(`Mark "${startMark}" not found`);
    }

    const duration = end - start;
    this.measures.set(name, duration);

    return duration;
  }

  getMeasure(name) {
    return this.measures.get(name);
  }

  getAllMeasures() {
    return Object.fromEntries(this.measures);
  }

  clear() {
    this.marks.clear();
    this.measures.clear();
  }

  clearMarks() {
    this.marks.clear();
  }

  clearMeasures() {
    this.measures.clear();
  }
}

export function createPerformance() {
  return new Performance();
}

export function measureTime(fn, label) {
  const start = performance.now();
  const result = fn();
  const end = performance.now();
  const duration = end - start;

  if (label) {
    console.log(`${label}: ${duration.toFixed(2)}ms`);
  }

  return { result, duration };
}

export async function measureTimeAsync(fn, label) {
  const start = performance.now();
  const result = await fn();
  const end = performance.now();
  const duration = end - start;

  if (label) {
    console.log(`${label}: ${duration.toFixed(2)}ms`);
  }

  return { result, duration };
}

export class ErrorHandler {
  constructor(options = {}) {
    this.handlers = [];
    this.fallback = options.fallback || null;
    this.logErrors = options.logErrors !== false;
    this.rethrow = options.rethrow || false;
  }

  register(handler) {
    this.handlers.push(handler);
    return () => {
      const index = this.handlers.indexOf(handler);
      if (index > -1) {
        this.handlers.splice(index, 1);
      }
    };
  }

  async handle(error, context = {}) {
    if (this.logErrors) {
      console.error('Error:', error, 'Context:', context);
    }

    for (const handler of this.handlers) {
      try {
        const result = await handler(error, context);
        if (result !== undefined) {
          return result;
        }
      } catch (handlerError) {
        console.error('Error in error handler:', handlerError);
      }
    }

    if (this.fallback) {
      return this.fallback(error, context);
    }

    if (this.rethrow) {
      throw error;
    }
  }

  wrap(fn) {
    return async (...args) => {
      try {
        return await fn(...args);
      } catch (error) {
        return this.handle(error, { fn, args });
      }
    };
  }
}

export function createErrorHandler(options) {
  return new ErrorHandler(options);
}

export class Profiler {
  constructor() {
    this.profiles = new Map();
    this.active = new Map();
  }

  start(name) {
    this.active.set(name, {
      startTime: performance.now(),
      startMemory: performance.memory ? performance.memory.usedJSHeapSize : 0
    });
  }

  end(name) {
    const profile = this.active.get(name);

    if (!profile) {
      throw new Error(`Profile "${name}" not started`);
    }

    const endTime = performance.now();
    const endMemory = performance.memory ? performance.memory.usedJSHeapSize : 0;

    const result = {
      duration: endTime - profile.startTime,
      memory: endMemory - profile.startMemory,
      timestamp: new Date().toISOString()
    };

    if (!this.profiles.has(name)) {
      this.profiles.set(name, []);
    }

    this.profiles.get(name).push(result);
    this.active.delete(name);

    return result;
  }

  getProfile(name) {
    return this.profiles.get(name);
  }

  getAllProfiles() {
    return Object.fromEntries(this.profiles);
  }

  getStats(name) {
    const profiles = this.profiles.get(name);

    if (!profiles || profiles.length === 0) {
      return null;
    }

    const durations = profiles.map(p => p.duration);
    const memories = profiles.map(p => p.memory);

    return {
      count: profiles.length,
      avgDuration: durations.reduce((a, b) => a + b, 0) / durations.length,
      minDuration: Math.min(...durations),
      maxDuration: Math.max(...durations),
      avgMemory: memories.reduce((a, b) => a + b, 0) / memories.length,
      minMemory: Math.min(...memories),
      maxMemory: Math.max(...memories)
    };
  }

  clear(name) {
    if (name) {
      this.profiles.delete(name);
      this.active.delete(name);
    } else {
      this.profiles.clear();
      this.active.clear();
    }
  }
}

export function createProfiler() {
  return new Profiler();
}

export function profile(fn, name) {
  const profiler = new Profiler();
  return function(...args) {
    profiler.start(name || fn.name);
    const result = fn.apply(this, args);
    const stats = profiler.end(name || fn.name);
    console.log(`Profile ${name || fn.name}:`, stats);
    return result;
  };
}

export async function profileAsync(fn, name) {
  const profiler = new Profiler();
  return async function(...args) {
    profiler.start(name || fn.name);
    const result = await fn.apply(this, args);
    const stats = profiler.end(name || fn.name);
    console.log(`Profile ${name || fn.name}:`, stats);
    return result;
  };
}

export class Debugger {
  constructor(options = {}) {
    this.enabled = options.enabled !== false;
    this.breakpoints = new Set();
    this.watches = new Map();
    this.logs = [];
    this.maxLogs = options.maxLogs || 1000;
  }

  log(message, data) {
    if (!this.enabled) return;

    const entry = {
      timestamp: Date.now(),
      message,
      data,
      stack: new Error().stack
    };

    this.logs.push(entry);

    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }

    console.log(`[DEBUG] ${message}`, data);
  }

  breakpoint(name) {
    if (!this.enabled) return;

    if (this.breakpoints.has(name)) {
      debugger;
    }
  }

  addBreakpoint(name) {
    this.breakpoints.add(name);
  }

  removeBreakpoint(name) {
    this.breakpoints.delete(name);
  }

  watch(name, getValue) {
    this.watches.set(name, {
      getValue,
      lastValue: getValue()
    });
  }

  checkWatches() {
    if (!this.enabled) return;

    this.watches.forEach((watch, name) => {
      const currentValue = watch.getValue();

      if (currentValue !== watch.lastValue) {
        console.log(`[WATCH] ${name} changed:`, {
          old: watch.lastValue,
          new: currentValue
        });
        watch.lastValue = currentValue;
      }
    });
  }

  getLogs() {
    return this.logs;
  }

  clearLogs() {
    this.logs = [];
  }

  enable() {
    this.enabled = true;
  }

  disable() {
    this.enabled = false;
  }
}

export function createDebugger(options) {
  return new Debugger(options);
}
