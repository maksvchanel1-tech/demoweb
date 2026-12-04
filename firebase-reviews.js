// Firebase project configuration.
const firebaseConfig = {
  apiKey: "AIzaSyBJSxgMvAvOU4tyfkLW9vej07ANMtH_uzg",
  authDomain: "my-reviews-6cc63.firebaseapp.com",
  projectId: "my-reviews-6cc63",
  storageBucket: "my-reviews-6cc63.firebasestorage.app",
  messagingSenderId: "950908742195",
  appId: "1:950908742195:web:a26ba28f9f259ac6d85146",
};

try {
  const [appSdk, firestoreSdk, authSdk] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js'),
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'),
  ]);

  const existingApp = appSdk.getApps().find((item) => item.name === '[DEFAULT]');
  const app = existingApp || appSdk.initializeApp(firebaseConfig);
  if (app.options.apiKey !== firebaseConfig.apiKey || app.options.projectId !== firebaseConfig.projectId) {
    throw new Error('Уже созданное приложение Firebase использует другую конфигурацию.');
  }

  const db = firestoreSdk.getFirestore(app);
  const auth = authSdk.getAuth(app);
  const reviewsCollection = firestoreSdk.collection(db, 'reviews');
  const googleProvider = new authSdk.GoogleAuthProvider();
  const blockedAuthMessage = 'Браузер или блокировщик рекламы (AdBlock) заблокировал окно входа. Отключите блокировщик для этого сайта на минуту или откройте страницу в другом браузере.';
  const blockedAuthCodes = new Set([
    'auth/api-key-not-valid',
    'auth/network-request-failed',
    'auth/popup-blocked',
    'auth/web-storage-unsupported',
  ]);

  async function withAuthErrorHandling(action) {
    try {
      return await action();
    } catch (error) {
      if (!blockedAuthCodes.has(error?.code)) throw error;
      const friendlyError = new Error(blockedAuthMessage);
      friendlyError.code = error.code;
      throw friendlyError;
    }
  }

  window.reviewCloud = {
    auth: {
      getCurrentUser: () => auth.currentUser,
      signInWithGoogle: () => withAuthErrorHandling(async () =>
        (await authSdk.signInWithPopup(auth, googleProvider)).user
      ),
      registerWithEmail: (email, password) => withAuthErrorHandling(async () => {
        const { user } = await authSdk.createUserWithEmailAndPassword(auth, email, password);
        await authSdk.sendEmailVerification(user);
        return user;
      }),
      signInWithEmail: (email, password) => withAuthErrorHandling(async () =>
        (await authSdk.signInWithEmailAndPassword(auth, email, password)).user
      ),
      sendVerificationEmail: async (user = auth.currentUser) => {
        if (!user) throw new Error('Сначала войдите в аккаунт.');
        await authSdk.sendEmailVerification(user);
      },
      reloadCurrentUser: async () => {
        if (!auth.currentUser) return null;
        await authSdk.reload(auth.currentUser);
        return auth.currentUser;
      },
    },
    async load() {
      const snapshot = await firestoreSdk.getDocs(reviewsCollection);
      return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    },
    async add(review) {
      const user = auth.currentUser;
      if (!user || !user.email || !user.emailVerified) {
        throw new Error('Для публикации войдите в аккаунт и подтвердите email.');
      }
      const savedReview = {
        ...review,
        uid: user.uid,
        email: user.email,
        createdAt: firestoreSdk.serverTimestamp(),
      };
      const reference = await firestoreSdk.addDoc(reviewsCollection, savedReview);
      return { ...review, uid: user.uid, email: user.email, id: reference.id };
    },
  };
} catch (error) {
  console.error('Firebase не удалось инициализировать. Проверьте конфигурацию, API key и настройки Firebase.', error);
}

document.dispatchEvent(new CustomEvent('review-cloud-ready', {
  detail: { configured: Boolean(window.reviewCloud), authAvailable: Boolean(window.reviewCloud?.auth) },
}));
