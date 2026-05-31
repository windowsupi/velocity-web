export class VirtualScroller {
  constructor(container, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.items = options.items || [];
    this.itemHeight = options.itemHeight || 50;
    this.renderItem = options.renderItem || ((item) => item.toString());
    this.buffer = options.buffer || 5;
    this.scrollTop = 0;
    this.visibleStart = 0;
    this.visibleEnd = 0;
    this.viewport = null;
    this.content = null;

    this._init();
  }

  _init() {
    this.container.style.overflow = 'auto';
    this.container.style.position = 'relative';

    this.viewport = document.createElement('div');
    this.viewport.style.position = 'relative';
    this.viewport.style.height = `${this.items.length * this.itemHeight}px`;

    this.content = document.createElement('div');
    this.content.style.position = 'absolute';
    this.content.style.top = '0';
    this.content.style.left = '0';
    this.content.style.right = '0';

    this.viewport.appendChild(this.content);
    this.container.appendChild(this.viewport);

    this.container.addEventListener('scroll', () => this._onScroll());
    this._render();
  }

  _onScroll() {
    this.scrollTop = this.container.scrollTop;
    this._render();
  }

  _render() {
    const containerHeight = this.container.clientHeight;
    const start = Math.floor(this.scrollTop / this.itemHeight);
    const end = Math.ceil((this.scrollTop + containerHeight) / this.itemHeight);

    this.visibleStart = Math.max(0, start - this.buffer);
    this.visibleEnd = Math.min(this.items.length, end + this.buffer);

    this.content.style.transform = `translateY(${this.visibleStart * this.itemHeight}px)`;
    this.content.innerHTML = '';

    for (let i = this.visibleStart; i < this.visibleEnd; i++) {
      const item = this.items[i];
      const element = document.createElement('div');
      element.style.height = `${this.itemHeight}px`;
      element.innerHTML = this.renderItem(item, i);
      this.content.appendChild(element);
    }
  }

  setItems(items) {
    this.items = items;
    this.viewport.style.height = `${this.items.length * this.itemHeight}px`;
    this._render();
  }

  scrollToIndex(index) {
    this.container.scrollTop = index * this.itemHeight;
  }

  destroy() {
    this.container.removeEventListener('scroll', this._onScroll);
    this.container.innerHTML = '';
  }
}

export function createVirtualScroller(container, options) {
  return new VirtualScroller(container, options);
}

export class InfiniteScroll {
  constructor(container, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.loadMore = options.loadMore || (() => Promise.resolve([]));
    this.threshold = options.threshold || 200;
    this.loading = false;
    this.hasMore = true;
    this.onLoad = options.onLoad || null;
    this.onError = options.onError || null;

    this._init();
  }

  _init() {
    this.container.addEventListener('scroll', () => this._onScroll());
  }

  async _onScroll() {
    if (this.loading || !this.hasMore) return;

    const scrollTop = this.container.scrollTop;
    const scrollHeight = this.container.scrollHeight;
    const clientHeight = this.container.clientHeight;

    if (scrollHeight - scrollTop - clientHeight < this.threshold) {
      await this._load();
    }
  }

  async _load() {
    if (this.loading) return;

    this.loading = true;

    try {
      const items = await this.loadMore();

      if (!items || items.length === 0) {
        this.hasMore = false;
      }

      if (this.onLoad) {
        this.onLoad(items);
      }
    } catch (error) {
      if (this.onError) {
        this.onError(error);
      }
    } finally {
      this.loading = false;
    }
  }

  reset() {
    this.loading = false;
    this.hasMore = true;
  }

  destroy() {
    this.container.removeEventListener('scroll', this._onScroll);
  }
}

export function createInfiniteScroll(container, options) {
  return new InfiniteScroll(container, options);
}

export class LazyLoader {
  constructor(options = {}) {
    this.selector = options.selector || '[data-lazy]';
    this.rootMargin = options.rootMargin || '50px';
    this.threshold = options.threshold || 0.01;
    this.onLoad = options.onLoad || null;
    this.observer = null;

    this._init();
  }

  _init() {
    if (!('IntersectionObserver' in window)) {
      this._loadAll();
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => this._onIntersect(entries),
      {
        rootMargin: this.rootMargin,
        threshold: this.threshold
      }
    );

    this.observe();
  }

