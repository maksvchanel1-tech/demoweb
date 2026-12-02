const TG_BOT_TOKEN = '9245175461:AAGEE3pwKQHP-Ak8t0FkEJH9sBBfL2-vsPU';
const TG_CHAT_ID = '5256938293';
const PAGE_OPENED_AT = Date.now();
const COOLDOWN_KEY = 'dev-studio-last-submission';
const COOLDOWN_MS = 5 * 60 * 1000;

const glowCards = document.querySelectorAll('.glow-card');

const isMobileViewport = window.matchMedia('(max-width: 768px)').matches;
const tapCards = document.querySelectorAll('.bento-telegram, .bento-responsive');
if (!isMobileViewport) tapCards.forEach((card) => {
  let tapTimer;
  const activateForTouch = (event) => {
    if (window.innerWidth <= 768) return;
    if (event.pointerType && event.pointerType !== 'touch') return;
    card.classList.add('is-tapped');
    window.clearTimeout(tapTimer);
    tapTimer = window.setTimeout(() => card.classList.remove('is-tapped'), 1800);
  };
  card.addEventListener('pointerdown', activateForTouch, { passive: true });
  card.addEventListener('click', activateForTouch);
});

const orbitDot = document.querySelector('.launch-orbit-dot');
const launchCard = orbitDot?.closest('.bento-launch');
let playbackRateFrame;

if (orbitDot && 'IntersectionObserver' in window) {
  const orbitObserver = new IntersectionObserver(([entry]) => {
    orbitDot.getAnimations()[0]?.[entry.isIntersecting ? 'play' : 'pause']();
  }, { threshold: 0.01 });
  orbitObserver.observe(orbitDot);
}

function adjustOrbitSpeed(targetRate) {
  if (window.innerWidth <= 768) return;
  const animation = orbitDot?.getAnimations()[0];
  if (!animation) return;

  window.cancelAnimationFrame(playbackRateFrame);
  const startRate = animation.playbackRate;
  const startTime = performance.now();
  const duration = 300;

  function updateRate(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const easedProgress = progress * progress * (3 - 2 * progress);
    animation.playbackRate = startRate + (targetRate - startRate) * easedProgress;
    if (progress < 1) playbackRateFrame = window.requestAnimationFrame(updateRate);
  }

  playbackRateFrame = window.requestAnimationFrame(updateRate);
}

if (!isMobileViewport) {
  launchCard?.addEventListener('pointerenter', () => adjustOrbitSpeed(2.5));
  launchCard?.addEventListener('pointerleave', () => adjustOrbitSpeed(1));
}

glowCards.forEach((card) => {
  if (isMobileViewport) return;
  card.addEventListener('pointermove', (event) => {
    const bounds = card.getBoundingClientRect();
    card.style.setProperty('--glow-x', `${event.clientX - bounds.left}px`);
    card.style.setProperty('--glow-y', `${event.clientY - bounds.top}px`);
  });
});

const menuToggle = document.querySelector('.menu-toggle');
const navigation = document.querySelector('.nav-links');

menuToggle.addEventListener('click', () => {
  const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
  menuToggle.setAttribute('aria-expanded', String(!isOpen));
  menuToggle.setAttribute('aria-label', isOpen ? 'Открыть меню' : 'Закрыть меню');
  navigation.classList.toggle('is-open', !isOpen);
});

navigation.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    navigation.classList.remove('is-open');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Открыть меню');
  });
});

document.querySelectorAll('.project-card').forEach((card) => {
  card.addEventListener('click', (event) => {
    if (event.target.closest('a, button')) return;
    card.querySelector('.button-outline')?.click();
  });
});

document.querySelectorAll('.demo-link').forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    document.querySelector('#contact').scrollIntoView({ behavior: 'smooth' });
    document.querySelector('#project-type').focus({ preventScroll: true });
  });
});

const codeVisual = document.querySelector('.code-visual');
const codeLines = [...document.querySelectorAll('.code-line')];
let codeCycleTimer = 0;
let codeCycleStarted = false;
let codeVisible = false;
let pendingCodeCallback = null;
let pendingCodeDelay = 0;
let codeDeadline = 0;

function scheduleCode(callback, delay) {
  window.clearTimeout(codeCycleTimer);
  pendingCodeCallback = callback;
  pendingCodeDelay = delay;
  if (!codeVisible) return;

  codeDeadline = performance.now() + delay;
  codeCycleTimer = window.setTimeout(() => {
    codeCycleTimer = 0;
    pendingCodeCallback = null;
    pendingCodeDelay = 0;
    callback();
  }, delay);
}

function setCodeVisibility(isVisible) {
  codeVisible = isVisible;
  if (!isVisible) {
    if (codeCycleTimer) {
      window.clearTimeout(codeCycleTimer);
      codeCycleTimer = 0;
      pendingCodeDelay = Math.max(0, codeDeadline - performance.now());
    }
    return;
  }

  if (pendingCodeCallback) {
    scheduleCode(pendingCodeCallback, pendingCodeDelay);
  } else if (!codeCycleStarted) {
    startCodeTypingCycle();
  }
}

function renderStaticCode() {
  if (!codeVisual) return;
  codeLines.forEach((line, index) => {
    line.dataset.line = String(index + 1).padStart(2, '0');
    line.textContent = line.dataset.code;
    line.classList.remove('is-active', 'is-done');
  });
  codeVisual.querySelector('.code-cursor')?.style.setProperty('opacity', '0');
  codeVisual.classList.remove('is-clearing');
  codeCycleStarted = true;
}

