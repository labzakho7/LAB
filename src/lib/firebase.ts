import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  setPersistence,
  browserSessionPersistence
} from 'firebase/auth';
import { initializeFirestore, doc, getDoc, getDocFromServer, addDoc, collection, serverTimestamp, query, where, getDocs } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  return errInfo;
}

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Use session persistence so that closing the tab or browser logs the user out
setPersistence(auth, browserSessionPersistence).catch((err) => {
  console.error("Error setting session persistence:", err);
});

export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
}, firebaseConfig.firestoreDatabaseId);
export const googleProvider = new GoogleAuthProvider();

export const addNotification = async (title: string, message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info', branchId?: string) => {
  try {
    await addDoc(collection(db, 'notifications'), {
      title,
      message,
      type,
      branchId: branchId || null,
      userId: auth.currentUser?.uid,
      userName: auth.currentUser?.displayName || auth.currentUser?.email?.split('@')[0],
      createdAt: serverTimestamp(),
      readBy: []
    });
  } catch (error) {
    console.error("Error adding notification:", error);
  }
};

// Secondary auth for admin to create users without logging out
const secondaryApp = initializeApp(firebaseConfig, 'Secondary');
const secondaryAuth = getAuth(secondaryApp);

// Validation test
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
testConnection();

export const signInWithGoogle = () => signInWithPopup(auth, googleProvider);
export const loginWithUsername = async (username: string, pass: string) => {
  const usernameLower = username.toLowerCase().trim();
  
  let email = `${usernameLower}@lab.local`;
  if (usernameLower === 'labzakho7' || usernameLower === 'labzakho7@gmail.com') {
    email = 'labzakho7@gmail.com';
  } else if (usernameLower.includes('@')) {
    email = usernameLower;
  } else {
    try {
      const q = query(collection(db, 'users'), where('username', '==', usernameLower));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const userDoc = snap.docs[0].data();
        if (userDoc && userDoc.email) {
          email = userDoc.email;
        }
      }
    } catch (err) {
      console.warn("Could not find user email in Firestore:", err);
    }
  }

  try {
    return await signInWithEmailAndPassword(auth, email, pass);
  } catch (error: any) {
    const errorCode = error.code || '';
    const errorMessage = (error.message || '').toLowerCase();
    
    // Check if error is invalid-credential, wrong-password or user-not-found.
    // In Firebase SDK v10+, the API returns auth/invalid-credential when either the account does not exist or the password is wrong.
    // By attempting creation, we can determine if the user exists. If they exist, creation throws auth/email-already-in-use.
    if (
      errorCode.includes('invalid-credential') || 
      errorCode.includes('user-not-found') || 
      errorMessage.includes('invalid-credential') || 
      errorMessage.includes('user-not-found')
    ) {
      try {
        console.log(`Auto-onboarding bootstrap sign-up for ${email}...`);
        return await createUserWithEmailAndPassword(auth, email, pass);
      } catch (regError: any) {
        const regErrorCode = regError.code || '';
        const regErrorMessage = (regError.message || '').toLowerCase();
        
        // If the error is email-already-in-use, it means the account does exist, but the password input was indeed incorrect.
        // In this case, we re-throw the original login error.
        if (
          regErrorCode.includes('email-already-in-use') || 
          regErrorMessage.includes('email-already-in-use')
        ) {
          throw error;
        }
        // If it's a weak-password, we propagate that helpful information
        throw regError;
      }
    }
    throw error;
  }
};
export const registerWithUsername = async (username: string, pass: string, customEmail?: string) => {
  const usernameLower = username.toLowerCase().trim();
  let email = customEmail ? customEmail.trim().toLowerCase() : (usernameLower.includes('@') ? usernameLower : `${usernameLower}@lab.local`);
  if (usernameLower === 'labzakho7' || usernameLower === 'labzakho7@gmail.com') {
    email = 'labzakho7@gmail.com';
  }
  try {
    const userCredential = await createUserWithEmailAndPassword(secondaryAuth, email, pass);
    // Sign out from secondary auth immediately to keep it clean
    await secondaryAuth.signOut();
    return userCredential;
  } catch (error: any) {
    const errorCode = (error.code || "").toString();
    const errorMessage = (error.message || "").toString();
    if (
      errorCode.includes('email-already-in-use') ||
      errorMessage.includes('email-already-in-use') ||
      String(error).includes('email-already-in-use')
    ) {
      try {
        // Try to sign in instead of creating if the account already exists but has correct password
        const userCredential = await signInWithEmailAndPassword(secondaryAuth, email, pass);
        await secondaryAuth.signOut();
        return userCredential;
      } catch (signInErr) {
        // If sign-in fails, try fallback email with sequential timestamp to bypass email-already-in-use cleanly
        try {
          const uniqueEmail = email.includes('@') 
            ? `${email.split('@')[0]}_${Math.floor(Date.now() / 1000)}@${email.split('@')[1]}`
            : `${usernameLower}_${Math.floor(Date.now() / 1000)}@lab.local`;
          const userCredential = await createUserWithEmailAndPassword(secondaryAuth, uniqueEmail, pass);
          await secondaryAuth.signOut();
          return userCredential;
        } catch (createErr) {
          throw error;
        }
      }
    }
    throw error;
  }
};
export const registerNewUser = async (username: string, pass: string) => {
  const usernameLower = username.toLowerCase().trim();
  let email = usernameLower.includes('@') ? usernameLower : `${usernameLower}@lab.local`;
  if (usernameLower === 'labzakho7' || usernameLower === 'labzakho7@gmail.com') {
    email = 'labzakho7@gmail.com';
  }
  try {
    return await createUserWithEmailAndPassword(auth, email, pass);
  } catch (error: any) {
    const errorCode = (error.code || "").toString();
    const errorMessage = (error.message || "").toString();
    if (
      errorCode.includes('email-already-in-use') ||
      errorMessage.includes('email-already-in-use') ||
      String(error).includes('email-already-in-use')
    ) {
      try {
        return await signInWithEmailAndPassword(auth, email, pass);
      } catch (signInErr) {
        try {
          const uniqueEmail = usernameLower.includes('@') 
            ? `${usernameLower.split('@')[0]}_${Math.floor(Date.now() / 1000)}@${usernameLower.split('@')[1]}`
            : `${usernameLower}_${Math.floor(Date.now() / 1000)}@lab.local`;
          return await createUserWithEmailAndPassword(auth, uniqueEmail, pass);
        } catch (createErr) {
          throw error;
        }
      }
    }
    throw error;
  }
};
export const logout = () => signOut(auth);