  observe(elements) {
    const targets = elements || document.querySelectorAll(this.selector);

    targets.forEach(element => {
      this.observer.observe(element);
    });
  }

  _onIntersect(entries) {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        this._load(entry.target);
        this.observer.unobserve(entry.target);
      }
    });
  }

  _load(element) {
    const src = element.dataset.lazy;

    if (!src) return;

    if (element.tagName === 'IMG') {
      element.src = src;
    } else {
      element.style.backgroundImage = `url(${src})`;
    }

    element.removeAttribute('data-lazy');

    if (this.onLoad) {
      this.onLoad(element);
    }
  }

  _loadAll() {
    const elements = document.querySelectorAll(this.selector);
    elements.forEach(element => this._load(element));
  }

  destroy() {
    if (this.observer) {
      this.observer.disconnect();
    }
  }
}

export function createLazyLoader(options) {
  return new LazyLoader(options);
}

export class Draggable {
  constructor(element, options = {}) {
    this.element = typeof element === 'string' ? document.querySelector(element) : element;
    this.handle = options.handle ? this.element.querySelector(options.handle) : this.element;
    this.onDragStart = options.onDragStart || null;
    this.onDrag = options.onDrag || null;
    this.onDragEnd = options.onDragEnd || null;
    this.axis = options.axis || 'both';
    this.bounds = options.bounds || null;
    this.grid = options.grid || null;
    this.dragging = false;
    this.startX = 0;
    this.startY = 0;
    this.offsetX = 0;
    this.offsetY = 0;

    this._init();
  }

  _init() {
    this.handle.style.cursor = 'move';
    this.handle.addEventListener('mousedown', (e) => this._onMouseDown(e));
    this.handle.addEventListener('touchstart', (e) => this._onTouchStart(e));
  }

  _onMouseDown(e) {
    e.preventDefault();
    this._startDrag(e.clientX, e.clientY);

    const onMouseMove = (e) => this._onMouseMove(e);
    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      this._endDrag();
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }

  _onTouchStart(e) {
    const touch = e.touches[0];
    this._startDrag(touch.clientX, touch.clientY);

    const onTouchMove = (e) => this._onTouchMove(e);
    const onTouchEnd = () => {
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
      this._endDrag();
    };

    document.addEventListener('touchmove', onTouchMove);
    document.addEventListener('touchend', onTouchEnd);
  }

  _startDrag(x, y) {
    this.dragging = true;
    this.startX = x;
    this.startY = y;

    const rect = this.element.getBoundingClientRect();
    this.offsetX = rect.left;
    this.offsetY = rect.top;

    if (this.onDragStart) {
      this.onDragStart({ x: this.offsetX, y: this.offsetY });
    }
  }

  _onMouseMove(e) {
    if (!this.dragging) return;
    this._drag(e.clientX, e.clientY);
  }

  _onTouchMove(e) {
    if (!this.dragging) return;
    const touch = e.touches[0];
    this._drag(touch.clientX, touch.clientY);
  }

  _drag(x, y) {
    let deltaX = x - this.startX;
    let deltaY = y - this.startY;

    if (this.grid) {
      deltaX = Math.round(deltaX / this.grid[0]) * this.grid[0];
      deltaY = Math.round(deltaY / this.grid[1]) * this.grid[1];
    }

    let newX = this.offsetX + deltaX;
    let newY = this.offsetY + deltaY;

    if (this.bounds) {
      newX = Math.max(this.bounds.left, Math.min(newX, this.bounds.right));
      newY = Math.max(this.bounds.top, Math.min(newY, this.bounds.bottom));
    }

    if (this.axis === 'x') {
      this.element.style.left = `${newX}px`;
    } else if (this.axis === 'y') {
      this.element.style.top = `${newY}px`;
    } else {
      this.element.style.left = `${newX}px`;
      this.element.style.top = `${newY}px`;
    }

    if (this.onDrag) {
      this.onDrag({ x: newX, y: newY });
    }
  }

  _endDrag() {
    this.dragging = false;

    if (this.onDragEnd) {
      const rect = this.element.getBoundingClientRect();
      this.onDragEnd({ x: rect.left, y: rect.top });
    }
  }

  destroy() {
    this.handle.removeEventListener('mousedown', this._onMouseDown);
    this.handle.removeEventListener('touchstart', this._onTouchStart);
  }
}

