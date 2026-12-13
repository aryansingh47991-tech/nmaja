import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { ArrowLeft, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

interface AuthScreenProps {
  onBack: () => void;
  onExplorePreview: () => void;
  onOpenAdmin: () => void;
}

export function AuthScreen({ onBack, onExplorePreview, onOpenAdmin }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleGoogleAuth = async () => {
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Sign-in popup was closed before completing. Please try again.');
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setError(`Domain "${host}" is not authorized in Firebase Auth settings yet. Add it under Authentication → Settings → Authorized domains.`);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    if (!email.trim() || password.length < 6) {
      setError('Enter a valid email address and a password of at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await sendEmailVerification(cred.user);
        setInfoMsg(
          'Account created! Please check your inbox and verify your email address before continuing, or use Google Sign-In for instant verification.'
        );
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        if (!cred.user.emailVerified) {
          await sendEmailVerification(cred.user);
          setInfoMsg(
            'Your email is not verified yet. We sent a verification link to your inbox—verify it and reload, or sign in with Google.'
          );
        }
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setError(
          'Email/Password sign-in is not enabled in Firebase Console yet (Authentication -> Sign-in method). Use Continue with Google below for instant verified sign-in.'
        );
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
        setError('Incorrect email or password. Please check your credentials.');
      } else if (code === 'auth/email-already-in-use') {
        setError('An account already exists with this email. Switch to Sign In.');
      } else {
        setError(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFC] flex flex-col justify-center px-5 py-10">
      <div className="max-w-md w-full mx-auto">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#5B5675] hover:text-[#141122] mb-6 cursor-pointer min-h-[44px]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Welcome
        </button>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white rounded-3xl border border-[#EAE6F5] p-7 sm:p-9 shadow-[0_20px_50px_-20px_rgba(112,71,235,0.16)]"
        >
          <div className="mb-7">
            <span className="font-display text-xl font-extrabold tracking-tight text-[#7047EB]">
              VYBEMATE
            </span>
            <h1 className="font-display text-2xl font-bold text-[#141122] mt-3">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="text-sm text-[#5B5675] mt-1">
              Sign in securely to verify your 18+ eligibility and start connecting.
            </p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleAuth}
            className="w-full h-12 rounded-2xl border border-[#EAE6F5] bg-white hover:bg-[#F7F4FF] hover:border-[#D7C9FF] text-[#141122] font-semibold text-sm flex items-center justify-center gap-3 transition-all cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#7047EB]" />
            ) : (
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            )}
            Continue with Google
          </button>

          <div className="relative my-6 flex items-center">
            <div className="flex-1 border-t border-[#EAE6F5]" />
            <span className="px-3 text-xs text-[#8A84A3]">or with email</span>
            <div className="flex-1 border-t border-[#EAE6F5]" />
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F7F4FF] rounded-xl mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#141122] shadow-sm'
                  : 'text-[#5B5675] hover:text-[#141122]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-[#141122] shadow-sm'
                  : 'text-[#5B5675] hover:text-[#141122]'
              }`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-4">
            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-[#3F3A56] mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#8A84A3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-semibold text-[#3F3A56] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8A84A3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB] focus:bg-white transition-colors"
                />
              </div>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 leading-relaxed">
                {error}
              </div>
            )}

            {infoMsg && (
              <div className="p-3.5 rounded-xl bg-[#F1ECFF] border border-[#D7C9FF] text-xs text-[#4E2BC4] leading-relaxed">
                {infoMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-2xl bg-[#7047EB] text-white text-sm font-semibold hover:bg-[#5E35D8] transition-colors shadow-[0_10px_24px_-8px_rgba(112,71,235,0.5)] cursor-pointer disabled:opacity-60"
            >
              {mode === 'login' ? 'Sign In with Email' : 'Create Account'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#EAE6F5] flex items-center justify-between gap-3 text-xs text-[#5B5675]">
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 hover:text-[#7047EB] font-medium cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#7047EB]" />
              Admin Portal
            </button>
            <button
              type="button"
              onClick={onExplorePreview}
              className="font-semibold text-[#7047EB] hover:underline cursor-pointer"
            >
              Try Preview Mode
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
