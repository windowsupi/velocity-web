export class Transition {
  constructor(element, options = {}) {
    this.element = element;
    this.duration = options.duration || 300;
    this.enterClass = options.enterClass || 'v-enter';
    this.enterActiveClass = options.enterActiveClass || 'v-enter-active';
    this.enterToClass = options.enterToClass || 'v-enter-to';
    this.leaveClass = options.leaveClass || 'v-leave';
    this.leaveActiveClass = options.leaveActiveClass || 'v-leave-active';
    this.leaveToClass = options.leaveToClass || 'v-leave-to';
    this.onBeforeEnter = options.onBeforeEnter || null;
    this.onEnter = options.onEnter || null;
    this.onAfterEnter = options.onAfterEnter || null;
    this.onBeforeLeave = options.onBeforeLeave || null;
    this.onLeave = options.onLeave || null;
    this.onAfterLeave = options.onAfterLeave || null;
  }

  async enter() {
    if (this.onBeforeEnter) {
      this.onBeforeEnter(this.element);
    }

    this.element.classList.add(this.enterClass);
    this.element.classList.add(this.enterActiveClass);

    await this._nextFrame();

    this.element.classList.remove(this.enterClass);
    this.element.classList.add(this.enterToClass);

    if (this.onEnter) {
      this.onEnter(this.element);
    }

    await this._wait(this.duration);

    this.element.classList.remove(this.enterActiveClass);
    this.element.classList.remove(this.enterToClass);

    if (this.onAfterEnter) {
      this.onAfterEnter(this.element);
    }
  }

  async leave() {
    if (this.onBeforeLeave) {
      this.onBeforeLeave(this.element);
    }

    this.element.classList.add(this.leaveClass);
    this.element.classList.add(this.leaveActiveClass);

    await this._nextFrame();

    this.element.classList.remove(this.leaveClass);
    this.element.classList.add(this.leaveToClass);

    if (this.onLeave) {
      this.onLeave(this.element);
    }

    await this._wait(this.duration);

    this.element.classList.remove(this.leaveActiveClass);
    this.element.classList.remove(this.leaveToClass);

    if (this.onAfterLeave) {
      this.onAfterLeave(this.element);
    }
  }

  _nextFrame() {
    return new Promise(resolve => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });
  }

  _wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export function createTransition(element, options) {
  return new Transition(element, options);
}

export class TransitionGroup {
  constructor(container, options = {}) {
    this.container = container;
    this.options = options;
    this.transitions = new Map();
  }

  add(element) {
    const transition = new Transition(element, this.options);
    this.transitions.set(element, transition);
    return transition.enter();
  }

  remove(element) {
    const transition = this.transitions.get(element);
    if (transition) {
      return transition.leave().then(() => {
        this.transitions.delete(element);
      });
    }
  }

  clear() {
    const promises = [];
    this.transitions.forEach((transition, element) => {
      promises.push(this.remove(element));
    });
    return Promise.all(promises);
  }
}

export function createTransitionGroup(container, options) {
  return new TransitionGroup(container, options);
}

export class Modal {
  constructor(options = {}) {
    this.title = options.title || '';
    this.content = options.content || '';
    this.width = options.width || '500px';
    this.closable = options.closable !== false;
    this.maskClosable = options.maskClosable !== false;
    this.footer = options.footer || null;
    this.onOk = options.onOk || null;
    this.onCancel = options.onCancel || null;
    this.element = null;
    this.mask = null;
    this.visible = false;
  }

  show() {
    if (this.visible) return;

    this._createElements();
    document.body.appendChild(this.mask);
    document.body.appendChild(this.element);

    requestAnimationFrame(() => {
      this.mask.classList.add('visible');
      this.element.classList.add('visible');
    });

    this.visible = true;
  }

  hide() {
    if (!this.visible) return;

    this.mask.classList.remove('visible');
    this.element.classList.remove('visible');

    setTimeout(() => {
      if (this.mask && this.mask.parentNode) {
        this.mask.parentNode.removeChild(this.mask);
      }
      if (this.element && this.element.parentNode) {
        this.element.parentNode.removeChild(this.element);
      }
      this.visible = false;
    }, 300);
  }

  _createElements() {
    this.mask = document.createElement('div');
    this.mask.className = 'modal-mask';
    this.mask.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.5);
      opacity: 0;
      transition: opacity 0.3s;
      z-index: 1000;
    `;

    if (this.maskClosable) {
      this.mask.addEventListener('click', () => this.hide());
    }

    this.element = document.createElement('div');
    this.element.className = 'modal';
    this.element.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) scale(0.9);
      width: ${this.width};
      background: white;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      opacity: 0;
      transition: all 0.3s;
      z-index: 1001;
    `;

    const header = document.createElement('div');
    header.className = 'modal-header';
    header.style.cssText = `
      padding: 16px 24px;
      border-bottom: 1px solid #f0f0f0;
      font-size: 16px;
      font-weight: 500;
    `;
    header.textContent = this.title;

    const body = document.createElement('div');
    body.className = 'modal-body';
    body.style.cssText = `
      padding: 24px;
    `;

    if (typeof this.content === 'string') {
      body.innerHTML = this.content;
    } else if (this.content instanceof Node) {
      body.appendChild(this.content);
    }

    const footer = document.createElement('div');
    footer.className = 'modal-footer';
    footer.style.cssText = `
      padding: 10px 16px;
      border-top: 1px solid #f0f0f0;
      text-align: right;
    `;

