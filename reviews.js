(() => {
  const STORAGE_KEY = 'dev-studio-reviews-v1';
  const demoReviews = [
    { id: 'demo-keycraft', name: 'Алексей', profile: 'https://vk.com/', profileLabel: 'Профиль ВК', site: 'https://maksvchanel1-tech.github.io/keycraft/', rating: 5, text: 'Получился яркий и удобный магазин. Особенно понравилось, как сайт выглядит на телефоне.', demo: true },
    { id: 'demo-roastlab', name: 'Мария', profile: 'mailto:hello@example.com', profileLabel: 'Почта', site: 'https://maksvchanel1-tech.github.io/coffeweb/', rating: 5, text: 'Стильная подача проекта и внимание к деталям. Страница быстро загружается и отлично смотрится.', demo: true },
    { id: 'demo-vanta', name: 'Илья', profile: 'https://vk.com/', profileLabel: 'Профиль ВК', site: 'https://maksvchanel1-tech.github.io/VantaClub/', rating: 5, text: 'Сайт точно передаёт настроение команды, а адаптивная версия работает как надо.', demo: true },
  ];
  const grid = document.querySelector('#reviews-grid');
  const dialog = document.querySelector('#review-dialog');
  const countTargets = document.querySelectorAll('.review-count');
  const averageTarget = document.querySelector('.reviews-summary strong');
  const dialogMessage = dialog.querySelector('.review-identity-step .review-form-message');
  const entryMessage = dialog.querySelector('.review-entry-step .review-form-message');
  const identityStep = dialog.querySelector('.review-identity-step');
  const entryStep = dialog.querySelector('.review-entry-step');
  let reviews = readLocalReviews();
  let rating = 5;
  let identity = null;

  function readLocalReviews() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(demoReviews));
    } catch {}
    return [...demoReviews];
  }

  function saveLocalReviews() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(reviews)); } catch {}
  }

  function safeExternalUrl(value) {
    try {
      const url = new URL(value);
      return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : null;
    } catch { return null; }
  }

  function renderReviews() {
    grid.replaceChildren();
    reviews.forEach((review) => {
      const card = document.createElement('article');
      card.className = 'review-card';
      const preview = document.createElement('div');
      preview.className = 'review-preview';
      const placeholder = document.createElement('div');
      placeholder.className = 'review-preview-placeholder';
      placeholder.innerHTML = '<span class="preview-orbit"></span><span>САЙТ КЛИЕНТА</span><small>Загружаем превью…</small>';
      preview.append(placeholder);
      const siteUrl = safeExternalUrl(review.site);
      if (siteUrl && siteUrl.startsWith('https://')) {
        const image = document.createElement('img');
        image.alt = `Превью сайта ${review.name}`;
        image.loading = 'lazy';
        image.src = `https://s0.wp.com/mshots/v1/${encodeURIComponent(siteUrl)}?w=600`;
        image.addEventListener('load', () => preview.classList.add('is-loaded'), { once: true });
        image.addEventListener('error', () => {
          placeholder.querySelector('small').textContent = 'Превью временно недоступно';
          image.remove();
        }, { once: true });
        preview.append(image);
      } else {
        placeholder.querySelector('small').textContent = 'Ссылка на сайт недоступна';
      }

      const info = document.createElement('div');
      info.className = 'review-card-info';
      const authorLine = document.createElement('div');
      authorLine.className = 'review-author-line';
      const author = document.createElement('div');
      author.innerHTML = `<strong></strong><a target="_blank" rel="noopener noreferrer"></a>`;
      author.querySelector('strong').textContent = review.name;
      const profile = author.querySelector('a');
      const profileUrl = safeExternalUrl(review.profile);
      if (profileUrl) {
        profile.href = profileUrl;
        profile.textContent = review.profileLabel || 'Профиль';
      } else {
        profile.remove();
      }
      const stars = document.createElement('span');
      stars.className = 'review-stars';
      stars.textContent = `${'★'.repeat(Math.max(1, Math.min(5, Number(review.rating) || 5)))}${'☆'.repeat(5 - Math.max(1, Math.min(5, Number(review.rating) || 5)))}`;
      authorLine.append(author, stars);
      const quote = document.createElement('p');
      quote.className = 'review-quote';
      quote.textContent = review.text;
      const footer = document.createElement('div');
      footer.className = 'review-card-footer';
      if (review.demo) {
        const label = document.createElement('span');
        label.className = 'review-demo-label';
        label.textContent = 'ПРИМЕР ОТЗЫВА';
        footer.append(label);
      }
      const siteLink = document.createElement('a');
      siteLink.className = 'review-site-link';
      const safeSiteUrl = safeExternalUrl(review.site);
      if (safeSiteUrl && safeSiteUrl.startsWith('https://')) {
        siteLink.href = safeSiteUrl;
        siteLink.target = '_blank';
        siteLink.rel = 'noopener noreferrer';
        siteLink.textContent = 'Открыть сайт ↗';
        footer.append(siteLink);
      }
      info.append(authorLine, quote, footer);
      card.append(preview, info);
      grid.append(card);
    });
    countTargets.forEach((target) => { target.textContent = String(reviews.length); });
    const average = reviews.length ? reviews.reduce((sum, review) => sum + (Number(review.rating) || 0), 0) / reviews.length : 0;
    averageTarget.innerHTML = `${average.toFixed(1)} <span>★</span>`;
  }


  document.querySelectorAll('.reviews-header-link,.reviews-hero-link').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      document.querySelector('#reviews').scrollIntoView({ behavior: 'smooth' });
    });
  });
  document.querySelector('.review-open-button').addEventListener('click', () => {
    identityStep.hidden = false;
    entryStep.hidden = true;
    identity = null;
    dialogMessage.textContent = '';
    entryMessage.textContent = '';
    dialog.querySelector('.review-verify-email').hidden = true;
    dialog.showModal();
    const user = window.reviewCloud?.auth?.getCurrentUser();
    if (user?.emailVerified) showReviewForm(user);
    else if (user) dialogMessage.textContent = `Подтвердите email ${user.email}, затем нажмите кнопку проверки.`;
  });
  dialog.querySelector('.review-dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });

  function showReviewForm(user) {
    if (!user?.uid || !user.email || !user.emailVerified) {
      dialogMessage.textContent = 'Нужен авторизованный аккаунт с подтверждённым email.';
      return;
    }
    identity = user;
    const verified = dialog.querySelector('.verified-identity');
    verified.replaceChildren();
    if (user.photoURL) {
      const avatar = document.createElement('img');
      avatar.src = user.photoURL;
      avatar.alt = '';
      avatar.referrerPolicy = 'no-referrer';
      verified.append(avatar);
    }
    const label = document.createElement('span');
    label.textContent = `Подтверждено: ${user.email}`;
    verified.append(label);
    const nameInput = dialog.querySelector('#review-name');
    if (user.displayName && !nameInput.value) nameInput.value = user.displayName.slice(0, 60);
    dialogMessage.textContent = '';
    identityStep.hidden = true;
    entryStep.hidden = false;
    nameInput.focus();
  }

  function authApi() {
    return window.reviewCloud?.auth || null;
  }

  async function runAuth(action) {
    dialogMessage.textContent = '';
    const auth = authApi();
    if (!auth) {
      dialogMessage.textContent = 'Firebase Auth недоступен. Проверьте подключение и настройки Firebase.';
      return;
    }
    try { await action(auth); }
    catch (error) {
      console.error('Firebase Authentication error:', error);
      dialogMessage.textContent = error.code === 'auth/operation-not-allowed'
        ? 'Включите этот способ входа в Firebase Console → Authentication → Sign-in method.'
        : error.code === 'auth/weak-password'
          ? 'Пароль должен содержать не менее 6 символов.'
          : error.code === 'auth/popup-closed-by-user'
            ? 'Окно входа закрыто до завершения авторизации.'
            : error.message || 'Не удалось выполнить вход. Проверьте настройки Firebase Authentication.';
    }
  }

  dialog.querySelector('.review-google-signin').addEventListener('click', () => runAuth(async (auth) => {
    const user = await auth.signInWithGoogle();
    if (!user.emailVerified) {
      dialogMessage.textContent = 'Этот Google-аккаунт не сообщает Firebase, что email подтверждён.';
      return;
    }
    showReviewForm(user);
  }));

  dialog.querySelector('.review-email-register').addEventListener('click', () => runAuth(async (auth) => {
    const email = dialog.querySelector('#review-email');
    const password = dialog.querySelector('#review-password');
    if (!email.reportValidity() || !password.reportValidity()) return;
    const user = await auth.registerWithEmail(email.value.trim(), password.value);
    dialog.querySelector('.review-verify-email').hidden = false;
    dialogMessage.textContent = `Письмо подтверждения отправлено на ${user.email}. Перейдите по ссылке в письме, затем нажмите «Я подтвердил почту, проверить».`;
  }));

  dialog.querySelector('.review-email-login').addEventListener('click', () => runAuth(async (auth) => {
    const email = dialog.querySelector('#review-email');
    const password = dialog.querySelector('#review-password');
    if (!email.reportValidity() || !password.reportValidity()) return;
    const user = await auth.signInWithEmail(email.value.trim(), password.value);
    if (user.emailVerified) showReviewForm(user);
    else {
      dialog.querySelector('.review-verify-email').hidden = false;
      dialogMessage.textContent = `Email ${user.email} ещё не подтверждён. Проверьте почту и нажмите кнопку проверки.`;
    }
  }));

  dialog.querySelector('.review-verify-email').addEventListener('click', () => runAuth(async (auth) => {
    const user = await auth.reloadCurrentUser();
    if (user?.emailVerified) showReviewForm(user);
    else dialogMessage.textContent = 'Firebase пока не видит подтверждение. Откройте письмо по ссылке и попробуйте ещё раз.';
  }));
  function updateRatingPicker() {
    dialog.querySelectorAll('[data-rating]').forEach((star) => {
      const selected = Number(star.dataset.rating) <= rating;
      star.classList.toggle('is-active', selected);
      star.setAttribute('aria-checked', String(Number(star.dataset.rating) === rating));
    });
  }
  dialog.querySelectorAll('[data-rating]').forEach((button) => button.addEventListener('click', () => {
    rating = Number(button.dataset.rating);
    updateRatingPicker();
  }));
  updateRatingPicker();
  dialog.querySelector('.review-entry-step').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!identity || !entryStep.reportValidity()) return;
    const data = new FormData(entryStep);
    const site = data.get('site').trim();
    if (!/^https:\/\//i.test(site)) {
      dialog.querySelector('#review-site').setCustomValidity('Ссылка должна начинаться с https://');
      dialog.querySelector('#review-site').reportValidity();
      return;
    }
    if (!identity?.uid || !identity.emailVerified || !identity.email) {
      entryMessage.textContent = 'Сессия не подтверждена. Войдите и подтвердите email заново.';
      entryStep.hidden = true;
      identityStep.hidden = false;
      return;
    }
    const review = {
      name: data.get('name').trim(),
      profile: identity.photoURL || `mailto:${identity.email}`,
      profileLabel: identity.displayName ? 'Google' : 'Почта',
      site,
      rating,
      text: data.get('text').trim(),
      uid: identity.uid,
      email: identity.email,
      demo: false,
    };
    const submit = dialog.querySelector('.review-submit');
    submit.disabled = true;
    entryMessage.textContent = 'Сохраняем отзыв…';
    try {
      if (window.reviewCloud) {
        const saved = await window.reviewCloud.add(review);
        reviews.unshift(saved);
        saveLocalReviews();
      } else {
        review.id = `local-${Date.now()}`;
        reviews.unshift(review);
        saveLocalReviews();
      }
      renderReviews();
      entryStep.reset();
      dialog.close();
      document.querySelector('#reviews').scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
      review.id = `local-${Date.now()}`;
      reviews.unshift(review);
      saveLocalReviews();
      renderReviews();
      entryMessage.textContent = 'Firestore недоступен — отзыв сохранён только в этом браузере.';
      window.setTimeout(() => dialog.close(), 1600);
    } finally {
      submit.disabled = false;
    }
  });
  dialog.querySelector('#review-site').addEventListener('input', (event) => event.currentTarget.setCustomValidity(''));

  renderReviews();
  let cloudLoadStarted = false;
  async function loadCloudReviews() {
    if (cloudLoadStarted || !window.reviewCloud) return;
    cloudLoadStarted = true;
    try {
      const cloudReviews = await window.reviewCloud.load();
      if (cloudReviews.length) {
        reviews = cloudReviews;
        saveLocalReviews();
        renderReviews();
      }
    } catch (error) {
      console.warn('Не удалось загрузить отзывы из Firestore; показаны локальные данные.', error);
    }
  }
  document.addEventListener('review-cloud-ready', (event) => {
    if (event.detail.configured) loadCloudReviews();
  });
  loadCloudReviews();
})();
