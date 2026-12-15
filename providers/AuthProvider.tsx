"use client";

import { createContext, useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendEmailVerification,
  updatePassword,
  verifyBeforeUpdateEmail,
  deleteUser,
  reauthenticateWithCredential,
  EmailAuthProvider,
  GoogleAuthProvider,
  GithubAuthProvider,
  signInWithPopup,
} from "firebase/auth";
import { auth } from "@/lib/config/firebaseConfig";
import { deleteUserData, initUserDoc } from "@/lib/server/actions/user";
import { reportError } from "@/lib/monitoring";
import { setSessionHint } from "@/lib/sessionHint";
import * as Sentry from "@sentry/nextjs";

export type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  loginWithGithub: () => Promise<void>;
  logout: () => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  checkEmailVerified: () => Promise<boolean>;
  changePassword: (newPassword: string, currentPassword?: string) => Promise<void>;
  changeEmail: (newEmail: string, currentPassword?: string) => Promise<void>;
  deleteAccount: (password?: string) => Promise<void>;
  reauthenticate: (password: string) => Promise<void>;
};

/** Read it with `useAuth()` from hooks/useAuth.ts. */
export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Creates the Firestore user doc on the server (Admin SDK). Idempotent, and runs again on the next sign-in.
// Never throws: by now Firebase sign-in has succeeded, so a server failure here (the action can't even load, for
// example) must not show "couldn't sign in" to a user who is in fact signed in. It goes to Sentry instead.
async function ensureUserDoc(user: User) {
  try {
    const result = await initUserDoc(await user.getIdToken());
    if (!result.ok) reportError(new Error(result.error), "initUserDoc failed");
  } catch (error) {
    reportError(error, "initUserDoc threw");
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
      setSessionHint(!!firebaseUser);
      // Only the uid (no email/name) so errors can be grouped per user.
      Sentry.setUser(firebaseUser ? { id: firebaseUser.uid } : null);
    });
    return () => unsub();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await signInWithEmailAndPassword(auth, email, password);
    if (res.user) await ensureUserDoc(res.user);
  };

  const signup = async (email: string, password: string) => {
    const res = await createUserWithEmailAndPassword(auth, email, password);
    if (res.user) await ensureUserDoc(res.user);
  };

  const loginWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    const res = await signInWithPopup(auth, provider);
    if (res.user) await ensureUserDoc(res.user);
  };

  const loginWithGithub = async () => {
    const provider = new GithubAuthProvider();
    const res = await signInWithPopup(auth, provider);
    if (res.user) await ensureUserDoc(res.user);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const reauthenticate = async (password: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.email) {
      throw new Error("Not authenticated");
    }
    const credential = EmailAuthProvider.credential(currentUser.email, password);
    await reauthenticateWithCredential(currentUser, credential);
  };

  const sendVerificationEmail = async () => {
    if (!auth.currentUser) throw new Error("Not authenticated");
    await sendEmailVerification(auth.currentUser);
  };

  const checkEmailVerified = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const updatedUser = auth.currentUser;
    setUser(updatedUser);
    return updatedUser.emailVerified;
  };

  const changePassword = async (newPassword: string, currentPassword?: string) => {
    if (!auth.currentUser) throw new Error("Not authenticated");

    if (currentPassword && currentPassword === newPassword) {
      throw Object.assign(new Error("New password must differ from the current one"), { code: "auth/same-password" });
    }

    if (currentPassword) {
      await reauthenticate(currentPassword);
    }
    await updatePassword(auth.currentUser, newPassword);
  };

  const changeEmail = async (newEmail: string, currentPassword?: string) => {
    if (!auth.currentUser) throw new Error("No user");

    if (currentPassword) {
      await reauthenticate(currentPassword);
    }

    const baseUrl = typeof window !== "undefined" ? window.location.origin : "";

    const actionCodeSettings = {
      url: `${baseUrl}/auth/action`,
      handleCodeInApp: true,
    };

    await verifyBeforeUpdateEmail(auth.currentUser, newEmail, actionCodeSettings);
  };

  const deleteAccount = async (password?: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error("Not authenticated");

    if (password) {
      await reauthenticate(password);
    }

    // Force a fresh token so the server sees the auth_time of the re-authentication above.
    const result = await deleteUserData(await currentUser.getIdToken(true));
    if (!result.ok) throw new Error(result.error);

    await deleteUser(currentUser);
  };

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      signup,
      loginWithGoogle,
      loginWithGithub,
      logout,
      sendVerificationEmail,
      checkEmailVerified,
      changePassword,
      changeEmail,
      deleteAccount,
      reauthenticate,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- actions only close over `auth`, not render state
    [user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
