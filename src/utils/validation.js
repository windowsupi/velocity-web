export class Validator {
  constructor() {
    this.rules = new Map();
    this.messages = new Map();
    this.customValidators = new Map();

    this._registerDefaultValidators();
  }

  _registerDefaultValidators() {
    this.customValidators.set('required', (value) => {
      if (Array.isArray(value)) return value.length > 0;
      if (typeof value === 'string') return value.trim().length > 0;
      return value !== null && value !== undefined;
    });

    this.customValidators.set('email', (value) => {
      const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return regex.test(value);
    });

    this.customValidators.set('url', (value) => {
      try {
        new URL(value);
        return true;
      } catch {
        return false;
      }
    });

    this.customValidators.set('min', (value, min) => {
      if (typeof value === 'number') return value >= min;
      if (typeof value === 'string') return value.length >= min;
      if (Array.isArray(value)) return value.length >= min;
      return false;
    });

    this.customValidators.set('max', (value, max) => {
      if (typeof value === 'number') return value <= max;
      if (typeof value === 'string') return value.length <= max;
      if (Array.isArray(value)) return value.length <= max;
      return false;
    });

    this.customValidators.set('between', (value, min, max) => {
      if (typeof value === 'number') return value >= min && value <= max;
      if (typeof value === 'string') return value.length >= min && value.length <= max;
      return false;
    });

    this.customValidators.set('pattern', (value, pattern) => {
      const regex = typeof pattern === 'string' ? new RegExp(pattern) : pattern;
      return regex.test(value);
    });

    this.customValidators.set('numeric', (value) => {
      return !isNaN(parseFloat(value)) && isFinite(value);
    });

    this.customValidators.set('integer', (value) => {
      return Number.isInteger(Number(value));
    });

    this.customValidators.set('alpha', (value) => {
      return /^[a-zA-Z]+$/.test(value);
    });

    this.customValidators.set('alphanumeric', (value) => {
      return /^[a-zA-Z0-9]+$/.test(value);
    });

    this.customValidators.set('date', (value) => {
      const date = new Date(value);
      return date instanceof Date && !isNaN(date);
    });

    this.customValidators.set('before', (value, targetDate) => {
      return new Date(value) < new Date(targetDate);
    });

    this.customValidators.set('after', (value, targetDate) => {
      return new Date(value) > new Date(targetDate);
    });

    this.customValidators.set('in', (value, ...options) => {
      return options.includes(value);
    });

    this.customValidators.set('notIn', (value, ...options) => {
      return !options.includes(value);
    });

    this.customValidators.set('confirmed', (value, confirmValue) => {
      return value === confirmValue;
    });

    this.customValidators.set('different', (value, otherValue) => {
      return value !== otherValue;
    });

    this.customValidators.set('same', (value, otherValue) => {
      return value === otherValue;
    });
  }

  addRule(field, rule, params = [], message = '') {
    if (!this.rules.has(field)) {
      this.rules.set(field, []);
    }

    this.rules.get(field).push({ rule, params, message });
    return this;
  }

  required(field, message = '') {
    return this.addRule(field, 'required', [], message || `${field} is required`);
  }

  email(field, message = '') {
    return this.addRule(field, 'email', [], message || `${field} must be a valid email`);
  }

  url(field, message = '') {
    return this.addRule(field, 'url', [], message || `${field} must be a valid URL`);
  }

  min(field, min, message = '') {
    return this.addRule(field, 'min', [min], message || `${field} must be at least ${min}`);
  }

  max(field, max, message = '') {
    return this.addRule(field, 'max', [max], message || `${field} must not exceed ${max}`);
  }

  between(field, min, max, message = '') {
    return this.addRule(field, 'between', [min, max], message || `${field} must be between ${min} and ${max}`);
  }

  pattern(field, pattern, message = '') {
    return this.addRule(field, 'pattern', [pattern], message || `${field} format is invalid`);
  }

  numeric(field, message = '') {
    return this.addRule(field, 'numeric', [], message || `${field} must be numeric`);
  }

  integer(field, message = '') {
    return this.addRule(field, 'integer', [], message || `${field} must be an integer`);
  }

  alpha(field, message = '') {
    return this.addRule(field, 'alpha', [], message || `${field} must contain only letters`);
  }

  alphanumeric(field, message = '') {
    return this.addRule(field, 'alphanumeric', [], message || `${field} must be alphanumeric`);
  }

  custom(field, validator, message = '') {
    const ruleName = `custom_${field}_${Date.now()}`;
    this.customValidators.set(ruleName, validator);
    return this.addRule(field, ruleName, [], message || `${field} validation failed`);
  }

  registerValidator(name, validator) {
    this.customValidators.set(name, validator);
  }

  validate(data) {
    const errors = {};

    for (const [field, rules] of this.rules) {
      const value = this._getNestedValue(data, field);

      for (const { rule, params, message } of rules) {
        const validator = this.customValidators.get(rule);

        if (!validator) {
          console.warn(`Validator "${rule}" not found`);
          continue;
        }

        const isValid = validator(value, ...params);

        if (!isValid) {
          if (!errors[field]) {
            errors[field] = [];
          }
          errors[field].push(message);
        }
      }
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors
    };
  }

  async validateAsync(data) {
    return this.validate(data);
  }

  _getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  reset() {
    this.rules.clear();
    this.messages.clear();
  }

  removeRule(field) {
    this.rules.delete(field);
  }
}

export function createValidator() {
  return new Validator();
}

export function validate(data, rules) {
  const validator = new Validator();

  for (const [field, fieldRules] of Object.entries(rules)) {
    if (Array.isArray(fieldRules)) {
      fieldRules.forEach(rule => {
        if (typeof rule === 'string') {
          const [ruleName, ...params] = rule.split(':');
          validator.addRule(field, ruleName, params);
        } else if (typeof rule === 'object') {
          validator.addRule(field, rule.name, rule.params || [], rule.message || '');
        }
      });
    }
  }

  return validator.validate(data);
}
