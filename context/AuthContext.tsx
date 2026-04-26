import { 
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  AuthError,
  onAuthStateChanged, 
  signOut,
  updateProfile as updateFirebaseProfile
} from "firebase/auth";
import { doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { db, auth } from "../lib/firebase";

interface User {
  uid: string;
  name: string;
  email: string;
  username?: string;
  bio?: string;
  avatarUri?: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  register: (email: string, password: string, name: string) => Promise<{ success: boolean; error?: string }>;
  updateProfile: (updates: Partial<Omit<User, "uid" | "email">>) => Promise<void>;
  uploadAvatar: (uri: string) => Promise<string>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

function getAuthErrorMessage(error: unknown) {
  const code = (error as AuthError | undefined)?.code;

  switch (code) {
    case "auth/operation-not-allowed":
      return "Enable Email/Password sign-in in Firebase Console > Authentication > Sign-in method.";
    case "auth/invalid-credential":
    case "auth/invalid-email":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "Invalid email or password.";
    case "auth/email-already-in-use":
      return "That email is already registered.";
    case "auth/weak-password":
      return "Password should be at least 6 characters.";
    default:
      return (error as Error | undefined)?.message || "Authentication failed.";
  }
}

function getDefaultUsername(email: string | null | undefined, uid: string) {
  const base = email?.split("@")[0]?.trim().toLowerCase();
  return base || `user_${uid.slice(0, 8)}`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | undefined;

    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      unsubscribeProfile?.();

      if (firebaseUser) {
        const userRef = doc(db, `users/${firebaseUser.uid}`);
        unsubscribeProfile = onSnapshot(
          userRef,
          (snapshot) => {
            const data = snapshot.data() || {};
            console.log("[Auth] Firestore snapshot received");
            setUser({
              uid: firebaseUser.uid,
              name: (data.name as string) || firebaseUser.displayName || "User",
              email: firebaseUser.email || "",
              username: (data.username as string | undefined) || getDefaultUsername(firebaseUser.email, firebaseUser.uid),
              bio: data.bio as string | undefined,
              avatarUri: (data.avatarUri as string | undefined) || firebaseUser.photoURL || undefined,
            });
            setIsLoading(false);
          },
          (err) => {
            console.warn("[Auth] Firestore snapshot error:", err);
            // If Firestore rules block profile reads, still keep auth usable.
            setUser({
              uid: firebaseUser.uid,
              name: firebaseUser.displayName || "User",
              email: firebaseUser.email || "",
              username: getDefaultUsername(firebaseUser.email, firebaseUser.uid),
              avatarUri: firebaseUser.photoURL || undefined,
            });
            setIsLoading(false);
          }
        );
      } else {
        setUser(null);
        unsubscribeProfile = undefined;
        setIsLoading(false);
      }
    });

    return () => {
      unsubscribeProfile?.();
      unsubscribeAuth();
    };
  }, []);

  const ensureUserDoc = useCallback(async (uid: string, email: string, name: string) => {
    try {
      const userRef = doc(db, `users/${uid}`);
      const currentUser = auth.currentUser;
      
      await setDoc(
        userRef,
        {
          uid,
          email,
          name: name || "User",
          lastActive: Date.now(),
          // Sync avatar if it exists in Auth but not yet in Firestore
          ...(currentUser?.photoURL ? { avatarUri: currentUser.photoURL } : {}),
        },
        { merge: true }
      );
    } catch (error) {
      console.warn("Failed to ensure user doc:", error);
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      await ensureUserDoc(result.user.uid, result.user.email || email, result.user.displayName || "User");
      return { success: true };
    } catch (error: any) {
      console.error("Login Error:", error);
      return { success: false, error: getAuthErrorMessage(error) };
    }
  }, [ensureUserDoc]);

  const register = useCallback(async (email: string, password: string, name: string) => {
    try {
      const result = await createUserWithEmailAndPassword(auth, email, password);
      if (name.trim()) {
        await updateFirebaseProfile(result.user, { displayName: name.trim() });
      }
      await ensureUserDoc(result.user.uid, result.user.email || email, name.trim() || "User");
      return { success: true };
    } catch (error: any) {
      console.error("Register Error:", error);
      return { success: false, error: getAuthErrorMessage(error) };
    }
  }, [ensureUserDoc]);

  const uploadAvatar = useCallback(async (uri: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error("Must be logged in to upload avatar");

    try {
      console.log("[Auth] Converting image to Base64...");
      
      // Convert to Base64 using FileReader
      const base64: string = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.onload = () => {
          const reader = new FileReader();
          reader.onloadend = () => {
            resolve(reader.result as string);
          };
          reader.onerror = reject;
          reader.readAsDataURL(xhr.response);
        };
        xhr.onerror = (e) => reject(new TypeError("Network request failed"));
        xhr.responseType = "blob";
        xhr.open("GET", uri, true);
        xhr.send(null);
      });

      console.log("[Auth] Base64 conversion successful. Saving to Firestore...");
      
      // Save Base64 string directly to Firestore
      await setDoc(doc(db, `users/${currentUser.uid}`), { avatarUri: base64 }, { merge: true });
      
      // Manually update local state for immediate feedback
      setUser(prev => prev ? { ...prev, avatarUri: base64 } : null);
      
      return base64;
    } catch (error: any) {
      console.error("[Auth] uploadAvatar (Base64) error:", error);
      throw error;
    }
  }, []);

  const updateProfile = useCallback(async (updates: Partial<Omit<User, "uid" | "email">>) => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    const nextName = updates.name?.trim();
    if (typeof nextName === "string" && nextName) {
      await updateFirebaseProfile(currentUser, { displayName: nextName });
    }

    await setDoc(
      doc(db, `users/${currentUser.uid}`),
      {
        ...(typeof updates.name === "string" ? { name: updates.name } : {}),
        ...(typeof updates.username === "string" ? { username: updates.username } : {}),
        ...(typeof updates.bio === "string" ? { bio: updates.bio } : {}),
        ...(typeof updates.avatarUri === "string" ? { avatarUri: updates.avatarUri } : {}),
        lastActive: Date.now(),
      },
      { merge: true }
    );
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
    } catch (e) {
      console.error("Logout Error:", e);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, updateProfile, uploadAvatar, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}


