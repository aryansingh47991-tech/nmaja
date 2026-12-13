import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Headphones, Send, ShieldCheck } from 'lucide-react';
import { formatRelativeTime, moderateContent } from '../lib/safety';
import { PublicUserProfile, SupportMessage, SupportThread, VALIDATION_LIMITS } from '../types/vybemate';
import { AvatarImg } from './AvatarImg';

interface SupportViewProps {
  currentUser: PublicUserProfile;
  thread: SupportThread | null;
  messages: SupportMessage[];
  isPreviewMode: boolean;
  onBack: () => void;
  onSendMessage: (text: string) => Promise<void>;
}

function formatClock(ms?: number): string {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function SupportView({
  currentUser,
  thread,
  messages,
  isPreviewMode,
  onBack,
  onSendMessage,
}: SupportViewProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    setError(null);

    const mod = moderateContent(draft);
    if (!mod.ok) {
      setError(mod.reason || 'Message flagged by safety moderation.');
      return;
    }

    setSending(true);
    try {
      const textToSend = draft.trim();
      setDraft('');
      await onSendMessage(textToSend);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send support message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#5B5675] hover:text-[#141122] cursor-pointer min-h-[44px]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <div className="flex items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
              thread?.status === 'resolved'
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-[#F1ECFF] text-[#4E2BC4]'
            }`}
          >
            {thread?.status === 'resolved' ? 'Resolved' : 'Support Open'}
          </span>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-[#EAE6F5] overflow-hidden shadow-[0_16px_45px_-22px_rgba(20,17,34,0.16)] flex flex-col min-h-[540px] lg:h-[calc(100vh-190px)]">
        {/* Support Header */}
        <header className="px-5 sm:px-6 py-4 border-b border-[#EAE6F5] flex items-center justify-between gap-4 bg-white">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#7047EB] text-white flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-base sm:text-lg font-extrabold text-[#141122]">
                  VYBEMATE Support
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F1ECFF] text-[#4E2BC4] text-[10px] font-semibold">
                  <ShieldCheck className="w-3 h-3" />
                  Official Desk
                </span>
              </div>
              <p className="text-xs text-[#5B5675]">
                Direct help for account safety, reports, or verification questions
                {isPreviewMode ? ' · Preview Mode simulation' : ''}
              </p>
            </div>
          </div>
        </header>

        {/* Transparency Banner */}
        <div className="px-5 sm:px-6 py-2.5 bg-[#F7F4FF] border-b border-[#EAE6F5] text-xs text-[#4E2BC4] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            Authorized Trust &amp; Safety staff always reply officially as <strong>VYBEMATE Support</strong> and never impersonate user accounts.
          </span>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-[#FAFAFC]">
          {messages.length === 0 ? (
            <div className="max-w-md mx-auto text-center py-12 space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center mx-auto mb-3">
                <Headphones className="w-5 h-5" />
              </div>
              <h2 className="font-display text-base font-bold text-[#141122]">
                How can VYBEMATE Support help?
              </h2>
              <p className="text-xs sm:text-sm text-[#5B5675] leading-relaxed">
                Send a message below to reach our centralized support inbox. Replies appear right here and trigger an official Support alert.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.senderRole === 'user';
              const clock = formatClock(msg.localTimestampMs);
              return (
                <div
                  key={msg.id}
                  className={`flex items-end gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-8 h-8 rounded-xl bg-[#7047EB] text-white flex items-center justify-center shrink-0 mb-5">
                      <Headphones className="w-4 h-4" />
                    </div>
                  )}

                  <div className={`flex flex-col max-w-[80%] sm:max-w-[70%] ${isUser ? 'items-end' : 'items-start'}`}>
                    <span className="text-[11px] font-semibold text-[#5B5675] mb-1 px-1">
                      {isUser ? currentUser.displayName : 'VYBEMATE Support'}
                    </span>
                    <div
                      className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        isUser
                          ? 'bg-[#7047EB] text-white rounded-br-md'
                          : 'bg-white text-[#141122] border border-[#EAE6F5] rounded-bl-md shadow-xs'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                    </div>
                    <span className="text-[10px] text-[#8A84A3] font-mono-tabular mt-1 px-1">
                      {clock
                        ? `${clock} · ${formatRelativeTime(msg.localTimestampMs)}`
                        : formatRelativeTime(msg.localTimestampMs)}
                    </span>
                  </div>

                  {isUser && (
                    <div className="w-8 h-8 rounded-xl overflow-hidden border border-[#EAE6F5] shrink-0 mb-5">
                      <AvatarImg
                        src={currentUser.avatarUrl}
                        alt={currentUser.displayName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* Composer */}
        <div className="bg-white border-t border-[#EAE6F5] p-3.5 sm:p-4">
          {error && (
            <div className="mb-2.5 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.MESSAGE_MAX}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write a message to VYBEMATE Support..."
              className="flex-1 h-11 px-4 rounded-xl bg-[#FAFAFC] border border-[#EAE6F5] text-sm focus:outline-none focus:border-[#7047EB] focus:bg-white"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending}
              className="h-11 px-5 rounded-xl bg-[#7047EB] text-white text-xs sm:text-sm font-semibold hover:bg-[#5E35D8] disabled:opacity-40 transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
