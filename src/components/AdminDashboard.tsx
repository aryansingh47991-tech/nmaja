import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  CheckCircle2,
  Eye,
  Flag,
  Headphones,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { formatRelativeTime } from '../lib/safety';
import {
  ADMIN_EMAIL,
  completeFirstTimeAdminSetup,
  fetchAllMatchesForModeration,
  fetchAllRegisteredUsers,
  fetchAllReports,
  fetchAllSupportThreads,
  fetchMatchMessagesForModeration,
  fetchSupportMessages,
  getAdminSetupStatus,
  LEGACY_ADMIN_EMAIL,
  markSupportReadByAdmin,
  sendAdminSupportReply,
  sendSupportNotificationToUser,
  suspendOrRestoreUser,
  updateReportStatus,
  verifyAdminPasscode,
} from '../services/adminService';
import {
  AdminConfigStatus,
  ChatMessage,
  MutualMatch,
  PublicUserProfile,
  SafetyReport,
  SupportMessage,
  SupportThread,
} from '../types/vybemate';
import { AvatarImg } from './AvatarImg';

type AdminTab = 'overview' | 'users' | 'chats' | 'reports' | 'inbox';

interface AdminDashboardProps {
  firebaseUser: User | null;
  onExit: () => void;
}

const AUTHORIZED_ADMIN_EMAILS = new Set([
  ADMIN_EMAIL.toLowerCase(),
  LEGACY_ADMIN_EMAIL.toLowerCase(),
]);

function isAuthorizedAdminEmail(email?: string | null): boolean {
  return Boolean(email && AUTHORIZED_ADMIN_EMAILS.has(email.toLowerCase()));
}

