export function createElement(tag, props = {}, ...children) {
  const element = document.createElement(tag);

  for (const [key, value] of Object.entries(props)) {
    if (key === 'className') {
      element.className = value;
    } else if (key === 'style' && typeof value === 'object') {
      Object.assign(element.style, value);
    } else if (key.startsWith('on') && typeof value === 'function') {
      const event = key.slice(2).toLowerCase();
      element.addEventListener(event, value);
    } else {
      element.setAttribute(key, value);
    }
  }

  children.flat().forEach(child => {
    if (typeof child === 'string' || typeof child === 'number') {
      element.appendChild(document.createTextNode(child));
    } else if (child instanceof Node) {
      element.appendChild(child);
    }
  });

  return element;
}

export function mount(element, target) {
  if (typeof target === 'string') {
    target = document.querySelector(target);
  }
  if (target) {
    target.appendChild(element);
  }
  return element;
}

export function unmount(element) {
  if (element && element.parentNode) {
    element.parentNode.removeChild(element);
  }
}

export function addClass(element, ...classes) {
  element.classList.add(...classes);
}

export function removeClass(element, ...classes) {
  element.classList.remove(...classes);
}

export function toggleClass(element, className, force) {
  return element.classList.toggle(className, force);
}

export function hasClass(element, className) {
  return element.classList.contains(className);
}

export function setStyle(element, styles) {
  Object.assign(element.style, styles);
}

export function getStyle(element, property) {
  return window.getComputedStyle(element)[property];
}

export function setAttribute(element, key, value) {
  element.setAttribute(key, value);
}

export function getAttribute(element, key) {
  return element.getAttribute(key);
}

export function removeAttribute(element, key) {
  element.removeAttribute(key);
}

export function on(element, event, handler, options) {
  element.addEventListener(event, handler, options);
  return () => element.removeEventListener(event, handler, options);
}

export function off(element, event, handler, options) {
  element.removeEventListener(event, handler, options);
}

export function once(element, event, handler) {
  element.addEventListener(event, handler, { once: true });
}

export function delegate(parent, selector, event, handler) {
  const wrapper = (e) => {
    const target = e.target.closest(selector);
    if (target && parent.contains(target)) {
      handler.call(target, e);
    }
  };
  parent.addEventListener(event, wrapper);
  return () => parent.removeEventListener(event, wrapper);
}

export function query(selector, context = document) {
  return context.querySelector(selector);
}

export function queryAll(selector, context = document) {
  return Array.from(context.querySelectorAll(selector));
}

export function closest(element, selector) {
  return element.closest(selector);
}

export function matches(element, selector) {
  return element.matches(selector);
}

export function siblings(element) {
  return Array.from(element.parentNode.children).filter(child => child !== element);
}

export function next(element) {
  return element.nextElementSibling;
}

export function prev(element) {
  return element.previousElementSibling;
}

export function parent(element) {
  return element.parentElement;
}

export function children(element) {
  return Array.from(element.children);
}

export function empty(element) {
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
}

export function clone(element, deep = true) {
  return element.cloneNode(deep);
}

export function replace(oldElement, newElement) {
  oldElement.parentNode.replaceChild(newElement, oldElement);
}

export function insertBefore(newElement, referenceElement) {
  referenceElement.parentNode.insertBefore(newElement, referenceElement);
}

export function insertAfter(newElement, referenceElement) {
  referenceElement.parentNode.insertBefore(newElement, referenceElement.nextSibling);
}

export function prepend(parent, element) {
  parent.insertBefore(element, parent.firstChild);
}

export function append(parent, element) {
  parent.appendChild(element);
}

export function isVisible(element) {
  return !!(element.offsetWidth || element.offsetHeight || element.getClientRects().length);
}

export function isInViewport(element) {
  const rect = element.getBoundingClientRect();
  return (
    rect.top >= 0 &&
    rect.left >= 0 &&
    rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
    rect.right <= (window.innerWidth || document.documentElement.clientWidth)
  );
}

export function scrollTo(element, options = {}) {
  element.scrollIntoView(options);
}

export function getOffset(element) {
  const rect = element.getBoundingClientRect();
  return {
    top: rect.top + window.pageYOffset,
    left: rect.left + window.pageXOffset
  };
}

export function getPosition(element) {
  return {
    top: element.offsetTop,
    left: element.offsetLeft
  };
}

export function getSize(element) {
  return {
    width: element.offsetWidth,
    height: element.offsetHeight
  };
}

export function setData(element, key, value) {
  element.dataset[key] = value;
}

export function getData(element, key) {
  return element.dataset[key];
}

export function removeData(element, key) {
  delete element.dataset[key];
}
