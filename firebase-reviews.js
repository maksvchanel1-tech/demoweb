// Вставьте настройки проекта Firebase. При пустых значениях отзывы хранятся локально.
const firebaseConfig = {
  apiKey: 'AIzaSyBJSxgMvAvOU4tyfKLW9vej07ANMtH_uzg',
  authDomain: 'my-reviews-6cc63.firebaseapp.com',
  projectId: 'my-reviews-6cc63',
  storageBucket: 'my-reviews-6cc63.firebasestorage.app',
  messagingSenderId: '950908742195',
  appId: '1:950908742195:web:a26ba28f9f259ac6d85146',
  measurementId: 'G-EY2XFN559S',
};

const isConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId);

if (isConfigured) {
  try {
    const [{ initializeApp }, { getFirestore, collection, getDocs, addDoc, serverTimestamp }] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js'),
    ]);
    const db = getFirestore(initializeApp(firebaseConfig));
    const reviewsCollection = collection(db, 'reviews');

    window.reviewCloud = {
      async load() {
        const snapshot = await getDocs(reviewsCollection);
        return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      },
      async add(review) {
        const reference = await addDoc(reviewsCollection, {
          ...review,
          createdAt: serverTimestamp(),
        });
        return { ...review, id: reference.id };
      },
    };
  } catch (error) {
    console.warn('Firebase недоступен, отзывы останутся в localStorage.', error);
  }
}

document.dispatchEvent(new CustomEvent('review-cloud-ready', { detail: { configured: Boolean(window.reviewCloud) } }));
