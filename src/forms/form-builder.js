export class FormBuilder {
  constructor() {
    this.fields = new Map();
    this.validators = new Map();
    this.errors = new Map();
    this.touched = new Set();
    this.dirty = new Set();
    this.submitted = false;
    this.onSubmitCallbacks = [];
    this.onChangeCallbacks = [];
  }

  addField(name, config = {}) {
    this.fields.set(name, {
      value: config.value || '',
      defaultValue: config.value || '',
      type: config.type || 'text',
      required: config.required || false,
      disabled: config.disabled || false,
      readonly: config.readonly || false,
      placeholder: config.placeholder || '',
      label: config.label || name,
      validators: config.validators || []
    });

    if (config.validators) {
      this.validators.set(name, config.validators);
    }

    return this;
  }

  removeField(name) {
    this.fields.delete(name);
    this.validators.delete(name);
    this.errors.delete(name);
    this.touched.delete(name);
    this.dirty.delete(name);
    return this;
  }

  setValue(name, value) {
    const field = this.fields.get(name);
    if (field) {
      field.value = value;
      this.dirty.add(name);
      this._validateField(name);
      this._notifyChange(name, value);
    }
    return this;
  }

  getValue(name) {
    const field = this.fields.get(name);
    return field ? field.value : undefined;
  }

  getValues() {
    const values = {};
    this.fields.forEach((field, name) => {
      values[name] = field.value;
    });
    return values;
  }

  setValues(values) {
    Object.entries(values).forEach(([name, value]) => {
      this.setValue(name, value);
    });
    return this;
  }

  reset() {
    this.fields.forEach((field, name) => {
      field.value = field.defaultValue;
    });
    this.errors.clear();
    this.touched.clear();
    this.dirty.clear();
    this.submitted = false;
    return this;
  }

  resetField(name) {
    const field = this.fields.get(name);
    if (field) {
      field.value = field.defaultValue;
      this.errors.delete(name);
      this.touched.delete(name);
      this.dirty.delete(name);
    }
    return this;
  }

  touch(name) {
    this.touched.add(name);
    return this;
  }

  touchAll() {
    this.fields.forEach((_, name) => this.touched.add(name));
    return this;
  }

  _validateField(name) {
    const field = this.fields.get(name);
    const validators = this.validators.get(name);

    if (!validators || validators.length === 0) {
      this.errors.delete(name);
      return true;
    }

    const fieldErrors = [];

    for (const validator of validators) {
      const result = validator(field.value, this.getValues());

      if (result !== true) {
        fieldErrors.push(result);
      }
    }

    if (fieldErrors.length > 0) {
      this.errors.set(name, fieldErrors);
      return false;
    } else {
      this.errors.delete(name);
      return true;
    }
  }

  validate() {
    let isValid = true;

    this.fields.forEach((_, name) => {
      const fieldValid = this._validateField(name);
      if (!fieldValid) {
        isValid = false;
      }
    });

    return isValid;
  }

  async validateAsync() {
    return this.validate();
  }

  isValid() {
    return this.errors.size === 0;
  }

  getErrors(name) {
    if (name) {
      return this.errors.get(name) || [];
    }
    return Object.fromEntries(this.errors);
  }

  hasError(name) {
    return this.errors.has(name);
  }

  isTouched(name) {
    return this.touched.has(name);
  }

  isDirty(name) {
    return this.dirty.has(name);
  }

  isPristine(name) {
    return !this.dirty.has(name);
  }

  isSubmitted() {
    return this.submitted;
  }

  async submit() {
    this.submitted = true;
    this.touchAll();

    const isValid = this.validate();

    if (!isValid) {
      return {
        success: false,
        errors: this.getErrors()
      };
    }

    const values = this.getValues();

    for (const callback of this.onSubmitCallbacks) {
      await callback(values);
    }

    return {
      success: true,
      values
    };
  }

  onSubmit(callback) {
    this.onSubmitCallbacks.push(callback);
    return () => {
      const index = this.onSubmitCallbacks.indexOf(callback);
      if (index > -1) {
        this.onSubmitCallbacks.splice(index, 1);
      }
    };
  }

  onChange(callback) {
    this.onChangeCallbacks.push(callback);
    return () => {
      const index = this.onChangeCallbacks.indexOf(callback);
      if (index > -1) {
        this.onChangeCallbacks.splice(index, 1);
      }
    };
  }

  _notifyChange(name, value) {
    this.onChangeCallbacks.forEach(callback => {
      callback(name, value, this.getValues());
    });
  }

  disable(name) {
    const field = this.fields.get(name);
    if (field) {
      field.disabled = true;
    }
    return this;
  }

  enable(name) {
    const field = this.fields.get(name);
    if (field) {
      field.disabled = false;
    }
    return this;
  }

  isDisabled(name) {
    const field = this.fields.get(name);
    return field ? field.disabled : false;
  }

  setReadonly(name, readonly = true) {
    const field = this.fields.get(name);
    if (field) {
      field.readonly = readonly;
    }
    return this;
  }

  isReadonly(name) {
    const field = this.fields.get(name);
    return field ? field.readonly : false;
  }

  getField(name) {
    return this.fields.get(name);
  }

  getFields() {
    return Array.from(this.fields.entries()).map(([name, field]) => ({
      name,
      ...field
    }));
  }

  hasField(name) {
    return this.fields.has(name);
  }

  toJSON() {
    return {
      values: this.getValues(),
      errors: this.getErrors(),
      touched: Array.from(this.touched),
      dirty: Array.from(this.dirty),
      submitted: this.submitted
    };
  }

  fromJSON(data) {
    if (data.values) {
      this.setValues(data.values);
    }
    if (data.touched) {
      data.touched.forEach(name => this.touched.add(name));
    }
    if (data.dirty) {
      data.dirty.forEach(name => this.dirty.add(name));
    }
    if (data.submitted !== undefined) {
      this.submitted = data.submitted;
    }
    return this;
  }
}

