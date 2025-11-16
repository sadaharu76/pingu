/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/9.22.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.22.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyCTOMpKAUuSrziLULxJZvo8tcwPQ36XgnM",
  authDomain: "pingu-89b01.firebaseapp.com",
  projectId: "pingu-89b01",
  storageBucket: "pingu-89b01.firebasestorage.app",
  messagingSenderId: "568934055158",
  appId: "1:568934055158:web:0c173b930356c09c57c0d7"
});

// Listen for background messages
const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log("Received background message", payload);

  const notificationTitle = payload.notification?.title || "Pingu";
  const notificationOptions = {
    body: payload.notification?.body,
    icon: "/icon.png",
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
