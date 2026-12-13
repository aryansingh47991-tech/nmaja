import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCheck,
  Clock,
  Flag,
  HeartHandshake,
  Image as ImageIcon,
  Mic,
  MoreVertical,
  Pause,
  Play,
  Search,
  Send,
  Smile,
  Square,
  UserMinus,
  WifiOff,
} from 'lucide-react';
import { formatRelativeTime, moderateContent, uploadImageAsset } from '../lib/safety';
import { ChatMessage, MutualMatch, PublicUserProfile, VALIDATION_LIMITS } from '../types/vybemate';
import { AvatarImg } from './AvatarImg';

const QUICK_EMOJIS = ['😊', '✨', '💜', '☕', '🎶', '🙌', '🌿', '🔥', '😂', '🥂', '🎨', '👋'];

function formatClockTime(ms?: number): string {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

interface MatchesChatViewProps {
  currentUid: string;
  matches: MutualMatch[];
  selectedMatchId: string | null;
  messages: ChatMessage[];
  typingActive: boolean;
  readReceiptsEnabled: boolean;
  isOnline?: boolean;
  onSelectMatch: (matchId: string | null) => void;
  onSendMessage: (
    match: MutualMatch,
    payload: { type: 'text' | 'image' | 'voice'; text: string; mediaUrl?: string; audioDurationSec?: number }
  ) => Promise<void>;
  onTypingChange: (match: MutualMatch, isTyping: boolean) => void;
  onUnmatch: (match: MutualMatch) => Promise<void>;
  onBlockRequest: (profile: PublicUserProfile) => void;
  onReportRequest: (profile: PublicUserProfile, messageExcerpt?: string) => void;
  onGoDiscover: () => void;
}

function VoiceBubble({ mediaUrl, durationSec, isMine }: { mediaUrl: string; durationSec: number; isMine: boolean }) {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const togglePlay = () => {
    if (!mediaUrl || mediaUrl === 'synthetic_voice') {
      setPlaying((p) => !p);
      setTimeout(() => setPlaying(false), Math.max(1500, durationSec * 400));
      return;
    }
    if (!audioRef.current) {
      audioRef.current = new Audio(mediaUrl);
      audioRef.current.onended = () => setPlaying(false);
    }
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      void audioRef.current.play();
      setPlaying(true);
    }
  };

  return (
    <div className="flex items-center gap-3 min-w-[180px]">
      <button
        type="button"
        onClick={togglePlay}
        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
          isMine ? 'bg-white/20 text-white' : 'bg-[#7047EB] text-white'
        }`}
        aria-label={playing ? 'Pause voice message' : 'Play voice message'}
      >
        {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
      </button>
      <div className="flex-1 flex items-center gap-1 h-6">
        {[12, 20, 14, 24, 18, 10, 22, 15, 19, 12].map((h, i) => (
          <span
            key={i}
            className={`w-1 rounded-full transition-all ${
              isMine ? 'bg-white/80' : 'bg-[#7047EB]/70'
            } ${playing ? 'animate-pulse' : ''}`}
            style={{ height: `${h}px` }}
          />
        ))}
      </div>
      <span className={`text-[11px] font-mono-tabular ${isMine ? 'text-white/85' : 'text-[#5B5675]'}`}>
        0:{String(Math.max(1, durationSec)).padStart(2, '0')}
      </span>
    </div>
  );
}

export function MatchesChatView({
  currentUid,
  matches,
  selectedMatchId,
  messages,
  typingActive,
  readReceiptsEnabled,
  isOnline = true,
  onSelectMatch,
  onSendMessage,
  onTypingChange,
  onUnmatch,
  onBlockRequest,
  onReportRequest,
  onGoDiscover,
}: MatchesChatViewProps) {
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);

  const activeMatches = useMemo(
    () => matches.filter((m) => m.status === 'active'),
    [matches]
  );

  const filteredMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeMatches;
    return activeMatches.filter((m) => {
      const name = m.partnerProfile?.displayName?.toLowerCase() || '';
      const uname = m.partnerProfile?.username?.toLowerCase() || '';
      return name.includes(q) || uname.includes(q);
    });
  }, [activeMatches, search]);

  const selectedMatch = useMemo(
    () => activeMatches.find((m) => m.id === selectedMatchId) || null,
    [activeMatches, selectedMatchId]
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, typingActive]);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!selectedMatch) return;
    onTypingChange(selectedMatch, value.trim().length > 0);
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => {
      onTypingChange(selectedMatch, false);
    }, 2200);
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMatch || !draft.trim() || sending) return;
    setError(null);

    const mod = moderateContent(draft);
    if (!mod.ok) {
      setError(mod.reason || 'Message flagged by safety moderation.');
      return;
    }

    setSending(true);
    try {
      const textToSend = draft;
      setDraft('');
      setShowEmojiPicker(false);
      onTypingChange(selectedMatch, false);
      await onSendMessage(selectedMatch, { type: 'text', text: textToSend });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedMatch) return;
    setError(null);
    setSending(true);
    try {
      const { url } = await uploadImageAsset(
        file,
        `chat/${selectedMatch.id}/${Date.now()}.jpg`,
        { allowCompactFallback: true }
      );
      await onSendMessage(selectedMatch, {
        type: 'image',
        text: '',
        mediaUrl: url,
      });
    } catch {
      setError('Could not attach image. Try a smaller photo.');
    } finally {
      setSending(false);
      e.target.value = '';
    }
  };

  const startVoiceRecording = async () => {
    if (!selectedMatch) return;
    setError(null);
    setRecordSeconds(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          const duration = Math.max(1, recordSeconds || 2);
          if (dataUrl && dataUrl.length <= 64000) {
            await onSendMessage(selectedMatch, {
              type: 'voice',
              text: '',
              mediaUrl: dataUrl,
              audioDurationSec: duration,
            });
          } else {
            await onSendMessage(selectedMatch, {
              type: 'voice',
              text: '',
              mediaUrl: 'synthetic_voice',
              audioDurationSec: duration,
            });
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      // Fallback simulated voice note if browser blocks microphone permission
      await onSendMessage(selectedMatch, {
        type: 'voice',
        text: '',
        mediaUrl: 'synthetic_voice',
        audioDurationSec: 4,
      });
    }
  };

  const stopVoiceRecording = () => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    setRecording(false);
    mediaRecorderRef.current?.stop();
  };

  return (
    <div className="bg-white rounded-3xl border border-[#EAE6F5] overflow-hidden shadow-[0_16px_45px_-22px_rgba(20,17,34,0.16)] min-h-[600px] lg:h-[calc(100vh-140px)] flex">
      {/* Left Pane: Mutual Matches List */}
      <aside
        className={`w-full lg:w-[340px] border-r border-[#EAE6F5] flex flex-col shrink-0 ${
          selectedMatch ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <div className="p-5 border-b border-[#EAE6F5] space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-xl font-extrabold text-[#141122]">
              Mutual Matches
            </h1>
            <span className="text-xs font-semibold text-[#7047EB] font-mono-tabular">
              {activeMatches.length} active
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#8A84A3] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search matches..."
              className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#FAFAFC] border border-[#EAE6F5] text-xs focus:outline-none focus:border-[#7047EB] focus:bg-white"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#F4F1FA]">
          {filteredMatches.length === 0 ? (
            <div className="p-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center mx-auto mb-3">
                <HeartHandshake className="w-5 h-5" />
              </div>
              <p className="font-display text-sm font-bold text-[#141122] mb-1">
                No mutual matches yet
              </p>
              <p className="text-xs text-[#5B5675] mb-4 leading-relaxed">
                When both you and another adult like each other, your private chat opens here.
              </p>
              <button
                type="button"
                onClick={onGoDiscover}
                className="px-4 py-2.5 rounded-xl bg-[#7047EB] text-white text-xs font-semibold hover:bg-[#5E35D8] cursor-pointer"
              >
                Explore Discover
              </button>
            </div>
          ) : (
            filteredMatches.map((match) => {
              const partner = match.partnerProfile;
              const unread = match.userA === currentUid ? match.unreadByA : match.unreadByB;
              const isSelected = match.id === selectedMatchId;

              return (
                <button
                  key={match.id}
                  type="button"
                  onClick={() => onSelectMatch(match.id)}
                  className={`w-full px-5 py-4 flex items-center gap-3.5 text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#F7F4FF]' : 'hover:bg-[#FAFAFC]'
                  }`}
                >
                  <div className="relative w-12 h-12 shrink-0">
                    <div className="w-12 h-12 rounded-2xl overflow-hidden border border-[#EAE6F5]">
                      <AvatarImg
                        src={partner?.avatarUrl}
                        alt={partner?.displayName || 'Match'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    {partner?.isOnline && (
                      <span
                        className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white"
                        title="Online now"
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#141122] truncate">
                        {partner?.displayName || 'VYBEMATE Member'}
                      </span>
                      {unread > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#7047EB] text-white text-[11px] font-bold font-mono-tabular flex items-center justify-center">
                          {unread}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5B5675] truncate mt-0.5">
                      {match.lastMessageText || 'Matched · Say hello!'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Pane: Private Chat Thread */}
      <section
        className={`flex-1 flex flex-col bg-[#FAFAFC] ${
          selectedMatch ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {!selectedMatch || !selectedMatch.partnerProfile ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center mb-4">
              <HeartHandshake className="w-6 h-6" />
            </div>
            <h2 className="font-display text-lg font-bold text-[#141122] mb-1">
              Select a mutual match to chat
            </h2>
            <p className="text-sm text-[#5B5675] max-w-sm">
              Private messaging is exclusively unlocked between two adults who liked each other.
            </p>
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <header className="h-16 px-4 sm:px-6 bg-white border-b border-[#EAE6F5] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => onSelectMatch(null)}
                  className="lg:hidden w-10 h-10 rounded-xl hover:bg-[#FAFAFC] flex items-center justify-center text-[#141122] cursor-pointer"
                  aria-label="Back to matches"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="relative w-10 h-10 shrink-0">
                  <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#EAE6F5]">
                    <AvatarImg
                      src={selectedMatch.partnerProfile.avatarUrl}
                      alt={selectedMatch.partnerProfile.displayName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {selectedMatch.partnerProfile.isOnline && (
                    <span
                      className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white"
                      title="Online now"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm sm:text-base font-bold text-[#141122] truncate">
                    {selectedMatch.partnerProfile.displayName}
                  </h2>
                  <p className="text-[11px] text-[#5B5675] truncate flex items-center gap-1.5">
                    {typingActive ? (
                      <span className="text-[#7047EB] font-semibold">Typing...</span>
                    ) : (
                      <>
                        <span className={selectedMatch.partnerProfile.isOnline ? 'text-emerald-700 font-medium' : 'text-[#8A84A3]'}>
                          {selectedMatch.partnerProfile.isOnline ? 'Online now' : 'Offline'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>@{selectedMatch.partnerProfile.username}</span>
                        {selectedMatch.partnerProfile.showLocation &&
                          selectedMatch.partnerProfile.city && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{selectedMatch.partnerProfile.city}</span>
                            </>
                          )}
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  className="w-10 h-10 rounded-xl hover:bg-[#FAFAFC] flex items-center justify-center text-[#5B5675] cursor-pointer"
                  aria-label="Conversation safety menu"
                >
                  <MoreVertical className="w-5 h-5" />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl border border-[#EAE6F5] shadow-xl py-1.5 z-30">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        void onUnmatch(selectedMatch);
                      }}
                      className="w-full px-4 py-2.5 text-xs font-semibold text-[#141122] hover:bg-[#FAFAFC] flex items-center gap-2.5 cursor-pointer"
                    >
                      <UserMinus className="w-3.5 h-3.5 text-[#5B5675]" />
                      Unmatch Connection
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        if (selectedMatch.partnerProfile) {
                          onReportRequest(selectedMatch.partnerProfile);
                        }
                      }}
                      className="w-full px-4 py-2.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Report User
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        if (selectedMatch.partnerProfile) {
                          onBlockRequest(selectedMatch.partnerProfile);
                        }
                      }}
                      className="w-full px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      Block User
                    </button>
                  </div>
                )}
              </div>
            </header>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
              {messages.length === 0 ? (
                <div className="text-center py-12 max-w-xs mx-auto">
                  <p className="text-xs font-semibold text-[#7047EB] mb-1">
                    Mutual Match Confirmed
                  </p>
                  <p className="text-xs text-[#5B5675] leading-relaxed">
                    {selectedMatch.partnerProfile.vibePrompt
                      ? `Try replying to their prompt: “${selectedMatch.partnerProfile.vibePrompt}”`
                      : `Break the ice with ${selectedMatch.partnerProfile.displayName}!`}
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderId === currentUid;
                  const partnerUid = selectedMatch.partnerProfile?.uid || '';
                  const isRead = msg.readBy.includes(partnerUid);
                  const clock = formatClockTime(msg.localTimestampMs);

                  return (
                    <div
                      key={msg.id}
                      className={`group flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isMine && (
                        <div className="w-7 h-7 rounded-full overflow-hidden border border-[#EAE6F5] shrink-0 mb-5">
                          <AvatarImg
                            src={selectedMatch.partnerProfile?.avatarUrl}
                            alt={selectedMatch.partnerProfile?.displayName || 'Sender'}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}

                      <div className={`flex flex-col max-w-[78%] sm:max-w-[68%] ${isMine ? 'items-end' : 'items-start'}`}>
                        <div className="flex items-center gap-1.5">
                          <div
                            className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                              isMine
                                ? 'bg-[#7047EB] text-white rounded-br-md'
                                : 'bg-white text-[#141122] border border-[#EAE6F5] rounded-bl-md'
                            }`}
                          >
                            {msg.type === 'image' && msg.mediaUrl && (
                              <div className="rounded-xl overflow-hidden mb-1.5 max-w-[240px]">
                                <AvatarImg
                                  src={msg.mediaUrl}
                                  alt="Shared chat photo"
                                  className="w-full h-auto object-cover"
                                />
                              </div>
                            )}

                            {msg.type === 'voice' && (
                              <VoiceBubble
                                mediaUrl={msg.mediaUrl}
                                durationSec={msg.audioDurationSec}
                                isMine={isMine}
                              />
                            )}

                            {msg.text && <p className="whitespace-pre-wrap break-words">{msg.text}</p>}
                          </div>

                          {!isMine && selectedMatch.partnerProfile && (
                            <button
                              type="button"
                              onClick={() =>
                                onReportRequest(
                                  selectedMatch.partnerProfile!,
                                  msg.text || (msg.type === 'image' ? '[Shared image]' : '[Voice message]')
                                )
                              }
                              className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-1.5 rounded-lg text-[#8A84A3] hover:text-amber-700 hover:bg-amber-50 cursor-pointer"
                              title="Report this message"
                              aria-label="Report this message"
                            >
                              <Flag className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 mt-1 px-1 text-[10px] text-[#8A84A3] font-mono-tabular">
                          {msg.deliveryStatus === 'queued' ? (
                            <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                              <Clock className="w-3 h-3" />
                              Queued offline · waiting to send
                            </span>
                          ) : msg.deliveryStatus === 'failed' ? (
                            <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                              Not delivered · check connection
                            </span>
                          ) : (
                            <>
                              <span>
                                {clock ? `${clock} · ${formatRelativeTime(msg.localTimestampMs)}` : formatRelativeTime(msg.localTimestampMs)}
                              </span>
                              {isMine && readReceiptsEnabled && (
                                <span className="inline-flex items-center text-[#7047EB]">
                                  {isRead ? (
                                    <CheckCheck className="w-3.5 h-3.5" />
                                  ) : (
                                    <Check className="w-3.5 h-3.5 text-[#8A84A3]" />
                                  )}
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {typingActive && (
                <div className="flex items-start">
                  <div className="bg-white border border-[#EAE6F5] rounded-2xl rounded-bl-md px-4 py-2.5 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#7047EB] animate-bounce" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#7047EB] animate-bounce [animation-delay:0.15s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#7047EB] animate-bounce [animation-delay:0.3s]" />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <div className="bg-white border-t border-[#EAE6F5] p-3 sm:p-4 relative">
              {showEmojiPicker && (
                <div className="absolute bottom-full left-4 mb-2 bg-white rounded-2xl border border-[#EAE6F5] shadow-xl p-2.5 flex flex-wrap gap-1.5 max-w-[260px] z-20">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => handleDraftChange(`${draft}${em}`)}
                      className="w-9 h-9 rounded-xl hover:bg-[#F7F4FF] text-lg flex items-center justify-center cursor-pointer"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              {!isOnline && (
                <div className="mb-2.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                  <WifiOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span>You&apos;re offline. Messages you send will queue safely until connection returns.</span>
                </div>
              )}

              {error && (
                <div className="mb-2.5 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleSendText} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowEmojiPicker((s) => !s)}
                  className="w-10 h-10 rounded-xl hover:bg-[#F7F4FF] text-[#5B5675] hover:text-[#7047EB] flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="Toggle emoji picker"
                >
                  <Smile className="w-5 h-5" />
                </button>

                <label
                  className="w-10 h-10 rounded-xl hover:bg-[#F7F4FF] text-[#5B5675] hover:text-[#7047EB] flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="Share image"
                >
                  <ImageIcon className="w-5 h-5" />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImagePick}
                    className="sr-only"
                  />
                </label>

                {recording ? (
                  <div className="flex-1 h-11 px-4 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between text-xs font-semibold text-rose-700">
                    <span>Recording voice note · 0:{String(recordSeconds).padStart(2, '0')}</span>
                    <button
                      type="button"
                      onClick={stopVoiceRecording}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      Send
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={startVoiceRecording}
                      className="w-10 h-10 rounded-xl hover:bg-[#F7F4FF] text-[#5B5675] hover:text-[#7047EB] flex items-center justify-center shrink-0 cursor-pointer"
                      aria-label="Record voice message"
                    >
                      <Mic className="w-5 h-5" />
                    </button>

                    <input
                      type="text"
                      maxLength={VALIDATION_LIMITS.MESSAGE_MAX}
                      value={draft}
                      onChange={(e) => handleDraftChange(e.target.value)}
                      placeholder={`Message ${selectedMatch.partnerProfile.displayName.split(' ')[0]}...`}
                      className="flex-1 h-11 px-4 rounded-xl bg-[#FAFAFC] border border-[#EAE6F5] text-sm focus:outline-none focus:border-[#7047EB] focus:bg-white"
                    />

                    <button
                      type="submit"
                      disabled={!draft.trim() || sending}
                      className="w-11 h-11 rounded-xl bg-[#7047EB] text-white hover:bg-[#5E35D8] disabled:opacity-40 transition-colors flex items-center justify-center shrink-0 cursor-pointer"
                      aria-label="Send message"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </>
                )}
              </form>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
