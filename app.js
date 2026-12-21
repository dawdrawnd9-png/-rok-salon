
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
  serverTimestamp,
  query,
  where
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

// إعدادات Firebase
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

// التحقق من تسجيل الدخول
async function requireUser() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("يرجى تسجيل الدخول أولاً");
  }

  return user;
}

// التحقق من صلاحية الإدارة
async function requireAdmin() {
  const user = await requireUser();
  const adminDoc = await getDoc(
    doc(db, "owners", user.uid)
  );

  if (!adminDoc.exists()) {
    throw new Error("ليس لديك صلاحية الإدارة");
  }

  return user;
}

// جلب سجل الحلاقات
async function getHaircuts(uid) {
  const snapshot = await getDocs(
    collection(db, "customers", uid, "haircuts")
  );

  return snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));
}

// وظائف الموقع
window.rokSalon = {

  // إنشاء حساب جديد
  async register(name, email, password) {
    const cleanName = name.trim();
    const cleanEmail = email.trim();

    if (!cleanName || !cleanEmail || !password) {
      throw new Error("يرجى تعبئة جميع الحقول");
    }

    const result = await createUserWithEmailAndPassword(
      auth,
      cleanEmail,
      password
    );

    await setDoc(
      doc(db, "customers", result.user.uid),
      {
        name: cleanName,
        email: cleanEmail,
        createdAt: serverTimestamp()
      }
    );

    return result.user;
  },

  // تسجيل الدخول
  async login(email, password) {
    const result = await signInWithEmailAndPassword(
      auth,
      email.trim(),
      password
    );

    return result.user;
  },

  // تسجيل الخروج
  async logout() {
    await signOut(auth);
  },

  // متابعة حالة الحساب
  onUserChange(callback) {
    return onAuthStateChanged(auth, callback);
  },

  // بيانات الزبون
  async getProfile() {
    const user = await requireUser();

    const result = await getDoc(
      doc(db, "customers", user.uid)
    );

    if (!result.exists()) {
      return null;
    }

    return {
      uid: user.uid,
      ...result.data()
    };
  },

  // حلاقات الزبون
  async getMyHaircuts() {
    const user = await requireUser();
    return await getHaircuts(user.uid);
  },

  // إنشاء حجز
  async createBooking(details) {
    const user = await requireUser();

    if (!details || !details.service || !details.date || !details.time) {
      throw new Error("يرجى اختيار الخدمة والتاريخ والوقت");
    }

    const booking = {
      userId: user.uid,
      service: details.service,
      date: details.date,
      time: details.time,
      note: details.note || "",
      status: "pending",
      createdAt: serverTimestamp()
    };

    return await addDoc(
      collection(db, "bookings"),
      booking
    );
  },

  // حجوزات الزبون فقط
  async getMyBookings() {
    const user = await requireUser();

    const bookingsQuery = query(
      collection(db, "bookings"),
      where("userId", "==", user.uid)
    );

    const snapshot = await getDocs(bookingsQuery);

    return snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));
  },

  // هل الحساب إداري؟
  async isAdmin() {
    const user = auth.currentUser;

    if (!user) {
      return false;
    }

    const result = await getDoc(
      doc(db, "owners", user.uid)
    );

    return result.exists();
  },

  // عرض جميع الزبائن للإدارة
  async adminGetCustomers() {
    await requireAdmin();

    const snapshot = await getDocs(
      collection(db, "customers")
    );

    return snapshot.docs.map(item => ({
      uid: item.id,
      ...item.data()
    }));
  },

  // إضافة حلاقة للزبون
  // خمس حلاقات مدفوعة، والسادسة مجانية
  async adminAddHaircut(uid) {
    await requireAdmin();

    if (!uid) {
      throw new Error("لم يتم اختيار الزبون");
    }

    const customerDoc = await getDoc(
      doc(db, "customers", uid)
    );

    if (!customerDoc.exists()) {
      throw new Error("الزبون غير موجود");
    }

    const haircuts = await getHaircuts(uid);

    haircuts.sort((a, b) => {
      const aTime = a.createdAt?.toMillis?.() || 0;
      const bTime = b.createdAt?.toMillis?.() || 0;
      return aTime - bTime;
    });

    let paidSinceFree = 0;

    for (const haircut of haircuts) {
      if (haircut.type === "free") {
        paidSinceFree = 0;
      } else if (haircut.type === "paid") {
        paidSinceFree++;
      }
    }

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

  // عرض جميع الحجوزات للإدارة
  async adminGetBookings() {
    await requireAdmin();

    const snapshot = await getDocs(
      collection(db, "bookings")
    );

    return snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));
  },

  // تحديث حالة الحجز
  async adminUpdateBooking(bookingId, status) {
    await requireAdmin();

    const allowedStatuses = [
      "pending",
      "confirmed",
      "completed",
      "cancelled"
    ];

    if (!allowedStatuses.includes(status)) {
      throw new Error("حالة الحجز غير صحيحة");
    }

    await updateDoc(
      doc(db, "bookings", bookingId),
      { status }
    );

    return true;
  }
};

// إخبار واجهة الموقع أن Firebase أصبح جاهزاً
window.dispatchEvent(new Event("rokSalonReady"));

console.log("ROK SALON system loaded");
