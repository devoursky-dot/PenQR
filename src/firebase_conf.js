import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
    apiKey: "AIzaSyBx44NfL4xrYU7v549WEDBqzgSvZEB3OmI",
    authDomain: "penqr-f5712.firebaseapp.com",
    projectId: "penqr-f5712",
    storageBucket: "penqr-f5712.firebasestorage.app",
    messagingSenderId: "999611108499",
    appId: "1:999611108499:web:86ea65ebe65cff78399166"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();