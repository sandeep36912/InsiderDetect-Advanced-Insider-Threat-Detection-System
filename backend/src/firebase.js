const { initializeApp } = require("firebase/app");
const { getFirestore } = require("firebase/firestore");

const firebaseConfig = {
  apiKey: "AIzaSyCf6uE8hqA3nXuSIMB3M5FVMLhsrsV_GRo",
  authDomain: "project25-571ca.firebaseapp.com",
  projectId: "project25-571ca",
  storageBucket: "project25-571ca.firebasestorage.app",
  messagingSenderId: "1085232547426",
  appId: "1:1085232547426:web:21748a24800ea5d455733b"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

module.exports = { db };
