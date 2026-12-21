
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
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

// ضع مفتاح Firebase الخاص بمشروعك مكان النص أدناه
const firebaseConfig = {
  apiKey:
    "AIzaSyCh26IDL1cWDkzMlHtYt-M2aXWChk7Jf-w",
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

async function requireUser() {
  const user = auth.currentUser;
  if (!user) throw new Error("يرجى تسجيل الدخول أولاً");
  return user;
}

async function requireAdmin() {
  const user = await requireUser();
  const adminDoc = await getDoc(doc(db, "owners", user.uid));

  if (!adminDoc.exists()) {
    throw new Error("ليس لديك صلاحية الإدارة");
  }

  return user;
}

async function getHaircuts(uid) {
  const snapshot = await getDocs(
    collection(db, "customers", uid, "haircuts")
  );

  return snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));
}

window.rokSalon = {
  // إنشاء حساب زبون
  async register(name, email, password) {
    const result = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    await setDoc(doc(db, "customers", result.user.uid), {
      name,
      email,
      createdAt: serverTimestamp()
    });

    return result.user;
  },

  // تسجيل الدخول
  async login(email, password) {
    const result = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    return result.user;
  },

  // تسجيل الخروج
  async logout() {
    await signOut(auth);
  },

  // مراقبة حالة تسجيل الدخول
  onUserChange(callback) {
    return onAuthStateChanged(auth, callback);
  },

  // جلب ملف الزبون
  async getProfile() {
    const user = await requireUser();
    const result = await getDoc(doc(db, "customers", user.uid));

    if (!result.exists()) return null;

    return {
      uid: user.uid,
      ...result.data()
    };
  },

  // سجل حلاقات الزبون
  async getMyHaircuts() {
    const user = await requireUser();
    return getHaircuts(user.uid);
  },

  // حجز موعد
  async createBooking(details) {
    const user = await requireUser();

    return await addDoc(collection(db, "bookings"), {
      userId: user.uid,
      details,
      status: "pending",
      createdAt: serverTimestamp()
    });
  },

  // حجوزات الزبون
  async getMyBookings() {
    const user = await requireUser();
    const snapshot = await getDocs(collection(db, "bookings"));

    return snapshot.docs
      .map(item => ({ id: item.id, ...item.data() }))
      .filter(item => item.userId === user.uid);
  },

  // التحقق من صلاحية الإدارة
  async isAdmin() {
    const user = auth.currentUser;
    if (!user) return false;

    const result = await getDoc(doc(db, "owners", user.uid));
    return result.exists();
  },

  // عرض جميع الزبائن - للإدارة فقط
  async adminGetCustomers() {
    await requireAdmin();

    const snapshot = await getDocs(collection(db, "customers"));

    return snapshot.docs.map(item => ({
      uid: item.id,
      ...item.data()
    }));
  },

  // إضافة حلاقة - للإدارة فقط
  // بعد 5 حلاقات مدفوعة تصبح الحلاقة التالية مجانية تلقائياً
  async adminAddHaircut(uid) {
    await requireAdmin();

    const haircuts = await getHaircuts(uid);

    let paidSinceFree = 0;

    haircuts
      .sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() || 0;
        const bTime = b.createdAt?.toMillis?.() || 0;
        return aTime - bTime;
      })
      .forEach(item => {
        if (item.type === "free") {
          paidSinceFree = 0;
        } else if (item.type === "paid") {
          paidSinceFree++;
        }
      });

    const type = paidSinceFree >= 5 ? "free" : "paid";

    const result = await addDoc(
      collection(db, "customers", uid, "haircuts"),
      {
        type,
        createdAt: serverTimestamp()
      }
    );

    return {
      id: result.id,
      type,
      message: type === "free"
        ? "تم تسجيل الحلاقة السادسة المجانية"
        : "تم تسجيل الحلاقة المدفوعة"
    };
  },

  // عرض جميع الحجوزات - للإدارة فقط
  async adminGetBookings() {
    await requireAdmin();

    const snapshot = await getDocs(collection(db, "bookings"));

    return snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));
  },

  // تحديث حالة الحجز - للإدارة فقط
  async adminUpdateBooking(bookingId, status) {
    await requireAdmin();

    const allowed = ["pending", "confirmed", "completed", "cancelled"];

    if (!allowed.includes(status)) {
      throw new Error("حالة الحجز غير صحيحة");
    }

    await updateDoc(doc(db, "bookings", bookingId), {
      status
    });

    return true;
  }
};

console.log("ROK SALON system loaded");
