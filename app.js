import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  addDoc,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCh26IDL1cWDkzMlHtYt-M2aXWChk7Jf-w", 
  authDomain: "rok-salon-ddba3.firebaseapp.com",
  projectId: "rok-salon-ddba3",
  storageBucket: "rok-salon-ddba3.firebasestorage.app",
  messagingSenderId: "191279254239",
  appId: "1:191279254239:web:4ee349aef92d7675af376a",
  measurementId: "G-K94Q7SDC1T"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

window.rokSalon = {
  async register(name, email, password) {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    await setDoc(doc(db, "customers", result.user.uid), {
      name,
      email,
      createdAt: serverTimestamp(),
      paidHaircuts: 0
    });
    return result.user;
  },

  async login(email, password) {
    const result = await signInWithEmailAndPassword(auth, email, password);
    return result.user;
  },

  async logout() {
    await signOut(auth);
  },

  onUserChange(callback) {
    return onAuthStateChanged(auth, callback);
  },

  async getProfile() {
    const user = auth.currentUser;
    if (!user) throw new Error("يجب تسجيل الدخول أولاً");
    const profile = await getDoc(doc(db, "customers", user.uid));
    return profile.exists() ? profile.data() : null;
  }
};

console.log("ROK SALON Firebase module loaded");
