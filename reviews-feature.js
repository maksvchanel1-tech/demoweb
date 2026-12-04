(() => {
  // The active review UI and Firebase Auth flow are provided by reviews.js + firebase-reviews.js.
  // Avoid injecting the retired, duplicate review feature into the current page.
  if (document.querySelector('#reviews-grid')) return;
  if (window.__reviewsFeatureLoaded) return;
  window.__reviewsFeatureLoaded = true;

  // Add Firebase web config here. Leave the placeholders to use localStorage.
  const firebaseConfig = window.REVIEWS_FIREBASE_CONFIG || {
    apiKey: 'YOUR_API_KEY',
    authDomain: 'YOUR_PROJECT.firebaseapp.com',
    projectId: 'YOUR_PROJECT_ID',
    appId: 'YOUR_APP_ID',
  };
  const configured = firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith('YOUR_')
    && firebaseConfig.projectId && !firebaseConfig.projectId.startsWith('YOUR_');
  const storageKey = 'client-reviews-v1';
  const demoReviews = [
    { id: 'demo-1', name: 'Анна Морозова', contact: 'vk.com/anna_morozova', site: 'https://example.com', rating: 5, text: 'Получился аккуратный и быстрый сайт. Все договорённости соблюдены, правки внесли оперативно.', demo: true },
    { id: 'demo-2', name: 'Илья Воронцов', contact: 'hello@example.com', site: 'https://example.org', rating: 5, text: 'Понравилось внимание к деталям и то, что сайт одинаково хорошо выглядит на телефоне и компьютере.', demo: true },
    { id: 'demo-3', name: 'Мария Белова', contact: 'vk.com/maria_belova', site: 'https://example.net', rating: 5, text: 'От идеи до готового сайта всё прошло понятно и спокойно. Результатом довольна.', demo: true },
  ];

  let firestore = null;
  let auth = null;
  let reviews = [];
  let selectedRating = 5;
  let identity = null;

  function setupFirebase() {
    if (!configured || !window.firebase) return;
    try {
      if (!window.firebase.apps?.length) window.firebase.initializeApp(firebaseConfig);
      firestore = window.firebase.firestore?.() || null;
      auth = window.firebase.auth?.() || null;
    } catch (error) {
      console.warn('Reviews: Firebase is unavailable; using localStorage.', error);
    }
  }

  const style = document.createElement('style');
  style.textContent = `
    .reviews-section{background:#0D0D11;color:#f6f4ff;padding:88px max(24px,calc((100% - 1160px)/2));scroll-margin-top:90px}
    .reviews-section *,.reviews-modal *{box-sizing:border-box}.reviews-head{display:flex;justify-content:space-between;align-items:end;gap:24px;margin-bottom:30px}
    .reviews-eyebrow{color:#9D8CFF;text-transform:uppercase;letter-spacing:.12em;font-size:12px}.reviews-head h2{font-size:clamp(30px,4vw,46px);margin:8px 0}.reviews-head p{color:#aaa7b8;margin:0}
    .reviews-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:18px}.review-card{background:#13131A;border:1px solid rgba(255,255,255,.08);border-radius:18px;overflow:hidden;min-width:0}
    .review-preview{height:190px;position:relative;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse at 50% 40%,rgba(157,140,255,.22),transparent 60%),linear-gradient(135deg,#191725,#101015)}
    .review-preview:before{content:'✦';font-size:40px;color:#9D8CFF;opacity:.75;position:absolute}.review-preview img{position:absolute;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .35s}.review-preview img.loaded{opacity:1}
    .review-preview-label{position:absolute;bottom:12px;left:14px;color:#d5d0ec;font-size:12px;background:rgba(13,13,17,.76);padding:6px 9px;border-radius:20px}
    .review-card-body{padding:19px}.review-card-top{display:flex;justify-content:space-between;align-items:start;gap:10px}.review-card h3{font-size:17px;margin:0 0 5px}.review-contact{font-size:12px;color:#aaa7b8;text-decoration:none;overflow-wrap:anywhere}.review-contact:hover{color:#c4b8ff}.review-stars{color:#9D8CFF;letter-spacing:2px;white-space:nowrap}.review-text{font-size:14px;line-height:1.65;color:#d0ced9;margin:16px 0 18px}.review-card-foot{display:flex;justify-content:space-between;align-items:center;gap:10px}.review-demo{color:#858191;font-size:11px}.review-open,.reviews-button,.reviews-badge,.reviews-widget{font:inherit;text-decoration:none;cursor:pointer}
    .review-open,.reviews-button{border:1px solid rgba(157,140,255,.5);background:rgba(157,140,255,.1);color:#d9d1ff;border-radius:10px;padding:10px 14px;transition:background .2s,transform .2s}.review-open:hover,.reviews-button:hover{background:rgba(157,140,255,.2);transform:translateY(-1px)}
    .reviews-badge{display:inline-flex;align-items:center;gap:7px;margin:0 16px;color:#ded7ff;border:1px solid rgba(157,140,255,.38);background:rgba(157,140,255,.08);border-radius:999px;padding:9px 13px;font-size:13px;white-space:nowrap;box-shadow:0 0 18px rgba(157,140,255,.12);transition:box-shadow .2s,background .2s}.reviews-badge:hover{background:rgba(157,140,255,.15);box-shadow:0 0 22px rgba(157,140,255,.28)}
    .reviews-widget{display:inline-flex;align-items:center;gap:12px;margin-top:18px;padding:10px 15px;border:1px solid rgba(255,255,255,.1);border-radius:14px;background:#13131A;color:#eeeaff;text-align:left}.reviews-widget:hover{border-color:rgba(157,140,255,.5)}.reviews-avatars{display:flex;padding-left:4px}.reviews-avatar{width:26px;height:26px;margin-left:-4px;display:grid;place-items:center;border-radius:50%;border:2px solid #13131A;background:#383050;color:#eeeaff;font-size:9px}.reviews-widget strong{color:#c7baff;font-size:13px}.reviews-widget small{display:block;color:#aaa7b8;font-size:11px;margin-top:2px}
    .reviews-modal{position:fixed;inset:0;z-index:10000;display:none;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.72);backdrop-filter:blur(8px);color:#f6f4ff}.reviews-modal.is-open{display:flex}.reviews-dialog{position:relative;width:min(100%,540px);max-height:min(90vh,780px);overflow:auto;background:#13131A;border:1px solid rgba(255,255,255,.1);border-radius:20px;padding:28px;box-shadow:0 24px 90px #0009}.reviews-close{position:absolute;right:17px;top:13px;background:none;border:0;color:#aaa7b8;font-size:27px;cursor:pointer}.reviews-dialog h2{margin:0 32px 7px 0;font-size:25px}.reviews-dialog>p,.reviews-note{color:#aaa7b8;line-height:1.55;font-size:13px}.reviews-tabs{display:flex;gap:8px;margin:20px 0}.reviews-tab{flex:1;border:1px solid rgba(255,255,255,.1);background:#0D0D11;color:#ccc7dc;padding:10px;border-radius:10px;cursor:pointer}.reviews-tab.active{border-color:#9D8CFF;color:#d8ceff}.reviews-field{display:block;margin:13px 0;color:#d7d3e2;font-size:13px}.reviews-field input,.reviews-field textarea{display:block;width:100%;margin-top:7px;padding:12px 13px;border:1px solid rgba(255,255,255,.12);border-radius:10px;background:#0D0D11;color:#fff;font:inherit;outline:none}.reviews-field input:focus,.reviews-field textarea:focus{border-color:#9D8CFF}.reviews-field textarea{min-height:110px;resize:vertical}.reviews-primary{width:100%;margin-top:8px;background:#9D8CFF;color:#100e18;border:0;border-radius:10px;padding:12px;font-weight:700;cursor:pointer}.reviews-primary:hover{filter:brightness(1.08)}.reviews-error{min-height:18px;color:#ff9caa;font-size:12px}.reviews-stars-select{display:flex;gap:6px;margin:8px 0 16px}.reviews-stars-select button{border:0;background:none;color:#5b5667;font-size:30px;cursor:pointer;padding:0 3px}.reviews-stars-select button.active{color:#9D8CFF}
    @media(max-width:680px){.reviews-section{padding:64px 20px}.reviews-head{align-items:start;flex-direction:column}.reviews-badge{margin:8px 0}.reviews-widget{max-width:100%}.reviews-dialog{padding:23px 19px}}
  `;
  document.head.append(style);

  const section = document.createElement('section');
  section.className = 'reviews-section';
  section.id = 'client-reviews';
  section.innerHTML = `<div class="reviews-head"><div><span class="reviews-eyebrow">Отзывы и результаты</span><h2>Отзывы клиентов</h2><p>Реальные впечатления и сайты, которые мы сделали вместе.</p></div><button class="reviews-button" type="button" data-open-review>Оставить отзыв</button></div><div class="reviews-grid" aria-live="polite"></div>`;
  const modal = document.createElement('div');
  modal.className = 'reviews-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'reviews-modal-title');
  modal.innerHTML = `<div class="reviews-dialog"><button class="reviews-close" type="button" aria-label="Закрыть">×</button><h2 id="reviews-modal-title">Оставить отзыв</h2><p class="reviews-note">Сначала подтвердите контакт, затем заполните отзыв.</p><div class="reviews-step-auth"><div class="reviews-tabs"><button class="reviews-tab active" type="button" data-method="email">Email</button><button class="reviews-tab" type="button" data-method="vk">Профиль ВК</button></div><label class="reviews-field" data-auth-email>Email<input type="email" autocomplete="email" placeholder="name@example.com"></label><label class="reviews-field" data-auth-vk hidden>Ссылка на профиль ВК<input type="url" placeholder="https://vk.com/username"></label><p class="reviews-note" data-auth-note></p><div class="reviews-error" role="status"></div><button class="reviews-primary" type="button" data-auth-continue>Продолжить</button></div><form class="reviews-step-form" hidden><label class="reviews-field">Имя<input name="name" required maxlength="70" autocomplete="name"></label><label class="reviews-field">Ссылка на готовый сайт<input name="site" type="url" required placeholder="https://example.com"></label><span class="reviews-field">Оценка</span><div class="reviews-stars-select" role="group" aria-label="Оценка от 1 до 5"></div><label class="reviews-field">Текст отзыва<textarea name="text" required minlength="10" maxlength="1200"></textarea></label><div class="reviews-error" data-form-error role="status"></div><button class="reviews-primary" type="submit">Отправить отзыв</button></form></div></div>`;

  function insertIntoPage() {
    const footer = document.querySelector('footer');
    const main = document.querySelector('main');
    (footer || main || document.body).insertAdjacentElement(footer ? 'beforebegin' : 'beforeend', section);
    document.body.append(modal);

    const header = document.querySelector('header');
    if (header) {
      const nav = header.querySelector('nav');
      const badge = document.createElement('a');
      badge.className = 'reviews-badge';
      badge.href = '#client-reviews';
      badge.innerHTML = `★ Отзывы <span data-review-count>0</span>`;
      const orderButton = [...header.querySelectorAll('a,button')].find((el) => /заказать сайт/i.test(el.textContent));
      if (orderButton?.parentElement) orderButton.parentElement.insertBefore(badge, orderButton);
      else if (nav?.parentElement) nav.insertAdjacentElement('afterend', badge);
      else header.append(badge);
    }

    const hero = document.querySelector('.hero, [class*="hero"]');
    if (hero) {
      const action = [...hero.querySelectorAll('a,button')].find((el) => /обсудить задачу|смотреть проекты/i.test(el.textContent));
      const widget = document.createElement('a');
      widget.className = 'reviews-widget';
      widget.href = '#client-reviews';
      widget.innerHTML = `<span class="reviews-avatars" aria-hidden="true"><i class="reviews-avatar">А</i><i class="reviews-avatar">И</i><i class="reviews-avatar">М</i></span><span><strong>5.0 ★</strong><small>Смотреть отзывы клиентов</small></span>`;
      if (action) (action.closest('.hero-actions, .hero-buttons, .buttons') || action.parentElement).append(widget);
      else hero.append(widget);
    }
  }

  function safeHttpUrl(value) {
    try { const url = new URL(value); return url.protocol === 'https:' || url.protocol === 'http:' ? url : null; }
    catch { return null; }
  }

  function contactLink(value) {
    if (!value) return null;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return `mailto:${value}`;
    const raw = value.replace(/^https?:\/\//i, '');
    if (/^(www\.)?vk\.com\/[a-zA-Z0-9_.]+$/i.test(raw)) return `https://${raw}`;
    return null;
  }

  function renderReviews() {
    const grid = section.querySelector('.reviews-grid');
    grid.replaceChildren();
    reviews.forEach((review) => {
      const card = document.createElement('article');
      card.className = 'review-card';
      const preview = document.createElement('div');
      preview.className = 'review-preview';
      const site = safeHttpUrl(review.site);
      if (site) {
        const image = document.createElement('img');
        image.alt = `Превью сайта ${review.name}`;
        image.loading = 'lazy';
        image.src = `https://s0.wp.com/mshots/v1/${encodeURIComponent(site.href)}?w=600`;
        image.addEventListener('load', () => image.classList.add('loaded'));
        image.addEventListener('error', () => image.remove());
        preview.append(image);
      }
      const label = document.createElement('span');
      label.className = 'review-preview-label';
      label.textContent = 'Превью сайта';
      preview.append(label);
      const body = document.createElement('div');
      body.className = 'review-card-body';
      const top = document.createElement('div');
      top.className = 'review-card-top';
      const nameBlock = document.createElement('div');
      const name = document.createElement('h3');
      name.textContent = review.name;
      nameBlock.append(name);
      const contact = contactLink(review.contact);
      if (contact) {
        const link = document.createElement('a');
        link.className = 'review-contact'; link.href = contact; link.textContent = review.contact;
        if (contact.startsWith('https:')) { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
        nameBlock.append(link);
      }
      const stars = document.createElement('span');
      stars.className = 'review-stars'; stars.setAttribute('aria-label', `Оценка: ${review.rating} из 5`);
      stars.textContent = '★'.repeat(Math.max(1, Math.min(5, Number(review.rating) || 5)));
      top.append(nameBlock, stars);
      const text = document.createElement('p'); text.className = 'review-text'; text.textContent = review.text;
      const foot = document.createElement('div'); foot.className = 'review-card-foot';
      const demo = document.createElement('span'); demo.className = 'review-demo'; demo.textContent = review.demo ? 'Демонстрационный пример' : '';
      const open = document.createElement('a'); open.className = 'review-open'; open.textContent = 'Открыть сайт ↗';
      if (site) { open.href = site.href; open.target = '_blank'; open.rel = 'noopener noreferrer'; }
      foot.append(demo, open);
      body.append(top, text, foot);
      card.append(preview, body);
      grid.append(card);
    });
    document.querySelectorAll('[data-review-count]').forEach((el) => { el.textContent = String(reviews.length); });
  }

  function saveReviews() {
    try { localStorage.setItem(storageKey, JSON.stringify(reviews)); } catch (error) { console.warn('Could not save reviews locally.', error); }
  }

  async function loadReviews() {
    setupFirebase();
    if (firestore) {
      try {
        const snapshot = await firestore.collection('clientReviews').get();
        reviews = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })).filter((item) => item.name && item.site && item.text);
      } catch (error) { console.warn('Could not load reviews from Firestore.', error); }
    }
    if (!reviews.length) {
      try { reviews = JSON.parse(localStorage.getItem(storageKey) || '[]'); } catch { reviews = []; }
    }
    if (!reviews.length) reviews = demoReviews.map((item) => ({ ...item }));
    renderReviews();
  }

  function openModal() { modal.classList.add('is-open'); modal.querySelector('.reviews-error').textContent = ''; modal.querySelector('[data-auth-note]').textContent = configured ? 'Для Email доступна проверка по ссылке Firebase Auth, если подключён Firebase Auth SDK.' : 'Демо-режим: адрес проверяется по формату, отправка доступна локально; для настоящего подтверждения подключите Firebase Auth.'; }
  function closeModal() { modal.classList.remove('is-open'); }
  let method = 'email';
  modal.querySelectorAll('[data-method]').forEach((button) => button.addEventListener('click', () => {
    method = button.dataset.method;
    modal.querySelectorAll('[data-method]').forEach((tab) => tab.classList.toggle('active', tab === button));
    modal.querySelector('[data-auth-email]').hidden = method !== 'email';
    modal.querySelector('[data-auth-vk]').hidden = method !== 'vk';
    modal.querySelector('.reviews-error').textContent = '';
  }));
  modal.querySelector('.reviews-close').addEventListener('click', closeModal);
  modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeModal(); });
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-open-review]')) openModal();
    if (event.target.closest('a[href="#client-reviews"]')) {
      event.preventDefault(); section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  const starsContainer = modal.querySelector('.reviews-stars-select');
  for (let i = 1; i <= 5; i += 1) {
    const star = document.createElement('button');
    star.type = 'button'; star.textContent = '★'; star.setAttribute('aria-label', `${i} звезд`);
    star.addEventListener('click', () => { selectedRating = i; updateStarSelection(); });
    starsContainer.append(star);
  }
  function updateStarSelection() { [...starsContainer.children].forEach((star, index) => star.classList.toggle('active', index < selectedRating)); }
  updateStarSelection();

  function showReviewForm(contact) {
    identity = contact;
    modal.querySelector('.reviews-step-auth').hidden = true;
    modal.querySelector('.reviews-step-form').hidden = false;
    modal.querySelector('.reviews-note').textContent = `Контакт: ${contact}. Заполните данные сайта и отзыва.`;
  }

  modal.querySelector('[data-auth-continue]').addEventListener('click', async () => {
    const error = modal.querySelector('.reviews-error');
    error.textContent = '';
    if (method === 'email') {
      const email = modal.querySelector('[data-auth-email] input').value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { error.textContent = 'Введите корректный адрес электронной почты.'; return; }
      if (auth && window.firebase?.auth?.ActionCodeSettings) {
        try {
          const settings = { url: window.location.href, handleCodeInApp: true };
          await auth.sendSignInLinkToEmail(email, settings);
          localStorage.setItem('reviews-email-for-signin', email);
          error.textContent = 'Ссылка для подтверждения отправлена на почту. Откройте её, чтобы продолжить.';
          return;
        } catch (e) { error.textContent = 'Не удалось отправить письмо. Проверьте настройки Firebase Auth.'; return; }
      }
      showReviewForm(email);
    } else {
      const value = modal.querySelector('[data-auth-vk] input').value.trim();
      const raw = value.replace(/^https?:\/\//i, '');
      if (!/^(www\.)?vk\.com\/[a-zA-Z0-9_.]+$/i.test(raw)) { error.textContent = 'Укажите ссылку вида https://vk.com/username.'; return; }
      showReviewForm(`https://${raw}`);
    }
  });

  modal.querySelector('.reviews-step-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const error = modal.querySelector('[data-form-error]');
    error.textContent = '';
    const data = new FormData(form);
    const site = safeHttpUrl(String(data.get('site') || '').trim());
    const name = String(data.get('name') || '').trim();
    const text = String(data.get('text') || '').trim();
    if (!site || site.protocol !== 'https:') { error.textContent = 'Укажите ссылку на сайт с https://.'; return; }
    if (name.length < 2 || text.length < 10) { error.textContent = 'Проверьте имя и текст отзыва (не менее 10 символов).'; return; }
    const review = { name, contact: identity, site: site.href, rating: selectedRating, text, createdAt: new Date().toISOString(), demo: false };
    if (firestore) {
      try {
        const ref = await firestore.collection('clientReviews').add(review);
        review.id = ref.id;
      } catch (e) { error.textContent = 'Не удалось сохранить в Firestore; отзыв сохранён на этом устройстве.'; }
    }
    reviews = [review, ...reviews.filter((item) => !item.demo)];
    saveReviews(); renderReviews(); form.reset(); selectedRating = 5; updateStarSelection(); closeModal();
  });

  async function finishEmailLinkSignIn() {
    if (!auth || !auth.isSignInWithEmailLink?.(window.location.href)) return;
    let email = localStorage.getItem('reviews-email-for-signin');
    if (!email) email = window.prompt('Введите адрес, на который пришла ссылка подтверждения:') || '';
    if (!email) return;
    try {
      await auth.signInWithEmailLink(email, window.location.href);
      localStorage.removeItem('reviews-email-for-signin');
      history.replaceState({}, document.title, window.location.pathname + window.location.search.split('&oobCode=')[0]);
      openModal(); showReviewForm(email);
    } catch (error) { console.warn('Email link sign-in failed.', error); }
  }

  insertIntoPage();
  loadReviews();
  finishEmailLinkSignIn();
})();