export function createForm(config = {}) {
  const form = new FormBuilder();

  if (config.fields) {
    Object.entries(config.fields).forEach(([name, fieldConfig]) => {
      form.addField(name, fieldConfig);
    });
  }

  if (config.onSubmit) {
    form.onSubmit(config.onSubmit);
  }

  if (config.onChange) {
    form.onChange(config.onChange);
  }

  return form;
}

export function bindForm(form, element) {
  const inputs = element.querySelectorAll('input, select, textarea');

  inputs.forEach(input => {
    const name = input.name || input.id;
    if (!name) return;

    if (!form.hasField(name)) {
      form.addField(name, {
        value: input.value,
        type: input.type
      });
    }

    input.addEventListener('input', (e) => {
      form.setValue(name, e.target.value);
    });

    input.addEventListener('blur', () => {
      form.touch(name);
    });

    form.onChange((fieldName, value) => {
      if (fieldName === name && input.value !== value) {
        input.value = value;
      }
    });
  });

  element.addEventListener('submit', async (e) => {
    e.preventDefault();
    await form.submit();
  });

  return form;
}

export const validators = {
  required: (message = 'This field is required') => {
    return (value) => {
      if (!value || (typeof value === 'string' && value.trim() === '')) {
        return message;
      }
      return true;
    };
  },

  minLength: (min, message) => {
    return (value) => {
      if (value && value.length < min) {
        return message || `Minimum length is ${min}`;
      }
      return true;
    };
  },

  maxLength: (max, message) => {
    return (value) => {
      if (value && value.length > max) {
        return message || `Maximum length is ${max}`;
      }
      return true;
    };
  },

  pattern: (regex, message = 'Invalid format') => {
    return (value) => {
      if (value && !regex.test(value)) {
        return message;
      }
      return true;
    };
  },

  email: (message = 'Invalid email address') => {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return (value) => {
      if (value && !regex.test(value)) {
        return message;
      }
      return true;
    };
  },

  url: (message = 'Invalid URL') => {
    return (value) => {
      if (value) {
        try {
          new URL(value);
        } catch {
          return message;
        }
      }
      return true;
    };
  },

  min: (min, message) => {
    return (value) => {
      const num = Number(value);
      if (!isNaN(num) && num < min) {
        return message || `Minimum value is ${min}`;
      }
      return true;
    };
  },

  max: (max, message) => {
    return (value) => {
      const num = Number(value);
      if (!isNaN(num) && num > max) {
        return message || `Maximum value is ${max}`;
      }
      return true;
    };
  },

  match: (fieldName, message) => {
    return (value, allValues) => {
      if (value !== allValues[fieldName]) {
        return message || `Must match ${fieldName}`;
      }
      return true;
    };
  },

  custom: (fn, message = 'Validation failed') => {
    return (value, allValues) => {
      const result = fn(value, allValues);
      return result ? true : message;
    };
  }
};