function formatClock(ms?: number): string {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function AdminDashboard({
  firebaseUser,
  onExit,
}: AdminDashboardProps) {
  // Auth + Vault Unlock state
  const [authEmail, setAuthEmail] = useState(ADMIN_EMAIL);
  const [authPass, setAuthPass] = useState('');
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [setupStatus, setSetupStatus] = useState<AdminConfigStatus | null | undefined>(undefined);
  const [vaultUnlocked, setVaultUnlocked] = useState(false);
  const [vaultPass1, setVaultPass1] = useState('');
  const [vaultPass2, setVaultPass2] = useState('');
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);

  // Dashboard Data
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [users, setUsers] = useState<PublicUserProfile[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [suspendTarget, setSuspendTarget] = useState<PublicUserProfile | null>(null);
  const [suspendReason, setSuspendReason] = useState('');

  const [matches, setMatches] = useState<MutualMatch[]>([]);
  const [selectedModMatch, setSelectedModMatch] = useState<MutualMatch | null>(null);
  const [modMessages, setModMessages] = useState<ChatMessage[]>([]);
  const [loadingModMsgs, setLoadingModMsgs] = useState(false);

  const [reports, setReports] = useState<SafetyReport[]>([]);

  const [supportThreads, setSupportThreads] = useState<SupportThread[]>([]);
  const [selectedThread, setSelectedThread] = useState<SupportThread | null>(null);
  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>([]);
  const [supportReplyDraft, setSupportReplyDraft] = useState('');
  const [resolveAfterReply, setResolveAfterReply] = useState(false);
  const [sendingSupport, setSendingSupport] = useState(false);

  // Send Support Notification modal/panel
  const [notifTargetUid, setNotifTargetUid] = useState('');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [sendingNotif, setSendingNotif] = useState(false);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  const isEligibleSession = Boolean(
    firebaseUser && firebaseUser.emailVerified && isAuthorizedAdminEmail(firebaseUser.email)
  );

  // Check Admin Setup Status when eligible admin user is signed in & verified
  useEffect(() => {
    if (!isEligibleSession) {
      setSetupStatus(undefined);
      setVaultUnlocked(false);
      return;
    }
    let cancelled = false;
    getAdminSetupStatus()
      .then((status) => {
        if (!cancelled) setSetupStatus(status);
      })
      .catch(() => {
        if (!cancelled) setSetupStatus(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isEligibleSession, firebaseUser?.uid]);

  const loadAllAdminData = useCallback(async () => {
    if (!isEligibleSession || !vaultUnlocked) return;
    setLoadingData(true);
    try {
      const [uList, rList, sThreads] = await Promise.all([
        fetchAllRegisteredUsers(),
        fetchAllReports(),
        fetchAllSupportThreads(),
      ]);
      const mList = await fetchAllMatchesForModeration(uList);
      setUsers(uList);
      setMatches(mList);
      setReports(rList);
      setSupportThreads(sThreads);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load admin records.');
    } finally {
      setLoadingData(false);
    }
  }, [isEligibleSession, vaultUnlocked]);

  useEffect(() => {
    if (vaultUnlocked) {
      void loadAllAdminData();
    }
  }, [vaultUnlocked, loadAllAdminData]);

  // Auth Gate Handlers
  const handleAdminEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);

    if (!isAuthorizedAdminEmail(authEmail.trim())) {
      setAuthError(`Access restricted to ${ADMIN_EMAIL} or an authorized operator account.`);
      return;
    }
    if (authPass.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }

    setAuthBusy(true);
    try {
      if (authMode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, authEmail.trim(), authPass);
        await sendEmailVerification(cred.user);
        setAuthNotice(
          `Admin account created for ${authEmail.trim()}. Check your inbox to verify the email, then click "I Verified My Email".`
        );
      } else {
        const cred = await signInWithEmailAndPassword(auth, authEmail.trim(), authPass);
        if (!cred.user.emailVerified) {
          await sendEmailVerification(cred.user);
          setAuthNotice('Verification email sent. Verify your email address to unlock Admin tools.');
        }
      }
    } catch (err) {
      const code = (err as { code?: string }).code || '';
      if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Email/Password sign-in is disabled in Firebase Console. Enable Email/Password in Firebase Auth or use Authorized Google Sign-In below.'
        );
      } else if (code === 'auth/invalid-credential' || code === 'auth/user-not-found') {
        setAuthError(
          'No matching credentials found. For initial setup, switch to "First-Time Admin Account" or sign in with your authorized Google account.'
        );
      } else {
        setAuthError(err instanceof Error ? err.message : 'Admin authentication failed.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleAdminAuth = async () => {
    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!isAuthorizedAdminEmail(cred.user.email)) {
        await signOut(auth);
        setAuthError(
          `Signed in as ${cred.user.email || 'user'}, which is not an authorized VYBEMATE Super Admin account.`
        );
      }
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setAuthError(
          `Domain "${host}" is not authorized in Firebase Auth yet. Add it in Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else {
        setAuthError(err instanceof Error ? err.message : 'Google Admin sign-in failed.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVaultSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setVaultError(null);
    if (vaultPass1.length < 8) {
      setVaultError('Choose an Admin Vault Password with at least 8 characters.');
      return;
    }
    if (vaultPass1 !== vaultPass2) {
      setVaultError('Passwords do not match.');
      return;
    }
    setVaultBusy(true);
    try {
      await completeFirstTimeAdminSetup(firebaseUser, vaultPass1);
      setSetupStatus({ setupComplete: true, adminEmail: ADMIN_EMAIL });
      setVaultUnlocked(true);
      setVaultPass1('');
      setVaultPass2('');
      notify('Super Admin Vault configured securely.');
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : 'Failed to initialize admin setup.');
    } finally {
      setVaultBusy(false);
    }
  };

  const handleVaultUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setVaultError(null);
    setVaultBusy(true);
    try {
      const ok = await verifyAdminPasscode(firebaseUser, vaultPass1);
      if (!ok) {
        setVaultError('Incorrect Admin Vault Password.');
        return;
      }
      setVaultUnlocked(true);
      setVaultPass1('');
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : 'Unable to verify Admin password.');
    } finally {
      setVaultBusy(false);
    }
  };

  // Filtered Users
  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const onlineUsers = useMemo(
    () => users.filter((u) => u.isOnline && u.accountStatus !== 'suspended'),
    [users]
  );

  const openReportsCount = useMemo(
    () => reports.filter((r) => r.status === 'submitted').length,
    [reports]
  );

  const unreadSupportCount = useMemo(
    () => supportThreads.reduce((acc, t) => acc + (t.unreadByAdmin || 0), 0),
    [supportThreads]
  );

  // Inspect Match Messages (Read-Only Moderation)
  const handleSelectModMatch = async (m: MutualMatch) => {
    setSelectedModMatch(m);
    setLoadingModMsgs(true);
    try {
      const msgs = await fetchMatchMessagesForModeration(m.id);
      setModMessages(msgs);
    } finally {
      setLoadingModMsgs(false);
    }
  };

  // Suspend or Restore User
  const handleConfirmSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget || !firebaseUser) return;
    const nextStatus = suspendTarget.accountStatus === 'suspended' ? 'active' : 'suspended';
    const reason =
      nextStatus === 'suspended'
        ? suspendReason.trim() || 'Policy or safety violation'
        : '';

    await suspendOrRestoreUser(firebaseUser.uid, suspendTarget.uid, nextStatus, reason);
    setUsers((prev) =>
      prev.map((u) =>
        u.uid === suspendTarget.uid
          ? { ...u, accountStatus: nextStatus, suspensionReason: reason, discoverable: nextStatus === 'active' }
          : u
      )
    );
    setSuspendTarget(null);
    setSuspendReason('');
    notify(
      nextStatus === 'suspended'
        ? `${suspendTarget.displayName} suspended.`
        : `${suspendTarget.displayName} restored.`
    );
  };

  // Support Thread Selection & Reply
  const handleSelectSupportThread = async (thread: SupportThread) => {
    setSelectedThread(thread);
    setNotifTargetUid(thread.uid);
    const msgs = await fetchSupportMessages(thread.uid);
    setSupportMessages(msgs);
    if (thread.unreadByAdmin > 0) {
      await markSupportReadByAdmin(thread.uid);
      setSupportThreads((prev) =>
        prev.map((t) => (t.uid === thread.uid ? { ...t, unreadByAdmin: 0 } : t))
      );
    }
  };

  const handleSendSupportReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !selectedThread || !supportReplyDraft.trim()) return;
    setSendingSupport(true);
    try {
      const text = supportReplyDraft.trim();
      await sendAdminSupportReply(firebaseUser.uid, selectedThread.uid, text, resolveAfterReply);
      setSupportReplyDraft('');
      const refreshed = await fetchSupportMessages(selectedThread.uid);
      setSupportMessages(refreshed);
      setSupportThreads((prev) =>
        prev.map((t) =>
          t.uid === selectedThread.uid
            ? {
                ...t,
                status: resolveAfterReply ? 'resolved' : 'open',
                lastMessageText: text,
                lastSenderRole: 'support',
                unreadByAdmin: 0,
              }
            : t
        )
      );
      setSelectedThread((prev) =>
        prev
          ? { ...prev, status: resolveAfterReply ? 'resolved' : 'open', lastMessageText: text }
          : null
      );
      notify('Official VYBEMATE Support reply sent.');
    } finally {
      setSendingSupport(false);
    }
  };

  const handleSendSupportNotif = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !notifTargetUid || !notifTitle.trim() || !notifBody.trim()) return;
    setSendingNotif(true);
    try {
      await sendSupportNotificationToUser(firebaseUser.uid, notifTargetUid, notifTitle, notifBody);
      setNotifTitle('');
      setNotifBody('');
      notify('Support notification delivered to user.');
    } finally {
      setSendingNotif(false);
    }
  };

  // ------------------------------------------------------------------
  // RENDER GATE 1: Sign-in Required (or Email Verification Pending)
  // ------------------------------------------------------------------
  if (!isEligibleSession) {
    return (
      <div className="min-h-screen bg-[#FAFAFC] flex flex-col justify-center items-center px-5 py-10">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#EAE6F5] p-7 sm:p-9 shadow-[0_24px_60px_-24px_rgba(20,17,34,0.18)] space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B5675] hover:text-[#141122] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Return to App
            </button>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F1ECFF] text-[#4E2BC4] text-[11px] font-semibold">
              <Shield className="w-3.5 h-3.5" />
              Super Admin
            </span>
          </div>

          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-extrabold text-[#141122]">
              VYBEMATE Admin Portal
            </h1>
            <p className="text-xs sm:text-sm text-[#5B5675] leading-relaxed">
              Sign in with authorized Admin ID <strong className="text-[#141122]">{ADMIN_EMAIL}</strong> or an authorized operator Google account.
            </p>
          </div>

          {firebaseUser && !firebaseUser.emailVerified && isAuthorizedAdminEmail(firebaseUser.email) && (
            <div className="p-4 rounded-2xl bg-[#F7F4FF] border border-[#E4DAFF] space-y-2.5">
              <p className="text-xs font-semibold text-[#4E2BC4]">
                Verify {firebaseUser.email} to unlock Super Admin access
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await firebaseUser.reload();
                    if (auth.currentUser?.emailVerified) {
                      window.location.reload();
                    } else {
                      setAuthNotice('Email still shows unverified. Click the link in your inbox first.');
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#7047EB] text-white text-xs font-semibold cursor-pointer"
                >
                  I Verified My Email
                </button>
                <button
                  type="button"
                  onClick={() => void signOut(auth)}
                  className="px-3.5 py-2 rounded-xl border border-[#EAE6F5] bg-white text-xs font-semibold text-[#5B5675] cursor-pointer"
                >
                  Switch Account
                </button>
              </div>
            </div>
          )}

          <div className="flex p-1 bg-[#F7F4FF] rounded-xl border border-[#EAE6F5]">
            <button
              type="button"
              onClick={() => setAuthMode('signin')}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                authMode === 'signin' ? 'bg-white text-[#141122] shadow-xs' : 'text-[#5B5675]'
              }`}
            >
              Admin Sign In
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('register')}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                authMode === 'register' ? 'bg-white text-[#141122] shadow-xs' : 'text-[#5B5675]'
              }`}
            >
              First-Time Auth Setup
            </button>
          </div>

          <form onSubmit={handleAdminEmailAuth} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#3F3A56] mb-1">Admin ID</label>
              <input
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                required
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3F3A56] mb-1">
                Account Password
              </label>
              <input
                type="password"
                value={authPass}
                onChange={(e) => setAuthPass(e.target.value)}
                required
                minLength={6}
                placeholder="Enter password"
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB]"
              />
            </div>

            {authError && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
                {authError}
              </p>
            )}
            {authNotice && (
              <p className="text-xs text-[#4E2BC4] bg-[#F7F4FF] border border-[#E4DAFF] rounded-xl p-3">
                {authNotice}
              </p>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full h-11 rounded-xl bg-[#7047EB] text-white text-sm font-semibold hover:bg-[#5E35D8] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {authBusy && <Loader2 className="w-4 h-4 animate-spin" />}
              {authMode === 'register' ? 'Create Admin Auth Account' : 'Sign In as Admin'}
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-[#EAE6F5]" />
            <span className="px-3 text-[11px] font-medium text-[#8A84A3]">or operator SSO</span>
            <div className="flex-1 border-t border-[#EAE6F5]" />
          </div>

          <button
            type="button"
            disabled={authBusy}
            onClick={() => void handleGoogleAdminAuth()}
            className="w-full h-11 rounded-xl border border-[#EAE6F5] bg-white hover:bg-[#FAFAFC] text-xs sm:text-sm font-semibold text-[#141122] flex items-center justify-center gap-2 cursor-pointer"
          >
            Continue with Authorized Google Account
          </button>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // RENDER GATE 2: First-Time Vault Setup or Vault Password Unlock
  // ------------------------------------------------------------------
  if (!vaultUnlocked) {
    return (
      <div className="min-h-screen bg-[#FAFAFC] flex flex-col justify-center items-center px-5 py-10">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#EAE6F5] p-7 sm:p-9 shadow-[0_24px_60px_-24px_rgba(20,17,34,0.18)] space-y-5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B5675] hover:text-[#141122] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Exit
            </button>
            <span className="text-xs font-mono-tabular text-[#7047EB] font-semibold">
              {firebaseUser?.email}
            </span>
          </div>

          {setupStatus === undefined ? (
            <div className="py-10 flex flex-col items-center gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-[#7047EB]" />
              <p className="text-xs text-[#5B5675]">Checking Admin Vault status...</p>
            </div>
          ) : !setupStatus?.setupComplete ? (
            <>
              <div className="w-12 h-12 rounded-2xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center">
                <KeyRound className="w-6 h-6" />
              </div>
              <div>
                <h1 className="font-display text-xl font-extrabold text-[#141122]">
                  First-Time Admin Vault Setup
                </h1>
                <p className="text-xs sm:text-sm text-[#5B5675] mt-1 leading-relaxed">
                  Set a dedicated Super Admin password for <strong>{ADMIN_EMAIL}</strong>. It is salted and PBKDF2-hashed securely in Firestore—never hardcoded.
                </p>
              </div>

              <form onSubmit={handleVaultSetupSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#3F3A56] mb-1">
                    Set Secure Admin Password (min 8 chars)
                  </label>
                  <input
                    type="password"
                    value={vaultPass1}
                    onChange={(e) => setVaultPass1(e.target.value)}
                    minLength={8}
                    required
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3F3A56] mb-1">
                    Confirm Admin Password
                  </label>
                  <input
                    type="password"
                    value={vaultPass2}
                    onChange={(e) => setVaultPass2(e.target.value)}
                    minLength={8}
                    required
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB]"
                  />
                </div>

                {vaultError && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
                    {vaultError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={vaultBusy}
                  className="w-full h-11 rounded-xl bg-[#7047EB] text-white text-sm font-semibold hover:bg-[#5E35D8] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {vaultBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                  Complete Admin Setup & Enter Dashboard
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="w-12 h-12 rounded-2xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center">
                <Lock className="w-6 h-6" />
              </div>
              <div>
                <h1 className="font-display text-xl font-extrabold text-[#141122]">
                  Unlock Super Admin Console
                </h1>
                <p className="text-xs sm:text-sm text-[#5B5675] mt-1">
                  Enter the Super Admin Vault password configured during first-time setup.
                </p>
              </div>

              <form onSubmit={handleVaultUnlockSubmit} className="space-y-3.5">
                <input
                  type="password"
                  value={vaultPass1}
                  onChange={(e) => setVaultPass1(e.target.value)}
                  required
                  placeholder="Enter Admin Vault password"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB]"
                />
                {vaultError && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
                    {vaultError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={vaultBusy}
                  className="w-full h-11 rounded-xl bg-[#7047EB] text-white text-sm font-semibold hover:bg-[#5E35D8] disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {vaultBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                  Unlock Admin Dashboard
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // RENDER GATE 3: Full Super Admin Dashboard
  // ------------------------------------------------------------------
  const tabs: { id: AdminTab; label: string; icon: typeof LayoutDashboard; badge?: number }[] = [
    { id: 'overview', label: 'Overview & Online', icon: LayoutDashboard },
    { id: 'users', label: 'Users', icon: Users, badge: users.length },
    { id: 'chats', label: 'Moderation Chats', icon: Eye, badge: matches.length },
    { id: 'reports', label: 'Safety Reports', icon: Flag, badge: openReportsCount },
    { id: 'inbox', label: 'Support Inbox', icon: Headphones, badge: unreadSupportCount },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFC] text-[#141122] flex flex-col">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#EAE6F5] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="px-3 py-2 rounded-xl border border-[#EAE6F5] text-xs font-semibold text-[#5B5675] hover:text-[#141122] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            App
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-display text-lg font-extrabold text-[#7047EB]">VYBEMATE</span>
            <span className="px-2 py-0.5 rounded-md bg-[#141122] text-white text-[11px] font-semibold">
              Super Admin
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadAllAdminData()}
            disabled={loadingData}
            className="px-3.5 py-2 rounded-xl bg-[#F7F4FF] text-[#4E2BC4] text-xs font-semibold hover:bg-[#EDE6FF] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setVaultUnlocked(false);
              void signOut(auth);
            }}
            className="px-3.5 py-2 rounded-xl border border-[#EAE6F5] text-xs font-semibold text-[#5B5675] hover:text-rose-600 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Lock & Sign Out
          </button>
        </div>
      </header>

      {/* Sub Navigation Tabs */}
      <div className="bg-white border-b border-[#EAE6F5] px-4 sm:px-8 overflow-x-auto">
        <nav className="max-w-7xl mx-auto flex items-center gap-1.5 py-2.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#7047EB] text-white'
                    : 'text-[#5B5675] hover:bg-[#F7F4FF] hover:text-[#141122]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
                {t.badge !== undefined && t.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono-tabular ${
                      active ? 'bg-white/20 text-white' : 'bg-[#F1ECFF] text-[#4E2BC4]'
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Main Admin Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
        {/* TAB 1: OVERVIEW & ONLINE MONITOR */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {[
                { label: 'Registered Users', value: users.length, icon: Users },
                { label: 'Online Right Now', value: onlineUsers.length, icon: UserCheck },
                { label: 'Active Matches', value: matches.filter((m) => m.status === 'active').length, icon: MessageSquare },
                { label: 'Open Safety Reports', value: openReportsCount, icon: ShieldAlert },
                { label: 'Open Support Tickets', value: supportThreads.filter((s) => s.status === 'open').length, icon: Headphones },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="bg-white rounded-2xl border border-[#EAE6F5] p-4 space-y-2"
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                    <p className="font-display text-2xl font-extrabold font-mono-tabular text-[#141122]">
                      {stat.value}
                    </p>
                    <p className="text-xs font-medium text-[#5B5675]">{stat.label}</p>
                  </div>
                );
              })}
            </div>

            <div className="bg-white rounded-3xl border border-[#EAE6F5] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-[#141122]">
                    Live Online Users Monitor ({onlineUsers.length})
                  </h2>
                  <p className="text-xs text-[#5B5675]">
                    Verified 18+ members currently active on VYBEMATE.
                  </p>
                </div>
              </div>

              {onlineUsers.length === 0 ? (
                <p className="text-xs text-[#5B5675] py-4">
                  No registered members are currently marked online.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {onlineUsers.map((u) => (
                    <div
                      key={u.uid}
                      className="p-3.5 rounded-2xl border border-[#EAE6F5] bg-[#FAFAFC] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative w-10 h-10 shrink-0">
                          <AvatarImg
                            src={u.avatarUrl}
                            alt={u.displayName}
                            className="w-10 h-10 rounded-xl object-cover"
                          />
                          <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-display text-xs font-bold text-[#141122] truncate">
                            {u.displayName}
                          </p>
                          <p className="text-[11px] text-[#5B5675] truncate">
                            @{u.username} · {u.city || 'No city'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSuspendTarget(u)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#EAE6F5] bg-white text-[11px] font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                      >
                        Suspend
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: REGISTERED USERS SEARCH & SUSPEND */}
        {activeTab === 'users' && (
          <div className="bg-white rounded-3xl border border-[#EAE6F5] p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#141122]">
                  Registered Users ({filteredUsers.length})
                </h2>
                <p className="text-xs text-[#5B5675]">
                  Search by display name, username, or exact User ID.
                </p>
              </div>
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-[#8A84A3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search name, @username, or UID..."
                  className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#FAFAFC] border border-[#EAE6F5] text-xs focus:outline-none focus:border-[#7047EB]"
                />
              </div>
            </div>

            <div className="divide-y divide-[#F4F1FA]">
              {filteredUsers.map((u) => {
                const isSuspended = u.accountStatus === 'suspended';
                return (
                  <div
                    key={u.uid}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="relative w-11 h-11 shrink-0">
                        <AvatarImg
                          src={u.avatarUrl}
                          alt={u.displayName}
                          className="w-11 h-11 rounded-2xl object-cover border border-[#EAE6F5]"
                        />
                        {u.isOnline && (
                          <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-bold text-[#141122]">
                            {u.displayName} ({u.age})
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                              isSuspended
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {isSuspended ? 'Suspended' : 'Active'}
                          </span>
                        </div>
                        <p className="text-xs text-[#5B5675] truncate">
                          @{u.username} · ID: <span className="font-mono-tabular">{u.uid}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setNotifTargetUid(u.uid);
                          setActiveTab('inbox');
                        }}
                        className="px-3 py-2 rounded-xl border border-[#EAE6F5] text-xs font-semibold text-[#5B5675] hover:text-[#7047EB] cursor-pointer"
                      >
                        Notify
                      </button>
                      <button
                        type="button"
                        onClick={() => setSuspendTarget(u)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                          isSuspended
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                        }`}
                      >
                        {isSuspended ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            Restore
                          </>
                        ) : (
                          <>
                            <UserX className="w-3.5 h-3.5" />
                            Suspend
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
              {filteredUsers.length === 0 && (
                <p className="py-8 text-center text-xs text-[#5B5675]">
                  No registered users match your search.
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: READ-ONLY CONVERSATION MODERATION */}
        {activeTab === 'chats' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#F7F4FF] border border-[#E4DAFF] flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#7047EB] shrink-0 mt-0.5" />
              <div className="text-xs text-[#4E2BC4] leading-relaxed">
                <strong>Authorized Trust &amp; Safety Moderation (Read-Only Disclosure):</strong>{' '}
                Conversations shown below are strictly read-only for policy enforcement and report investigation. Admin accounts are blocked by Firestore Security Rules from sending messages inside user match threads or impersonating any user.
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-[#EAE6F5] overflow-hidden min-h-[500px] flex flex-col lg:flex-row">
              <aside className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-[#EAE6F5] divide-y divide-[#F4F1FA] max-h-[540px] overflow-y-auto">
                {matches.length === 0 ? (
                  <p className="p-6 text-xs text-[#5B5675] text-center">
                    No active user conversations found.
                  </p>
                ) : (
                  matches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => void handleSelectModMatch(m)}
                      className={`w-full p-4 text-left transition-colors cursor-pointer ${
                        selectedModMatch?.id === m.id ? 'bg-[#F7F4FF]' : 'hover:bg-[#FAFAFC]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-bold text-[#141122] truncate">
                          {m.userAProfile?.displayName || m.userA.slice(0, 6)} ↔{' '}
                          {m.userBProfile?.displayName || m.userB.slice(0, 6)}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            m.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {m.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#5B5675] truncate mt-1">
                        {m.lastMessageText || 'No messages yet'}
                      </p>
                    </button>
                  ))
                )}
              </aside>

              <section className="flex-1 bg-[#FAFAFC] p-5 flex flex-col">
                {!selectedModMatch ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
                    <Eye className="w-6 h-6 text-[#7047EB] mb-2" />
                    <p className="font-display text-sm font-bold text-[#141122]">
                      Select a conversation to audit
                    </p>
                    <p className="text-xs text-[#5B5675] mt-1">
                      Read-only transcript viewer for reported or active chats.
                    </p>
                  </div>
                ) : loadingModMsgs ? (
                  <div className="flex-1 flex items-center justify-center">
                    <Loader2 className="w-5 h-5 animate-spin text-[#7047EB]" />
                  </div>
                ) : (
                  <div className="space-y-3 overflow-y-auto max-h-[460px]">
                    <div className="pb-3 border-b border-[#EAE6F5] flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#141122]">
                        Match ID: <span className="font-mono-tabular">{selectedModMatch.id}</span>
                      </p>
                      <span className="text-[11px] font-semibold text-[#7047EB]">
                        Read-Only Moderation View
                      </span>
                    </div>
                    {modMessages.length === 0 ? (
                      <p className="text-xs text-[#5B5675] py-8 text-center">
                        No messages exchanged in this match yet.
                      </p>
                    ) : (
                      modMessages.map((msg) => {
                        const sender =
                          msg.senderId === selectedModMatch.userA
                            ? selectedModMatch.userAProfile
                            : selectedModMatch.userBProfile;
                        return (
                          <div
                            key={msg.id}
                            className="p-3.5 rounded-2xl bg-white border border-[#EAE6F5] space-y-1"
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold text-[#141122]">
                                {sender?.displayName || msg.senderId} (@{sender?.username || 'user'})
                              </span>
                              <span className="text-[#8A84A3] font-mono-tabular">
                                {formatClock(msg.localTimestampMs)} · {formatRelativeTime(msg.localTimestampMs)}
                              </span>
                            </div>
                            <p className="text-xs text-[#3F3A56]">
                              {msg.text || `[${msg.type.toUpperCase()} ATTACHMENT]`}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* TAB 4: REPORTED MESSAGES & SAFETY ALERTS */}
        {activeTab === 'reports' && (
          <div className="bg-white rounded-3xl border border-[#EAE6F5] p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#141122]">
                Reported Messages & Safety Alerts ({reports.length})
              </h2>
              <p className="text-xs text-[#5B5675]">
                Review user reports, inspect reported message excerpts, and take account action.
              </p>
            </div>

            {reports.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#5B5675]">
                No safety reports have been submitted.
              </p>
            ) : (
              <div className="space-y-3.5">
                {reports.map((rep) => {
                  const reportedUser = users.find((u) => u.uid === rep.reportedUid);
                  return (
                    <div
                      key={rep.id}
                      className="p-4 sm:p-5 rounded-2xl border border-[#EAE6F5] bg-[#FAFAFC] space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[11px] font-semibold uppercase">
                            {rep.category.replace('_', ' ')}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${
                              rep.status === 'submitted'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {rep.status.replace('_', ' ')}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#8A84A3] font-mono-tabular">
                          {formatRelativeTime(rep.localTimestampMs)}
                        </span>
                      </div>

                      <div className="text-xs text-[#3F3A56] space-y-1">
                        <p>
                          <strong>Reported User:</strong>{' '}
                          {reportedUser
                            ? `${reportedUser.displayName} (@${reportedUser.username})`
                            : rep.reportedUid}{' '}
                          · <strong>Reporter UID:</strong>{' '}
                          <span className="font-mono-tabular">{rep.reporterUid}</span>
                        </p>
                        <p>{rep.details}</p>
                        {rep.reportedMessageExcerpt && (
                          <div className="p-2.5 rounded-xl bg-white border border-[#EAE6F5] italic text-[#141122]">
                            Reported message: “{rep.reportedMessageExcerpt}”
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {rep.status === 'submitted' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await updateReportStatus(rep.id, 'reviewed');
                              setReports((prev) =>
                                prev.map((r) => (r.id === rep.id ? { ...r, status: 'reviewed' } : r))
                              );
                              notify('Report marked as reviewed.');
                            }}
                            className="px-3 py-1.5 rounded-xl bg-white border border-[#EAE6F5] text-xs font-semibold text-[#141122] hover:bg-[#F7F4FF] cursor-pointer"
                          >
                            Mark Reviewed
                          </button>
                        )}
                        {reportedUser && (
                          <button
                            type="button"
                            onClick={() => setSuspendTarget(reportedUser)}
                            className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
                          >
                            {reportedUser.accountStatus === 'suspended'
                              ? 'Manage Suspension'
                              : 'Suspend Reported User'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: CENTRALIZED VYBEMATE SUPPORT INBOX */}
        {activeTab === 'inbox' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-3xl border border-[#EAE6F5] overflow-hidden flex flex-col md:flex-row min-h-[540px]">
              {/* Thread list */}
              <aside className="w-full md:w-72 border-b md:border-b-0 md:border-r border-[#EAE6F5] divide-y divide-[#F4F1FA] overflow-y-auto max-h-[560px]">
                <div className="p-4 border-b border-[#EAE6F5]">
                  <h2 className="font-display text-sm font-bold text-[#141122]">
                    VYBEMATE Support Inbox ({supportThreads.length})
                  </h2>
                  <p className="text-[11px] text-[#5B5675]">
                    All replies display strictly as VYBEMATE Support.
                  </p>
                </div>
                {supportThreads.length === 0 ? (
                  <p className="p-6 text-xs text-[#5B5675] text-center">
                    No user support messages yet.
                  </p>
                ) : (
                  supportThreads.map((t) => (
                    <button
                      key={t.uid}
                      type="button"
                      onClick={() => void handleSelectSupportThread(t)}
                      className={`w-full p-4 text-left flex items-start gap-3 cursor-pointer ${
                        selectedThread?.uid === t.uid ? 'bg-[#F7F4FF]' : 'hover:bg-[#FAFAFC]'
                      }`}
                    >
                      <AvatarImg
                        src={t.userAvatar}
                        alt={t.userName}
                        className="w-10 h-10 rounded-xl object-cover shrink-0 border border-[#EAE6F5]"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-xs font-bold text-[#141122] truncate">
                            {t.userName}
                          </span>
                          {t.unreadByAdmin > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#7047EB] text-white text-[10px] font-bold">
                              {t.unreadByAdmin}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#8A84A3] truncate">@{t.userUsername}</p>
                        <p className="text-xs text-[#5B5675] truncate mt-0.5">{t.lastMessageText}</p>
                      </div>
                    </button>
                  ))
                )}
              </aside>

              {/* Thread Messages & Official Reply */}
              <section className="flex-1 flex flex-col bg-[#FAFAFC]">
                {!selectedThread ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                    <Headphones className="w-7 h-7 text-[#7047EB] mb-2" />
                    <p className="font-display text-sm font-bold text-[#141122]">
                      Select a support thread
                    </p>
                    <p className="text-xs text-[#5B5675] mt-1">
                      Inspect user inquiries and respond officially as VYBEMATE Support.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="p-4 bg-white border-b border-[#EAE6F5] flex items-center justify-between">
                      <div>
                        <p className="font-display text-sm font-bold text-[#141122]">
                          {selectedThread.userName} (@{selectedThread.userUsername})
                        </p>
                        <p className="text-[11px] text-[#5B5675] font-mono-tabular">
                          UID: {selectedThread.uid} · Status: {selectedThread.status}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-[#F1ECFF] text-[#4E2BC4] text-[11px] font-semibold">
                        Replying as VYBEMATE Support
                      </span>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[380px]">
                      {supportMessages.map((m) => {
                        const isSupport = m.senderRole === 'support';
                        return (
                          <div
                            key={m.id}
                            className={`flex flex-col ${isSupport ? 'items-end' : 'items-start'}`}
                          >
                            <span className="text-[10px] font-semibold text-[#5B5675] mb-0.5 px-1">
                              {isSupport ? 'VYBEMATE Support' : selectedThread.userName}
                            </span>
                            <div
                              className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm ${
                                isSupport
                                  ? 'bg-[#7047EB] text-white rounded-br-md'
                                  : 'bg-white border border-[#EAE6F5] text-[#141122] rounded-bl-md'
                              }`}
                            >
                              {m.text}
                            </div>
                            <span className="text-[10px] text-[#8A84A3] font-mono-tabular mt-0.5 px-1">
                              {formatClock(m.localTimestampMs)} · {formatRelativeTime(m.localTimestampMs)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <form
                      onSubmit={handleSendSupportReply}
                      className="p-3.5 bg-white border-t border-[#EAE6F5] space-y-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={supportReplyDraft}
                          onChange={(e) => setSupportReplyDraft(e.target.value)}
                          placeholder="Reply officially as VYBEMATE Support..."
                          className="flex-1 h-10 px-3.5 rounded-xl bg-[#FAFAFC] border border-[#EAE6F5] text-xs sm:text-sm focus:outline-none focus:border-[#7047EB]"
                        />
                        <button
                          type="submit"
                          disabled={!supportReplyDraft.trim() || sendingSupport}
                          className="h-10 px-4 rounded-xl bg-[#7047EB] text-white text-xs font-semibold hover:bg-[#5E35D8] disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Send
                        </button>
                      </div>
                      <label className="flex items-center gap-2 text-[11px] text-[#5B5675] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={resolveAfterReply}
                          onChange={(e) => setResolveAfterReply(e.target.checked)}
                          className="accent-[#7047EB]"
                        />
                        <span>Mark ticket as Resolved after sending reply</span>
                      </label>
                    </form>
                  </>
                )}
              </section>
            </div>

            {/* Direct Support Notification Sender */}
            <div className="bg-white rounded-3xl border border-[#EAE6F5] p-6 space-y-4 h-fit">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center">
                  <BellRing className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-[#141122]">
                    Send Support Notification
                  </h3>
                  <p className="text-[11px] text-[#5B5675]">
                    Deliver an official alert to any registered user.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSendSupportNotif} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3F3A56] mb-1">
                    Recipient User
                  </label>
                  <select
                    value={notifTargetUid}
                    onChange={(e) => setNotifTargetUid(e.target.value)}
                    required
                    className="w-full h-10 px-3 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-xs focus:outline-none focus:border-[#7047EB]"
                  >
                    <option value="">Select user...</option>
                    {users.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.displayName} (@{u.username})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3F3A56] mb-1">
                    Alert Title
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    required
                    value={notifTitle}
                    onChange={(e) => setNotifTitle(e.target.value)}
                    placeholder="Account & Safety Update"
                    className="w-full h-10 px-3 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-xs focus:outline-none focus:border-[#7047EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3F3A56] mb-1">
                    Message
                  </label>
                  <textarea
                    rows={3}
                    maxLength={200}
                    required
                    value={notifBody}
                    onChange={(e) => setNotifBody(e.target.value)}
                    placeholder="Write official VYBEMATE Support notice..."
                    className="w-full p-3 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-xs focus:outline-none focus:border-[#7047EB] resize-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={sendingNotif}
                  className="w-full h-10 rounded-xl bg-[#7047EB] text-white text-xs font-semibold hover:bg-[#5E35D8] disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {sendingNotif ? 'Sending...' : 'Send Support Alert'}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>

      {/* Suspend / Restore Confirmation Modal */}
      {suspendTarget && (
        <div className="fixed inset-0 z-50 bg-[#141122]/55 backdrop-blur-sm flex items-center justify-center p-5">
          <form
            onSubmit={handleConfirmSuspend}
            className="max-w-md w-full bg-white rounded-3xl border border-[#EAE6F5] p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-600" />
              <h3 className="font-display text-base font-bold text-[#141122]">
                {suspendTarget.accountStatus === 'suspended'
                  ? `Restore ${suspendTarget.displayName}?`
                  : `Suspend ${suspendTarget.displayName}?`}
              </h3>
            </div>
            {suspendTarget.accountStatus !== 'suspended' && (
              <div>
                <label className="block text-xs font-semibold text-[#3F3A56] mb-1">
                  Suspension Reason
                </label>
                <input
                  type="text"
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  placeholder="Harassment, fake profile, or safety policy violation"
                  className="w-full h-10 px-3.5 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-xs"
                />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#EAE6F5] text-xs font-semibold text-[#5B5675] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer ${
                  suspendTarget.accountStatus === 'suspended'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {suspendTarget.accountStatus === 'suspended' ? 'Restore Account' : 'Confirm Suspend'}
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 right-5 z-50 bg-[#141122] text-white text-xs font-medium px-4 py-3 rounded-2xl shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
