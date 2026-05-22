import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { 
  onAuthStateChanged, 
  signInWithCredential, 
  GoogleAuthProvider, 
  signOut,
  User as FirebaseUser
} from "firebase/auth";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { auth } from "../lib/firebase";

interface User {
  uid: string;
  name: string;
  email: string;
  avatarUri?: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  loginWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Configure Google Sign-In
    // TODO: The user needs to provide their Web Client ID from Firebase Console 
    // (Authentication -> Sign-in method -> Google -> Web SDK configuration)
    GoogleSignin.configure({
      webClientId: "629938475021-xxxxxxxxxxxxxxxxxxxx.apps.googleusercontent.com", 
      offlineAccess: true,
    });

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser({
          uid: firebaseUser.uid,
          name: firebaseUser.displayName || "User",
          email: firebaseUser.email || "",
          avatarUri: firebaseUser.photoURL || undefined,
        });
      } else {
        setUser(null);
      }
      setIsLoading(false);
    });

    return unsubscribe;
  }, []);

  const loginWithGoogle = useCallback(async () => {
    try {
      await GoogleSignin.hasPlayServices();
      const { idToken } = await GoogleSignin.signIn();
      const credential = GoogleAuthProvider.credential(idToken);
      await signInWithCredential(auth, credential);
      return { success: true };
    } catch (error: any) {
      console.error("Google Login Error:", error);
      return { success: false, error: error.message };
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
      await GoogleSignin.signOut();
    } catch (e) {
      console.error("Logout Error:", e);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, loginWithGoogle, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
