export class HttpClient {
  constructor(options = {}) {
    this.baseURL = options.baseURL || '';
    this.timeout = options.timeout || 30000;
    this.headers = options.headers || {};
    this.interceptors = {
      request: [],
      response: []
    };
    this.retryConfig = options.retry || { attempts: 0, delay: 1000 };
  }

  async request(config) {
    let finalConfig = { ...config };
    finalConfig.headers = { ...this.headers, ...config.headers };

    for (const interceptor of this.interceptors.request) {
      finalConfig = await interceptor(finalConfig);
    }

    const url = this._buildURL(finalConfig.url, finalConfig.params);
    const options = this._buildOptions(finalConfig);

    let lastError;
    const maxAttempts = finalConfig.retry?.attempts ?? this.retryConfig.attempts;

    for (let attempt = 0; attempt <= maxAttempts; attempt++) {
      try {
        const response = await this._fetchWithTimeout(url, options, this.timeout);
        let processedResponse = await this._processResponse(response, finalConfig);

        for (const interceptor of this.interceptors.response) {
          processedResponse = await interceptor(processedResponse);
        }

        return processedResponse;

      } catch (error) {
        lastError = error;

        if (attempt < maxAttempts && this._shouldRetry(error, finalConfig)) {
          const delay = finalConfig.retry?.delay ?? this.retryConfig.delay;
          await this._sleep(delay * Math.pow(2, attempt));
          continue;
        }

        throw error;
      }
    }

    throw lastError;
  }

  _buildURL(path, params) {
    let url = path.startsWith('http') ? path : this.baseURL + path;

    if (params) {
      const queryString = Object.entries(params)
        .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
        .join('&');

      url += (url.includes('?') ? '&' : '?') + queryString;
    }

    return url;
  }

  _buildOptions(config) {
    const options = {
      method: config.method || 'GET',
      headers: config.headers || {}
    };

    if (config.data) {
      if (config.data instanceof FormData) {
        options.body = config.data;
      } else if (typeof config.data === 'object') {
        options.body = JSON.stringify(config.data);
        options.headers['Content-Type'] = 'application/json';
      } else {
        options.body = config.data;
      }
    }

    if (config.credentials) {
      options.credentials = config.credentials;
    }

    if (config.signal) {
      options.signal = config.signal;
    }

    return options;
  }

  async _fetchWithTimeout(url, options, timeout) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        throw new Error(`Request timeout after ${timeout}ms`);
      }
      throw error;
    }
  }

  async _processResponse(response, config) {
    const result = {
      status: response.status,
      statusText: response.statusText,
      headers: this._parseHeaders(response.headers),
      config,
      data: null
    };

    if (!response.ok) {
      const error = new Error(`HTTP Error ${response.status}: ${response.statusText}`);
      error.response = result;
      throw error;
    }

    const contentType = response.headers.get('content-type');

    if (contentType?.includes('application/json')) {
      result.data = await response.json();
    } else if (contentType?.includes('text')) {
      result.data = await response.text();
    } else if (config.responseType === 'blob') {
      result.data = await response.blob();
    } else if (config.responseType === 'arraybuffer') {
      result.data = await response.arrayBuffer();
    } else {
      result.data = await response.text();
    }

    return result;
  }

  _parseHeaders(headers) {
    const result = {};
    headers.forEach((value, key) => {
      result[key] = value;
    });
    return result;
  }

  _shouldRetry(error, config) {
    if (config.retry?.condition) {
      return config.retry.condition(error);
    }

    return error.response?.status >= 500 || error.message.includes('timeout');
  }

  _sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  get(url, config = {}) {
    return this.request({ ...config, method: 'GET', url });
  }

  post(url, data, config = {}) {
    return this.request({ ...config, method: 'POST', url, data });
  }

  put(url, data, config = {}) {
    return this.request({ ...config, method: 'PUT', url, data });
  }

  patch(url, data, config = {}) {
    return this.request({ ...config, method: 'PATCH', url, data });
  }

  delete(url, config = {}) {
    return this.request({ ...config, method: 'DELETE', url });
  }

  head(url, config = {}) {
    return this.request({ ...config, method: 'HEAD', url });
  }

  options(url, config = {}) {
    return this.request({ ...config, method: 'OPTIONS', url });
  }

  addRequestInterceptor(interceptor) {
    this.interceptors.request.push(interceptor);
    return () => {
      const index = this.interceptors.request.indexOf(interceptor);
      if (index > -1) {
        this.interceptors.request.splice(index, 1);
      }
    };
  }

  addResponseInterceptor(interceptor) {
    this.interceptors.response.push(interceptor);
    return () => {
      const index = this.interceptors.response.indexOf(interceptor);
      if (index > -1) {
        this.interceptors.response.splice(index, 1);
      }
    };
  }

  setHeader(key, value) {
    this.headers[key] = value;
  }

  removeHeader(key) {
    delete this.headers[key];
  }
}

export function createHttpClient(options) {
  return new HttpClient(options);
}
