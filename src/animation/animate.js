export class Animation {
  constructor(options = {}) {
    this.element = options.element;
    this.duration = options.duration || 300;
    this.easing = options.easing || 'ease';
    this.delay = options.delay || 0;
    this.iterations = options.iterations || 1;
    this.direction = options.direction || 'normal';
    this.fill = options.fill || 'both';
    this.onStart = options.onStart || null;
    this.onEnd = options.onEnd || null;
    this.onCancel = options.onCancel || null;
    this.animation = null;
  }

  play(keyframes) {
    if (this.animation) {
      this.animation.cancel();
    }

    if (this.onStart) {
      this.onStart();
    }

    this.animation = this.element.animate(keyframes, {
      duration: this.duration,
      easing: this.easing,
      delay: this.delay,
      iterations: this.iterations,
      direction: this.direction,
      fill: this.fill
    });

    this.animation.onfinish = () => {
      if (this.onEnd) {
        this.onEnd();
      }
    };

    this.animation.oncancel = () => {
      if (this.onCancel) {
        this.onCancel();
      }
    };

    return this.animation.finished;
  }

  pause() {
    if (this.animation) {
      this.animation.pause();
    }
  }

  resume() {
    if (this.animation) {
      this.animation.play();
    }
  }

  cancel() {
    if (this.animation) {
      this.animation.cancel();
    }
  }

  finish() {
    if (this.animation) {
      this.animation.finish();
    }
  }

  reverse() {
    if (this.animation) {
      this.animation.reverse();
    }
  }
}

export function fadeIn(element, duration = 300) {
  const animation = new Animation({ element, duration });
  return animation.play([
    { opacity: 0 },
    { opacity: 1 }
  ]);
}

export function fadeOut(element, duration = 300) {
  const animation = new Animation({ element, duration });
  return animation.play([
    { opacity: 1 },
    { opacity: 0 }
  ]);
}

export function slideDown(element, duration = 300) {
  const height = element.scrollHeight;
  const animation = new Animation({ element, duration });
  return animation.play([
    { height: 0, overflow: 'hidden' },
    { height: `${height}px`, overflow: 'hidden' }
  ]);
}

export function slideUp(element, duration = 300) {
  const height = element.scrollHeight;
  const animation = new Animation({ element, duration });
  return animation.play([
    { height: `${height}px`, overflow: 'hidden' },
    { height: 0, overflow: 'hidden' }
  ]);
}

export function slideToggle(element, duration = 300) {
  if (element.offsetHeight === 0) {
    return slideDown(element, duration);
  } else {
    return slideUp(element, duration);
  }
}

export function scale(element, from = 0, to = 1, duration = 300) {
  const animation = new Animation({ element, duration });
  return animation.play([
    { transform: `scale(${from})` },
    { transform: `scale(${to})` }
  ]);
}

export function rotate(element, from = 0, to = 360, duration = 300) {
  const animation = new Animation({ element, duration });
  return animation.play([
    { transform: `rotate(${from}deg)` },
    { transform: `rotate(${to}deg)` }
  ]);
}

export function shake(element, duration = 300) {
  const animation = new Animation({ element, duration });
  return animation.play([
    { transform: 'translateX(0)' },
    { transform: 'translateX(-10px)' },
    { transform: 'translateX(10px)' },
    { transform: 'translateX(-10px)' },
    { transform: 'translateX(10px)' },
    { transform: 'translateX(0)' }
  ]);
}

export function bounce(element, duration = 600) {
  const animation = new Animation({ element, duration });
  return animation.play([
    { transform: 'translateY(0)' },
    { transform: 'translateY(-30px)', offset: 0.4 },
    { transform: 'translateY(0)', offset: 0.6 },
    { transform: 'translateY(-15px)', offset: 0.8 },
    { transform: 'translateY(0)' }
  ]);
}

export function pulse(element, duration = 300) {
  const animation = new Animation({ element, duration });
  return animation.play([
    { transform: 'scale(1)' },
    { transform: 'scale(1.05)' },
    { transform: 'scale(1)' }
  ]);
}

export function flip(element, duration = 600) {
  const animation = new Animation({ element, duration });
  return animation.play([
    { transform: 'perspective(400px) rotateY(0)' },
    { transform: 'perspective(400px) rotateY(180deg)' }
  ]);
}

export function swing(element, duration = 600) {
  const animation = new Animation({ element, duration });
  return animation.play([
    { transform: 'rotate(0deg)' },
    { transform: 'rotate(15deg)', offset: 0.2 },
    { transform: 'rotate(-10deg)', offset: 0.4 },
    { transform: 'rotate(5deg)', offset: 0.6 },
    { transform: 'rotate(-5deg)', offset: 0.8 },
    { transform: 'rotate(0deg)' }
  ]);
}

export function createAnimation(element, options) {
  return new Animation({ element, ...options });
}

export const easings = {
  linear: 'linear',
  easeIn: 'ease-in',
  easeOut: 'ease-out',
  easeInOut: 'ease-in-out',
  easeInQuad: 'cubic-bezier(0.55, 0.085, 0.68, 0.53)',
  easeOutQuad: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
  easeInOutQuad: 'cubic-bezier(0.455, 0.03, 0.515, 0.955)',
  easeInCubic: 'cubic-bezier(0.55, 0.055, 0.675, 0.19)',
  easeOutCubic: 'cubic-bezier(0.215, 0.61, 0.355, 1)',
  easeInOutCubic: 'cubic-bezier(0.645, 0.045, 0.355, 1)',
  easeInQuart: 'cubic-bezier(0.895, 0.03, 0.685, 0.22)',
  easeOutQuart: 'cubic-bezier(0.165, 0.84, 0.44, 1)',
  easeInOutQuart: 'cubic-bezier(0.77, 0, 0.175, 1)',
  easeInQuint: 'cubic-bezier(0.755, 0.05, 0.855, 0.06)',
  easeOutQuint: 'cubic-bezier(0.23, 1, 0.32, 1)',
  easeInOutQuint: 'cubic-bezier(0.86, 0, 0.07, 1)',
  easeInExpo: 'cubic-bezier(0.95, 0.05, 0.795, 0.035)',
  easeOutExpo: 'cubic-bezier(0.19, 1, 0.22, 1)',
  easeInOutExpo: 'cubic-bezier(1, 0, 0, 1)',
  easeInCirc: 'cubic-bezier(0.6, 0.04, 0.98, 0.335)',
  easeOutCirc: 'cubic-bezier(0.075, 0.82, 0.165, 1)',
  easeInOutCirc: 'cubic-bezier(0.785, 0.135, 0.15, 0.86)',
  easeInBack: 'cubic-bezier(0.6, -0.28, 0.735, 0.045)',
  easeOutBack: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)',
  easeInOutBack: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)'
};
