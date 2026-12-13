import { useState } from 'react';
import {
  ArrowLeft,
  Ban,
  BellRing,
  Check,
  Headphones,
  Loader2,
  Lock,
  LogOut,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { PrivateUserAccount, PublicUserProfile, UserBlock } from '../types/vybemate';
import { PWAInstallSettingsCard } from './PWAComponents';

interface SettingsViewProps {
  isPreviewMode: boolean;
  isAdminEligible?: boolean;
  publicProfile: PublicUserProfile;
  privateAccount: PrivateUserAccount;
  blockedUsers: (UserBlock & { displayName?: string; username?: string })[];
  onBack: () => void;
  onUpdatePrivacy: (next: {
    showLocation: boolean;
    showOnlineStatus: boolean;
    discoverable: boolean;
    readReceipts: boolean;
    minAgePreference: number;
    maxAgePreference: number;
  }) => Promise<void>;
  onTogglePush?: () => Promise<string | void>;
  onOpenSupport?: () => void;
  onOpenAdmin?: () => void;
  onUnblock: (targetUid: string) => Promise<void>;
  onSignOut: () => void;
  onDeleteAccount: () => Promise<void>;
  onPromptSignIn: () => void;
}

export function SettingsView({
  isPreviewMode,
  isAdminEligible = false,
  publicProfile,
  privateAccount,
  blockedUsers,
  onBack,
  onUpdatePrivacy,
  onTogglePush,
  onOpenSupport,
  onOpenAdmin,
  onUnblock,
  onSignOut,
  onDeleteAccount,
  onPromptSignIn,
}: SettingsViewProps) {
  const [showLocation, setShowLocation] = useState(privateAccount.showLocation);
  const [showOnlineStatus, setShowOnlineStatus] = useState(privateAccount.showOnlineStatus);
  const [discoverable, setDiscoverable] = useState(privateAccount.discoverable);
  const [readReceipts, setReadReceipts] = useState(privateAccount.readReceipts);
  const [minAgePreference, setMinAgePreference] = useState(privateAccount.minAgePreference);
  const [maxAgePreference, setMaxAgePreference] = useState(privateAccount.maxAgePreference);

  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [pushStatusMsg, setPushStatusMsg] = useState<string | null>(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleSavePrivacy = async () => {
    setSaving(true);
    setSavedToast(false);
    try {
      await onUpdatePrivacy({
        showLocation,
        showOnlineStatus,
        discoverable,
        readReceipts,
        minAgePreference: Math.max(18, Math.min(minAgePreference, maxAgePreference)),
        maxAgePreference: Math.min(100, Math.max(minAgePreference, maxAgePreference)),
      });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeleteError(null);
    setDeleting(true);
    try {
      await onDeleteAccount();
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'Re-authentication may be required before deleting your account. Sign out and sign back in, then try again.'
      );
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#5B5675] hover:text-[#141122] cursor-pointer min-h-[44px]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Profile
        </button>
        <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#141122]">
          Settings & Privacy
        </h1>
      </div>

      {/* Verification & Account Summary */}
      <div className="bg-white rounded-3xl border border-[#EAE6F5] p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#141122]">
                {publicProfile.displayName} · @{publicProfile.username}
              </h2>
              <p className="text-xs text-[#5B5675]">
                {isPreviewMode
                  ? 'Interactive Preview Session (local only)'
                  : `${privateAccount.email} · Verified 18+ Adult Account`}
              </p>
            </div>
          </div>

          {isPreviewMode && (
            <button
              type="button"
              onClick={onPromptSignIn}
              className="px-4 py-2 rounded-xl bg-[#7047EB] text-white text-xs font-semibold hover:bg-[#5E35D8] cursor-pointer whitespace-nowrap"
            >
              Sign In with Google
            </button>
          )}
        </div>
      </div>

      {/* Privacy & Discovery Controls */}
      <div className="bg-white rounded-3xl border border-[#EAE6F5] p-6 sm:p-7 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-[#141122]">
              Privacy & Discovery Controls
            </h2>
            <p className="text-xs text-[#5B5675]">
              Control what appears on your public card and how messaging behaves.
            </p>
          </div>
          {savedToast && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <Check className="w-4 h-4" />
              Saved
            </span>
          )}
        </div>

        <div className="divide-y divide-[#F4F1FA]">
          <label className="py-3.5 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-[#141122]">Appear in Discovery</p>
              <p className="text-xs text-[#5B5675]">
                Pause anytime without losing existing mutual matches.
              </p>
            </div>
            <input
              type="checkbox"
              checked={discoverable}
              onChange={(e) => setDiscoverable(e.target.checked)}
              className="w-5 h-5 accent-[#7047EB] cursor-pointer"
            />
          </label>

          <label className="py-3.5 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-[#141122]">Show city location</p>
              <p className="text-xs text-[#5B5675]">
                Hide your city from Discovery cards and match headers.
              </p>
            </div>
            <input
              type="checkbox"
              checked={showLocation}
              onChange={(e) => setShowLocation(e.target.checked)}
              className="w-5 h-5 accent-[#7047EB] cursor-pointer"
            />
          </label>

          <label className="py-3.5 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-[#141122]">Read receipts</p>
              <p className="text-xs text-[#5B5675]">
                Let matches see when you have read their messages.
              </p>
            </div>
            <input
              type="checkbox"
              checked={readReceipts}
              onChange={(e) => setReadReceipts(e.target.checked)}
              className="w-5 h-5 accent-[#7047EB] cursor-pointer"
            />
          </label>

          <label className="py-3.5 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-[#141122]">Show activity indicator</p>
              <p className="text-xs text-[#5B5675]">
                Display typing and recent presence in private chats.
              </p>
            </div>
            <input
              type="checkbox"
              checked={showOnlineStatus}
              onChange={(e) => setShowOnlineStatus(e.target.checked)}
              className="w-5 h-5 accent-[#7047EB] cursor-pointer"
            />
          </label>
        </div>

        <div className="pt-2 grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#3F3A56] mb-1">
              Minimum discovery age (18+)
            </label>
            <input
              type="number"
              min={18}
              max={99}
              value={minAgePreference}
              onChange={(e) => setMinAgePreference(Math.max(18, Number(e.target.value) || 18))}
              className="w-full h-10 px-3 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#3F3A56] mb-1">
              Maximum discovery age
            </label>
            <input
              type="number"
              min={18}
              max={100}
              value={maxAgePreference}
              onChange={(e) => setMaxAgePreference(Math.min(100, Number(e.target.value) || 55))}
              className="w-full h-10 px-3 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm font-mono-tabular"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={handleSavePrivacy}
            className="px-6 py-2.5 rounded-xl bg-[#7047EB] text-white text-xs sm:text-sm font-semibold hover:bg-[#5E35D8] transition-colors cursor-pointer inline-flex items-center gap-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Privacy Preferences
          </button>
        </div>
      </div>

      {/* Blocked Users */}
      <div className="bg-white rounded-3xl border border-[#EAE6F5] p-6 sm:p-7 space-y-4">
        <div className="flex items-center gap-2.5">
          <Ban className="w-5 h-5 text-[#7047EB]" />
          <h2 className="font-display text-base font-bold text-[#141122]">
            Blocked Accounts ({blockedUsers.length})
          </h2>
        </div>

        {blockedUsers.length === 0 ? (
          <p className="text-xs text-[#5B5675]">
            You haven&apos;t blocked anyone. Blocked users are hidden from Discovery and cannot message you.
          </p>
        ) : (
          <div className="divide-y divide-[#F4F1FA]">
            {blockedUsers.map((b) => (
              <div key={b.blockedUid} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#141122]">
                    {b.displayName || b.blockedUid}
                  </p>
                  <p className="text-xs text-[#8A84A3]">{b.reason || 'Blocked user'}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void onUnblock(b.blockedUid)}
                  className="px-3.5 py-1.5 rounded-xl border border-[#EAE6F5] text-xs font-semibold text-[#141122] hover:bg-[#FAFAFC] cursor-pointer inline-flex items-center gap-1.5"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Unblock
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* App Install, Push Notifications & Support */}
      <div className="bg-white rounded-3xl border border-[#EAE6F5] p-6 sm:p-7 space-y-5">
        <PWAInstallSettingsCard />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#F4F1FA]">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#141122]">
                Push Notifications (FCM)
              </h2>
              <p className="text-xs text-[#5B5675] mt-0.5">
                Receive instant alerts for new matches, messages, and official VYBEMATE Support replies.
              </p>
              {pushStatusMsg && (
                <p className="text-xs font-medium text-[#7047EB] mt-1">{pushStatusMsg}</p>
              )}
            </div>
          </div>

          {onTogglePush && (
            <button
              type="button"
              disabled={pushLoading}
              onClick={async () => {
                setPushLoading(true);
                setPushStatusMsg(null);
                try {
                  const note = await onTogglePush();
                  if (note) setPushStatusMsg(note);
                } finally {
                  setPushLoading(false);
                }
              }}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                privateAccount.pushEnabled
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                  : 'bg-[#7047EB] text-white hover:bg-[#5E35D8]'
              }`}
            >
              {pushLoading
                ? 'Configuring...'
                : privateAccount.pushEnabled
                  ? 'Push Enabled (Disable)'
                  : 'Enable Push Alerts'}
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#141122]">
                VYBEMATE Support & Trust Desk
              </h2>
              <p className="text-xs text-[#5B5675] mt-0.5">
                Message official VYBEMATE Support directly or get help with safety concerns.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onOpenSupport && (
              <button
                type="button"
                onClick={onOpenSupport}
                className="px-4 py-2.5 rounded-xl bg-[#F1ECFF] text-[#4E2BC4] text-xs font-semibold hover:bg-[#E7DFFF] transition-colors cursor-pointer"
              >
                Contact VYBEMATE Support
              </button>
            )}
            {isAdminEligible && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="px-4 py-2.5 rounded-xl bg-[#141122] text-white text-xs font-semibold hover:bg-[#25203E] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                Open Admin Portal
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Safety & Account Actions */}
      <div className="bg-white rounded-3xl border border-[#EAE6F5] p-6 sm:p-7 space-y-4">
        <div className="flex items-center gap-2.5">
          <Lock className="w-5 h-5 text-[#7047EB]" />
          <h2 className="font-display text-base font-bold text-[#141122]">
            Account & Safety Safeguards
          </h2>
        </div>
        <p className="text-xs text-[#5B5675] leading-relaxed">
          All accounts undergo 18+ eligibility verification, automated spam/link filtering, action rate limiting, and mutual-match messaging enforcement via Firestore Security Rules. Reported conversations may be reviewed read-only by authorized Trust &amp; Safety moderators; support staff never impersonate user accounts.
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[#EAE6F5] text-sm font-semibold text-[#141122] hover:bg-[#FAFAFC] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {isPreviewMode ? 'Exit Preview' : 'Sign Out'}
          </button>

          {!isPreviewMode && (
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-sm font-semibold hover:bg-rose-100 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Delete Account Permanently
            </button>
          )}
        </div>
      </div>

      {/* Account Deletion Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 bg-[#141122]/60 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="max-w-md w-full bg-white rounded-3xl border border-rose-200 p-7 shadow-xl space-y-4">
            <h3 className="font-display text-lg font-bold text-[#141122]">
              Permanently Delete Account?
            </h3>
            <p className="text-xs text-[#5B5675] leading-relaxed">
              This removes your public profile, private data, username reservation, likes, and unmatches all active connections. This action cannot be undone.
            </p>
            <div>
              <label className="block text-xs font-semibold text-[#3F3A56] mb-1.5">
                Type <strong>DELETE</strong> to confirm
              </label>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm"
              />
            </div>

            {deleteError && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
                {deleteError}
              </p>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 h-11 rounded-xl border border-[#EAE6F5] text-xs font-semibold text-[#5B5675] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE' || deleting}
                onClick={handleConfirmDelete}
                className="flex-1 h-11 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-40 cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
