import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  authFetch,
  completeGoogleRedirectSignIn,
  logOut,
} from '../lib/firebase.ts';
import type { DbUser, ToastMessage, UserProfile, UserSkill } from '../types/index.ts';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  dbUser: DbUser | null;
  profile: UserProfile | null;
  skills: UserSkill[];
  loading: boolean;
  refreshUser: () => Promise<void>;
  signOutUser: () => Promise<void>;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [dbUser, setDbUser] = useState<DbUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [skills, setSkills] = useState<UserSkill[]>([]);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const syncWithBackend = useCallback(async (fbUser: FirebaseUser) => {
    try {
      const res = await authFetch('/api/auth/sync', {
        method: 'POST',
        body: JSON.stringify({ fullName: fbUser.displayName || '' }),
      });
      if (res.ok) {
        const data = await res.json();
        setDbUser(data.user);
        setProfile(data.profile);
        setSkills(data.skills || []);
      }
    } catch (err) {
      console.error('Failed to sync backend user:', err);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (!auth.currentUser) return;
    await syncWithBackend(auth.currentUser);
  }, [syncWithBackend]);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    const initializeAuth = async () => {
      try {
        const redirectResult = await completeGoogleRedirectSignIn();
        if (redirectResult?.user) {
          await syncWithBackend(redirectResult.user);
        }
      } catch (err) {
        console.error('Failed to complete Google redirect sign-in:', err);
      }

      unsub = onAuthStateChanged(auth, async (user) => {
        setFirebaseUser(user);
        if (user) {
          await syncWithBackend(user);
        } else {
          setDbUser(null);
          setProfile(null);
          setSkills([]);
        }
        setLoading(false);
      });
    };

    void initializeAuth();
    return () => unsub?.();
  }, [syncWithBackend]);

  const signOutUser = useCallback(async () => {
    await logOut();
    setDbUser(null);
    setProfile(null);
    setSkills([]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        dbUser,
        profile,
        skills,
        loading,
        refreshUser,
        signOutUser,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
      {/* Global Toast Container */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto rounded-xl border px-4 py-3 shadow-lg backdrop-blur-md transition-all ${
              t.type === 'error'
                ? 'bg-[#1A121C]/95 border-red-500/40 text-red-100'
                : t.type === 'success'
                  ? 'bg-[#101F1C]/95 border-[#22C55E]/40 text-emerald-100'
                  : 'bg-[#121A2B]/95 border-[#8B5CF6]/40 text-[#F8FAFC]'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{t.title}</p>
                {t.message && <p className="text-xs text-[#94A3B8] mt-0.5">{t.message}</p>}
              </div>
              <button
                onClick={() => dismissToast(t.id)}
                className="text-xs text-[#94A3B8] hover:text-white shrink-0"
                aria-label="Dismiss notification"
              >
                Close
              </button>
            </div>
          </div>
        ))}
      </div>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
