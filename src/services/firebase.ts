import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyB9XGHKDZd1zyOavBEDFMZMc1orFwne4XQ",
  authDomain: "smart-patient-record.firebaseapp.com",
  projectId: "smart-patient-record",
  storageBucket: "smart-patient-record.firebasestorage.app",
  messagingSenderId: "971100107407",
  appId: "1:971100107407:web:81d4301a7c7b08fd9676fa",
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
