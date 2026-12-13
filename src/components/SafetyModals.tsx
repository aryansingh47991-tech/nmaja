import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Ban, Flag, HeartHandshake, MessageCircle, ShieldAlert, X } from 'lucide-react';
import { PublicUserProfile, ReportCategory, VALIDATION_LIMITS } from '../types/vybemate';
import { AvatarImg } from './AvatarImg';

interface MatchCelebrationModalProps {
  matchedUser: PublicUserProfile | null;
  currentUserAvatar?: string;
  onStartChat: () => void;
  onKeepDiscovering: () => void;
}

export function MatchCelebrationModal({
  matchedUser,
  currentUserAvatar,
  onStartChat,
  onKeepDiscovering,
}: MatchCelebrationModalProps) {
  return (
    <AnimatePresence>
      {matchedUser && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-[#141122]/60 backdrop-blur-sm flex items-center justify-center p-5"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-md w-full bg-white rounded-3xl p-8 text-center border border-[#EAE6F5] shadow-[0_32px_70px_-20px_rgba(112,71,235,0.45)]"
          >
            <div className="flex items-center justify-center -space-x-4 mb-6">
              <div className="w-20 h-20 rounded-full border-4 border-white overflow-hidden shadow-md">
                <AvatarImg
                  src={currentUserAvatar}
                  alt="Your profile"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="w-10 h-10 rounded-full bg-[#7047EB] text-white flex items-center justify-center z-10 border-4 border-white shadow-md">
                <HeartHandshake className="w-4 h-4" />
              </div>
              <div className="w-20 h-20 rounded-full border-4 border-white overflow-hidden shadow-md">
                <AvatarImg
                  src={matchedUser.avatarUrl}
                  alt={matchedUser.displayName}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <p className="text-xs font-semibold text-[#7047EB] mb-1">
              Mutual Connection Unlocked
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#141122] mb-2">
              It&apos;s a Vibe Match
            </h2>
            <p className="text-sm text-[#5B5675] mb-7 leading-relaxed">
              You and <span className="font-semibold text-[#141122]">{matchedUser.displayName}</span> liked each other. Private messaging is now open.
            </p>

            <div className="space-y-3">
              <button
                type="button"
                onClick={onStartChat}
                className="w-full h-12 rounded-2xl bg-[#7047EB] text-white text-sm font-semibold hover:bg-[#5E35D8] transition-colors inline-flex items-center justify-center gap-2 shadow-[0_12px_24px_-8px_rgba(112,71,235,0.5)] cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                Send a Message
              </button>
              <button
                type="button"
                onClick={onKeepDiscovering}
                className="w-full h-11 rounded-2xl bg-[#F7F4FF] text-[#4E2BC4] text-sm font-semibold hover:bg-[#EDE6FF] transition-colors cursor-pointer"
              >
                Keep Discovering
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface ReportModalProps {
  target: PublicUserProfile | null;
  reportedMessageExcerpt?: string;
  onClose: () => void;
  onSubmit: (
    category: ReportCategory,
    details: string,
    alsoBlock: boolean,
    reportedMessageExcerpt?: string
  ) => Promise<void>;
}

const REPORT_CATEGORIES: { value: ReportCategory; label: string }[] = [
  { value: 'harassment', label: 'Harassment or abusive behavior' },
  { value: 'underage', label: 'Suspected underage user (under 18)' },
  { value: 'fake_profile', label: 'Fake profile or impersonation' },
  { value: 'spam', label: 'Spam or commercial solicitation' },
  { value: 'inappropriate', label: 'Inappropriate photos or content' },
];

export function ReportModal({
  target,
  reportedMessageExcerpt,
  onClose,
  onSubmit,
}: ReportModalProps) {
  const [category, setCategory] = useState<ReportCategory>('harassment');
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (details.trim().length < VALIDATION_LIMITS.REPORT_DETAILS_MIN) {
      setError('Please include at least 10 characters explaining what happened.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit(category, details, alsoBlock, reportedMessageExcerpt);
      setDetails('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {target && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-[#141122]/55 backdrop-blur-sm flex items-center justify-center p-5"
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="max-w-md w-full bg-white rounded-3xl border border-[#EAE6F5] p-6 sm:p-7 shadow-xl"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <Flag className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#141122]">
                    Report {target.displayName}
                  </h3>
                  <p className="text-xs text-[#8A84A3]">@{target.username}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl hover:bg-[#FAFAFC] flex items-center justify-center text-[#5B5675] cursor-pointer"
                aria-label="Close report modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {reportedMessageExcerpt && (
              <div className="mb-4 p-3 rounded-xl bg-[#FAFAFC] border border-[#EAE6F5]">
                <p className="text-[11px] font-semibold text-[#5B5675] mb-1">
                  Reported Message Excerpt
                </p>
                <p className="text-xs text-[#141122] italic line-clamp-3">
                  “{reportedMessageExcerpt}”
                </p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#3F3A56] mb-1.5">
                  Reason for report
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ReportCategory)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB]"
                >
                  {REPORT_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3F3A56] mb-1.5">
                  Details
                </label>
                <textarea
                  rows={3}
                  maxLength={VALIDATION_LIMITS.REPORT_DETAILS_MAX}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Describe the behavior or safety concern..."
                  className="w-full p-3.5 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB] resize-none"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs text-[#3F3A56] cursor-pointer">
                <input
                  type="checkbox"
                  checked={alsoBlock}
                  onChange={(e) => setAlsoBlock(e.target.checked)}
                  className="w-4 h-4 accent-[#7047EB] rounded"
                />
                <span>Also block this user immediately and hide their profile</span>
              </label>

              {error && (
                <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-2.5">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-[#EAE6F5] text-xs font-semibold text-[#5B5675] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface BlockConfirmModalProps {
  target: PublicUserProfile | null;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function BlockConfirmModal({ target, onClose, onConfirm }: BlockConfirmModalProps) {
  const [loading, setLoading] = useState(false);

  return (
    <AnimatePresence>
      {target && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-[#141122]/55 backdrop-blur-sm flex items-center justify-center p-5"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="max-w-sm w-full bg-white rounded-3xl border border-[#EAE6F5] p-6 shadow-xl"
          >
            <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
              <Ban className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-[#141122] mb-1.5">
              Block {target.displayName}?
            </h3>
            <p className="text-xs text-[#5B5675] leading-relaxed mb-5">
              They will no longer appear in your Discovery feed, and any active match or private chat between you will be permanently closed.
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-11 rounded-xl border border-[#EAE6F5] text-xs font-semibold text-[#5B5675] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={async () => {
                  setLoading(true);
                  try {
                    await onConfirm();
                    onClose();
                  } finally {
                    setLoading(false);
                  }
                }}
                className="flex-1 h-11 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                {loading ? 'Blocking...' : 'Block User'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