export function createDraggable(element, options) {
  return new Draggable(element, options);
}

export class Resizable {
  constructor(element, options = {}) {
    this.element = typeof element === 'string' ? document.querySelector(element) : element;
    this.handles = options.handles || ['se'];
    this.minWidth = options.minWidth || 50;
    this.minHeight = options.minHeight || 50;
    this.maxWidth = options.maxWidth || Infinity;
    this.maxHeight = options.maxHeight || Infinity;
    this.onResizeStart = options.onResizeStart || null;
    this.onResize = options.onResize || null;
    this.onResizeEnd = options.onResizeEnd || null;
    this.resizing = false;
    this.handleElements = [];

    this._init();
  }

  _init() {
    this.element.style.position = 'relative';

    this.handles.forEach(handle => {
      const handleElement = document.createElement('div');
      handleElement.className = `resize-handle resize-handle-${handle}`;
      handleElement.style.cssText = this._getHandleStyles(handle);
      handleElement.dataset.handle = handle;

      handleElement.addEventListener('mousedown', (e) => this._onMouseDown(e, handle));
      this.element.appendChild(handleElement);
      this.handleElements.push(handleElement);
    });
  }

  _getHandleStyles(handle) {
    const base = 'position: absolute; z-index: 10;';
    const styles = {
      n: base + 'top: 0; left: 0; right: 0; height: 5px; cursor: ns-resize;',
      s: base + 'bottom: 0; left: 0; right: 0; height: 5px; cursor: ns-resize;',
      e: base + 'top: 0; right: 0; bottom: 0; width: 5px; cursor: ew-resize;',
      w: base + 'top: 0; left: 0; bottom: 0; width: 5px; cursor: ew-resize;',
      ne: base + 'top: 0; right: 0; width: 10px; height: 10px; cursor: nesw-resize;',
      nw: base + 'top: 0; left: 0; width: 10px; height: 10px; cursor: nwse-resize;',
      se: base + 'bottom: 0; right: 0; width: 10px; height: 10px; cursor: nwse-resize;',
      sw: base + 'bottom: 0; left: 0; width: 10px; height: 10px; cursor: nesw-resize;'
    };
    return styles[handle] || '';
  }

  _onMouseDown(e, handle) {
    e.preventDefault();
    e.stopPropagation();

    this.resizing = true;
    const startX = e.clientX;
    const startY = e.clientY;
    const startWidth = this.element.offsetWidth;
    const startHeight = this.element.offsetHeight;
    const startLeft = this.element.offsetLeft;
    const startTop = this.element.offsetTop;

    if (this.onResizeStart) {
      this.onResizeStart({ width: startWidth, height: startHeight });
    }

    const onMouseMove = (e) => {
      const deltaX = e.clientX - startX;
      const deltaY = e.clientY - startY;

      let newWidth = startWidth;
      let newHeight = startHeight;
      let newLeft = startLeft;
      let newTop = startTop;

      if (handle.includes('e')) {
        newWidth = Math.max(this.minWidth, Math.min(startWidth + deltaX, this.maxWidth));
      }
      if (handle.includes('w')) {
        newWidth = Math.max(this.minWidth, Math.min(startWidth - deltaX, this.maxWidth));
        newLeft = startLeft + (startWidth - newWidth);
      }
      if (handle.includes('s')) {
        newHeight = Math.max(this.minHeight, Math.min(startHeight + deltaY, this.maxHeight));
      }
      if (handle.includes('n')) {
        newHeight = Math.max(this.minHeight, Math.min(startHeight - deltaY, this.maxHeight));
        newTop = startTop + (startHeight - newHeight);
      }

      this.element.style.width = `${newWidth}px`;
      this.element.style.height = `${newHeight}px`;
      this.element.style.left = `${newLeft}px`;
      this.element.style.top = `${newTop}px`;

      if (this.onResize) {
        this.onResize({ width: newWidth, height: newHeight });
      }
    };

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      this.resizing = false;

      if (this.onResizeEnd) {
        this.onResizeEnd({
          width: this.element.offsetWidth,
          height: this.element.offsetHeight
        });
      }
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }

  destroy() {
    this.handleElements.forEach(handle => {
      handle.removeEventListener('mousedown', this._onMouseDown);
      handle.remove();
    });
    this.handleElements = [];
  }
}

export function createResizable(element, options) {
  return new Resizable(element, options);
}