    if (this.footer) {
      if (typeof this.footer === 'string') {
        footer.innerHTML = this.footer;
      } else if (this.footer instanceof Node) {
        footer.appendChild(this.footer);
      }
    } else {
      const cancelBtn = document.createElement('button');
      cancelBtn.textContent = 'Cancel';
      cancelBtn.style.cssText = `
        margin-right: 8px;
        padding: 4px 15px;
        border: 1px solid #d9d9d9;
        border-radius: 2px;
        background: white;
        cursor: pointer;
      `;
      cancelBtn.addEventListener('click', () => {
        if (this.onCancel) {
          this.onCancel();
        }
        this.hide();
      });

      const okBtn = document.createElement('button');
      okBtn.textContent = 'OK';
      okBtn.style.cssText = `
        padding: 4px 15px;
        border: none;
        border-radius: 2px;
        background: #1890ff;
        color: white;
        cursor: pointer;
      `;
      okBtn.addEventListener('click', () => {
        if (this.onOk) {
          this.onOk();
        }
        this.hide();
      });

      footer.appendChild(cancelBtn);
      footer.appendChild(okBtn);
    }

    this.element.appendChild(header);
    this.element.appendChild(body);
    this.element.appendChild(footer);

    this.element.querySelector('.visible')?.style.setProperty('opacity', '1');
    this.element.querySelector('.visible')?.style.setProperty('transform', 'translate(-50%, -50%) scale(1)');
  }

  setTitle(title) {
    this.title = title;
    if (this.element) {
      const header = this.element.querySelector('.modal-header');
      if (header) {
        header.textContent = title;
      }
    }
  }

  setContent(content) {
    this.content = content;
    if (this.element) {
      const body = this.element.querySelector('.modal-body');
      if (body) {
        if (typeof content === 'string') {
          body.innerHTML = content;
        } else if (content instanceof Node) {
          body.innerHTML = '';
          body.appendChild(content);
        }
      }
    }
  }
}

export function createModal(options) {
  return new Modal(options);
}

export function showModal(options) {
  const modal = new Modal(options);
  modal.show();
  return modal;
}

export class Notification {
  constructor(options = {}) {
    this.message = options.message || '';
    this.type = options.type || 'info';
    this.duration = options.duration || 3000;
    this.position = options.position || 'top-right';
    this.closable = options.closable !== false;
    this.onClose = options.onClose || null;
    this.element = null;
  }

  show() {
    this._createElement();

    let container = document.querySelector(`.notification-container-${this.position}`);

    if (!container) {
      container = document.createElement('div');
      container.className = `notification-container notification-container-${this.position}`;
      container.style.cssText = this._getContainerStyles();
      document.body.appendChild(container);
    }

    container.appendChild(this.element);

    requestAnimationFrame(() => {
      this.element.classList.add('visible');
    });

    if (this.duration > 0) {
      setTimeout(() => this.hide(), this.duration);
    }
  }

  hide() {
    if (!this.element) return;

    this.element.classList.remove('visible');

    setTimeout(() => {
      if (this.element && this.element.parentNode) {
        this.element.parentNode.removeChild(this.element);
      }

      if (this.onClose) {
        this.onClose();
      }
    }, 300);
  }

  _createElement() {
    this.element = document.createElement('div');
    this.element.className = `notification notification-${this.type}`;
    this.element.style.cssText = `
      padding: 16px;
      margin-bottom: 16px;
      background: white;
      border-radius: 4px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      transform: translateX(${this.position.includes('right') ? '100%' : '-100%'});
      opacity: 0;
      transition: all 0.3s;
    `;

    const content = document.createElement('div');
    content.textContent = this.message;
    this.element.appendChild(content);

    if (this.closable) {
      const closeBtn = document.createElement('button');
      closeBtn.textContent = '×';
      closeBtn.style.cssText = `
        position: absolute;
        top: 8px;
        right: 8px;
        border: none;
        background: none;
        font-size: 20px;
        cursor: pointer;
        color: #999;
      `;
      closeBtn.addEventListener('click', () => this.hide());
      this.element.appendChild(closeBtn);
    }

    this.element.querySelector('.visible')?.style.setProperty('transform', 'translateX(0)');
    this.element.querySelector('.visible')?.style.setProperty('opacity', '1');
  }

  _getContainerStyles() {
    const base = `
      position: fixed;
      z-index: 2000;
      pointer-events: none;
    `;

    const positions = {
      'top-right': 'top: 24px; right: 24px;',
      'top-left': 'top: 24px; left: 24px;',
      'bottom-right': 'bottom: 24px; right: 24px;',
      'bottom-left': 'bottom: 24px; left: 24px;',
      'top-center': 'top: 24px; left: 50%; transform: translateX(-50%);',
      'bottom-center': 'bottom: 24px; left: 50%; transform: translateX(-50%);'
    };

    return base + (positions[this.position] || positions['top-right']);
  }
}

export function notify(options) {
  const notification = new Notification(options);
  notification.show();
  return notification;
}

export const notification = {
  info: (message, options = {}) => notify({ ...options, message, type: 'info' }),
  success: (message, options = {}) => notify({ ...options, message, type: 'success' }),
  warning: (message, options = {}) => notify({ ...options, message, type: 'warning' }),
  error: (message, options = {}) => notify({ ...options, message, type: 'error' })
};