function startCodeTypingCycle() {
  if (window.innerWidth <= 768) {
    renderStaticCode();
    return;
  }
  if (!codeVisual || codeCycleStarted) return;
  codeCycleStarted = true;
  const cursor = codeVisual.querySelector('.code-cursor');
  const cursorMaxLeft = Math.max(0, codeVisual.clientWidth - 48);
  codeLines.forEach((line, index) => {
    line.dataset.line = String(index + 1).padStart(2, '0');
    line.replaceChildren();
    line.classList.remove('is-active', 'is-done');
  });
  cursor.style.opacity = '1';

  const typeCycle = () => {
    let lineIndex = 0;
    let charIndex = 0;
    codeVisual.classList.remove('is-clearing');

    const typeNext = () => {
      const line = codeLines[lineIndex];
      const source = line.dataset.code;
      if (charIndex === 0) line.classList.add('is-active');
      if (charIndex < source.length) {
        const character = source[charIndex];
        const openTag = source.lastIndexOf('<', charIndex);
        const closeTag = source.lastIndexOf('>', charIndex);
        let tokenClass = 'syntax-text';
        if (openTag > closeTag) {
          const tagName = source.slice(openTag + 1).match(/^\/?[\w-]+/)?.[0] || '';
          const tagNameEnd = openTag + 1 + tagName.length;
          const quoteCount = (source.slice(openTag, charIndex).match(/"/g) || []).length;
          tokenClass = charIndex < tagNameEnd ? 'syntax-tag' : quoteCount % 2 || character === '"' ? 'syntax-string' : 'syntax-attr';
        }
        const span = document.createElement('span');
        span.className = tokenClass;
        span.textContent = character;
        line.append(span);
        charIndex += 1;
        cursor.style.left = `${37 + Math.min(charIndex * 4.8, cursorMaxLeft)}px`;
        cursor.style.top = `${12 + lineIndex * 20}px`;
        scheduleCode(typeNext, 48);
        return;
      }

      line.classList.remove('is-active');
      line.classList.add('is-done');
      lineIndex += 1;
      charIndex = 0;
      if (lineIndex < codeLines.length) {
        scheduleCode(typeNext, 120);
        return;
      }

      scheduleCode(() => {
        codeVisual.classList.add('is-clearing');
        scheduleCode(() => {
          codeLines.forEach((item) => {
            item.replaceChildren();
            item.classList.remove('is-active', 'is-done');
          });
          codeVisual.classList.remove('is-clearing');
          cursor.style.left = '37px';
          cursor.style.top = '12px';
          scheduleCode(typeCycle, 250);
        }, 500);
      }, 2500);
    };

    typeNext();
  };

  typeCycle();
}

if (codeVisual && isMobileViewport) {
  renderStaticCode();
}

if (codeVisual && !isMobileViewport) {
  if ('IntersectionObserver' in window) {
    const codeObserver = new IntersectionObserver((entries) => {
      setCodeVisibility(entries.some((entry) => entry.isIntersecting));
    }, { threshold: 0.35 });
    codeObserver.observe(codeVisual);
  } else {
    setCodeVisibility(true);
  }
}

const form = document.querySelector('#contact-form');
const successMessage = document.querySelector('#form-success');
const submitButton = form.querySelector('.submit-button');
let isSubmitting = false;

function showFormMessage(message, isError = false) {
  successMessage.textContent = message;
  successMessage.classList.toggle('form-error', isError);
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (isSubmitting || !form.reportValidity()) return;

  if (form.elements.website.value.trim()) return;

  if (Date.now() - PAGE_OPENED_AT < 3000) {
    showFormMessage('Подождите несколько секунд перед отправкой.', true);
    return;
  }

  const lastSubmission = Number(localStorage.getItem(COOLDOWN_KEY) || 0);
  const remaining = COOLDOWN_MS - (Date.now() - lastSubmission);
  if (remaining > 0) {
    const minutes = Math.ceil(remaining / 60000);
    showFormMessage(`Заявка уже отправлена. Попробуйте снова примерно через ${minutes} мин.`, true);
    return;
  }

  if (TG_BOT_TOKEN === 'PASTE_BOT_TOKEN_HERE' || TG_CHAT_ID === 'PASTE_CHAT_ID_HERE') {
    showFormMessage('Отправка пока не настроена: укажите токен бота и chat ID в script.js.', true);
    return;
  }

  const name = form.elements.name.value.trim();
  const contact = form.elements.telegram.value.trim();
  const service = form.elements['project-type'].value;
  const comment = form.elements.comment.value.trim() || 'Не указан';
  const message = [
    'Новая заявка с сайта DEV // STUDIO',
    `Имя: ${name}`,
    `Контакт: ${contact}`,
    `Услуга: ${service}`,
    `Комментарий: ${comment}`,
  ].join('\n');

  isSubmitting = true;
  submitButton.disabled = true;
  submitButton.textContent = 'Отправка...';
  showFormMessage('');

  try {
    const response = await fetch(`https://api.telegram.org/bot${TG_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: TG_CHAT_ID, text: message }),
    });
    const result = await response.json();

    if (!response.ok || !result.ok) {
      throw new Error(result.description || 'Не удалось отправить заявку.');
    }

    try {
      localStorage.setItem(COOLDOWN_KEY, String(Date.now()));
    } catch {
      // Отправка успешна, даже если браузер запретил доступ к localStorage.
    }

    form.reset();
    showFormMessage('Спасибо! Заявка отправлена. Скоро с вами свяжусь.');
  } catch (error) {
    showFormMessage('Не удалось отправить заявку. Попробуйте позже.', true);
  } finally {
    isSubmitting = false;
    submitButton.disabled = false;
    submitButton.innerHTML = 'Обсудить проект <span aria-hidden="true">↗</span>';
  }
});
