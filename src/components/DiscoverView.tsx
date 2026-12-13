import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, PanInfo } from 'motion/react';
import {
  Ban,
  ChevronLeft,
  ChevronRight,
  Flag,
  Heart,
  MapPin,
  MoreHorizontal,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { PublicUserProfile } from '../types/vybemate';
import { AvatarImg } from './AvatarImg';

interface DiscoverViewProps {
  profiles: PublicUserProfile[];
  currentUserInterests: string[];
  loading: boolean;
  onAction: (profile: PublicUserProfile, action: 'like' | 'pass') => void;
  onResetDemoDeck: () => void;
  onBlockRequest: (profile: PublicUserProfile) => void;
  onReportRequest: (profile: PublicUserProfile) => void;
}

export function DiscoverView({
  profiles,
  currentUserInterests,
  loading,
  onAction,
  onResetDemoDeck,
  onBlockRequest,
  onReportRequest,
}: DiscoverViewProps) {
  const [selectedInterestFilter, setSelectedInterestFilter] = useState<string>('All');
  const [photoIdx, setPhotoIdx] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  // Rank profiles by shared interests with the current user
  const rankedProfiles = useMemo(() => {
    const mySet = new Set(currentUserInterests.map((i) => i.toLowerCase()));
    const filtered =
      selectedInterestFilter === 'All'
        ? profiles
        : profiles.filter((p) => p.interests.includes(selectedInterestFilter));

    return [...filtered].sort((a, b) => {
      const overlapA = a.interests.filter((i) => mySet.has(i.toLowerCase())).length;
      const overlapB = b.interests.filter((i) => mySet.has(i.toLowerCase())).length;
      return overlapB - overlapA;
    });
  }, [profiles, currentUserInterests, selectedInterestFilter]);

  const activeProfile = rankedProfiles[0] || null;
  const nextProfile = rankedProfiles[1] || null;

  const availableFilters = useMemo(() => {
    const set = new Set<string>(currentUserInterests);
    profiles.forEach((p) => p.interests.forEach((i) => set.add(i)));
    return ['All', ...Array.from(set).slice(0, 8)];
  }, [profiles, currentUserInterests]);

  useEffect(() => {
    setPhotoIdx(0);
    setMenuOpen(false);
  }, [activeProfile?.uid]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (!activeProfile) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') {
        onAction(activeProfile, 'pass');
      } else if (e.key === 'ArrowRight') {
        onAction(activeProfile, 'like');
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeProfile, onAction]);

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (!activeProfile) return;
    if (info.offset.x > 110 || info.velocity.x > 450) {
      onAction(activeProfile, 'like');
    } else if (info.offset.x < -110 || info.velocity.x < -450) {
      onAction(activeProfile, 'pass');
    }
  };

  const sharedInterests = useMemo(() => {
    if (!activeProfile) return [];
    const mySet = new Set(currentUserInterests.map((i) => i.toLowerCase()));
    return activeProfile.interests.filter((i) => mySet.has(i.toLowerCase()));
  }, [activeProfile, currentUserInterests]);

  const activePhotos = activeProfile?.photos?.length
    ? activeProfile.photos
    : activeProfile?.avatarUrl
      ? [activeProfile.avatarUrl]
      : [];

  return (
    <div className="space-y-6">
      {/* Header & Interest-Based Filter Bar */}
      <div className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141122]">
              Discover People
            </h1>
            <p className="text-sm text-[#5B5675] mt-0.5">
              Ordered by shared interests · Verified 18+ members only
            </p>
          </div>
          <span className="hidden sm:inline-block text-xs text-[#8A84A3] font-mono-tabular">
            {rankedProfiles.length} {rankedProfiles.length === 1 ? 'profile' : 'profiles'} in queue
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {availableFilters.map((interest) => {
            const active = selectedInterestFilter === interest;
            return (
              <button
                key={interest}
                type="button"
                onClick={() => setSelectedInterestFilter(interest)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
                  active
                    ? 'bg-[#7047EB] text-white border-[#7047EB] shadow-sm'
                    : 'bg-white text-[#5B5675] border-[#EAE6F5] hover:border-[#C7B7FA] hover:text-[#141122]'
                }`}
              >
                {interest}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 h-[520px] rounded-3xl bg-[#F7F4FF] animate-pulse border border-[#EAE6F5]" />
          <div className="hidden lg:block lg:col-span-6 h-[380px] rounded-3xl bg-[#FAFAFC] animate-pulse border border-[#EAE6F5]" />
        </div>
      ) : !activeProfile ? (
        <div className="bg-white rounded-3xl border border-[#EAE6F5] p-10 sm:p-14 text-center max-w-xl mx-auto my-8 shadow-[0_16px_40px_-20px_rgba(112,71,235,0.12)]">
          <div className="w-14 h-14 rounded-2xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center mx-auto mb-5">
            <Sparkles className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#141122] mb-2">
            You&apos;re all caught up
          </h2>
          <p className="text-sm text-[#5B5675] leading-relaxed mb-6">
            {selectedInterestFilter !== 'All'
              ? `No more profiles match "${selectedInterestFilter}" right now. Switch filters or refresh your discovery deck.`
              : 'You have reviewed everyone currently in your discovery queue. Check your Likes or Matches, or replay demo profiles.'}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            {selectedInterestFilter !== 'All' && (
              <button
                type="button"
                onClick={() => setSelectedInterestFilter('All')}
                className="px-5 py-3 rounded-xl bg-[#F1ECFF] text-[#4E2BC4] text-sm font-semibold hover:bg-[#E7DFFF] cursor-pointer"
              >
                Show All Interests
              </button>
            )}
            <button
              type="button"
              onClick={onResetDemoDeck}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#7047EB] text-white text-sm font-semibold hover:bg-[#5E35D8] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Refresh Discovery Deck
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Interactive Card Stack */}
          <div className="lg:col-span-6 flex flex-col items-center">
            <div className="relative w-full max-w-[440px] h-[520px] sm:h-[560px]">
              {/* Subtle Next Card Depth Preview */}
              {nextProfile && (
                <div className="absolute inset-0 translate-y-3 scale-[0.96] rounded-3xl overflow-hidden border border-[#EAE6F5] bg-[#F7F4FF] opacity-60 pointer-events-none">
                  <AvatarImg
                    src={nextProfile.avatarUrl}
                    alt={nextProfile.displayName}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <AnimatePresence mode="popLayout">
                <motion.div
                  key={activeProfile.uid}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.45}
                  onDragEnd={handleDragEnd}
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: -12 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 rounded-3xl overflow-hidden border border-[#EAE6F5] bg-white shadow-[0_24px_60px_-20px_rgba(20,17,34,0.22)] cursor-grab active:cursor-grabbing select-none"
                >
                  <AvatarImg
                    src={activePhotos[photoIdx] || activeProfile.avatarUrl}
                    alt={activeProfile.displayName}
                    className="w-full h-full object-cover"
                  />

                  {/* Photo Carousel Bars */}
                  {activePhotos.length > 1 && (
                    <div className="absolute top-3.5 left-4 right-4 flex items-center gap-1.5 z-20">
                      {activePhotos.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPhotoIdx(idx);
                          }}
                          className={`h-1 flex-1 rounded-full transition-all cursor-pointer ${
                            idx === photoIdx ? 'bg-white' : 'bg-white/40'
                          }`}
                          aria-label={`View photo ${idx + 1}`}
                        />
                      ))}
                    </div>
                  )}

                  {/* Left / Right Tap Areas for Photo Switching */}
                  {activePhotos.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPhotoIdx((i) => (i > 0 ? i - 1 : activePhotos.length - 1));
                        }}
                        className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/25 hover:bg-black/45 text-white flex items-center justify-center backdrop-blur-xs z-20 cursor-pointer"
                        aria-label="Previous photo"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPhotoIdx((i) => (i + 1) % activePhotos.length);
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/25 hover:bg-black/45 text-white flex items-center justify-center backdrop-blur-xs z-20 cursor-pointer"
                        aria-label="Next photo"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </>
                  )}

                  {/* Safety Menu Trigger */}
                  <div className="absolute top-7 right-4 z-30">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpen((o) => !o);
                      }}
                      className="w-10 h-10 rounded-full bg-black/35 hover:bg-black/55 text-white flex items-center justify-center backdrop-blur-sm cursor-pointer"
                      aria-label="Safety options"
                    >
                      <MoreHorizontal className="w-5 h-5" />
                    </button>

                    {menuOpen && (
                      <div className="absolute right-0 mt-2 w-44 bg-white rounded-2xl border border-[#EAE6F5] shadow-xl py-1.5 text-left">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuOpen(false);
                            onReportRequest(activeProfile);
                          }}
                          className="w-full px-4 py-2.5 text-xs font-semibold text-[#141122] hover:bg-[#FAFAFC] flex items-center gap-2.5 cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5 text-amber-600" />
                          Report Profile
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuOpen(false);
                            onBlockRequest(activeProfile);
                          }}
                          className="w-full px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          Block User
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Measured Contrast Scrim */}
                  <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#141122]/90 via-[#141122]/45 to-transparent pointer-events-none" />

                  {/* Card Footer Info (Zero-Pill Metadata) */}
                  <div className="absolute bottom-5 left-5 right-5 text-white z-10">
                    <div className="flex items-baseline gap-2.5">
                      <h2 className="font-display text-2xl font-extrabold tracking-tight">
                        {activeProfile.displayName}
                      </h2>
                      <span className="font-mono-tabular text-lg font-semibold text-white/90">
                        {activeProfile.age}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/85 mt-1">
                      <span>@{activeProfile.username}</span>
                      <span aria-hidden="true">·</span>
                      <span className={activeProfile.isOnline ? 'text-emerald-300 font-semibold' : 'text-white/75'}>
                        {activeProfile.isOnline ? 'Online now' : 'Offline'}
                      </span>
                      {activeProfile.showLocation && activeProfile.city && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {activeProfile.city}
                          </span>
                        </>
                      )}
                      {sharedInterests.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#D8C9FF] font-semibold">
                            {sharedInterests.length} shared{' '}
                            {sharedInterests.length === 1 ? 'interest' : 'interests'}
                          </span>
                        </>
                      )}
                    </div>

                    <p className="text-xs sm:text-sm text-white/90 line-clamp-2 mt-2.5 leading-relaxed lg:hidden">
                      {activeProfile.bio}
                    </p>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Pass & Like Thumb-Zone Action Controls */}
            <div className="flex items-center justify-center gap-6 mt-6">
              <button
                type="button"
                onClick={() => onAction(activeProfile, 'pass')}
                className="w-16 h-16 rounded-full bg-white border border-[#EAE6F5] text-[#5B5675] hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50/40 active:scale-95 transition-all flex items-center justify-center shadow-[0_12px_28px_-10px_rgba(20,17,34,0.16)] cursor-pointer"
                aria-label={`Pass on ${activeProfile.displayName}`}
              >
                <X className="w-7 h-7" />
              </button>

              <button
                type="button"
                onClick={() => onAction(activeProfile, 'like')}
                className="w-[72px] h-[72px] rounded-full bg-[#7047EB] text-white hover:bg-[#5E35D8] active:scale-95 transition-all flex items-center justify-center shadow-[0_16px_34px_-10px_rgba(112,71,235,0.65)] cursor-pointer"
                aria-label={`Like ${activeProfile.displayName}`}
              >
                <Heart className="w-8 h-8 fill-current" />
              </button>
            </div>
            <p className="text-[11px] text-[#8A84A3] mt-3 hidden sm:block">
              Swipe card or press ← to Pass · → to Like
            </p>
          </div>

          {/* Desktop & Tablet Detailed Profile Inspector */}
          <div className="lg:col-span-6 bg-white rounded-3xl border border-[#EAE6F5] p-6 sm:p-8 space-y-6">
            <div>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#141122]">
                    About {activeProfile.displayName}
                  </h3>
                  <p className="text-xs text-[#8A84A3] mt-0.5">
                    @{activeProfile.username}
                    {' · '}
                    <span className={activeProfile.isOnline ? 'text-emerald-700 font-semibold' : ''}>
                      {activeProfile.isOnline ? 'Online now' : 'Offline'}
                    </span>
                    {activeProfile.showLocation && activeProfile.city
                      ? ` · ${activeProfile.city}`
                      : ' · Location hidden'}
                  </p>
                </div>
                {sharedInterests.length > 0 && (
                  <span className="text-xs font-semibold text-[#7047EB] font-mono-tabular">
                    {sharedInterests.length} in common
                  </span>
                )}
              </div>
              <p className="text-sm sm:text-base text-[#3F3A56] leading-relaxed mt-4">
                {activeProfile.bio || 'No bio added yet.'}
              </p>
            </div>

            {activeProfile.vibePrompt && (
              <div className="p-5 rounded-2xl bg-[#F7F4FF]">
                <p className="text-xs font-semibold text-[#7047EB] mb-1">
                  Conversation Starter
                </p>
                <p className="text-sm font-medium text-[#141122] leading-relaxed">
                  “{activeProfile.vibePrompt}”
                </p>
              </div>
            )}

            <div>
              <p className="text-xs font-semibold text-[#5B5675] mb-3">
                Interests
              </p>
              <div className="flex flex-wrap gap-2">
                {activeProfile.interests.map((interest) => {
                  const isShared = sharedInterests.includes(interest);
                  return (
                    <span
                      key={interest}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                        isShared
                          ? 'bg-[#F1ECFF] border-[#D7C9FF] text-[#4E2BC4]'
                          : 'bg-[#FAFAFC] border-[#EAE6F5] text-[#3F3A56]'
                      }`}
                    >
                      {interest}
                    </span>
                  );
                })}
              </div>
            </div>

            {activePhotos.length > 1 && (
              <div>
                <p className="text-xs font-semibold text-[#5B5675] mb-3">
                  Photo Gallery
                </p>
                <div className="grid grid-cols-3 gap-3">
                  {activePhotos.map((photo, idx) => (
                    <button
                      key={`${photo}-${idx}`}
                      type="button"
                      onClick={() => setPhotoIdx(idx)}
                      className={`aspect-[3/4] rounded-2xl overflow-hidden border-2 transition-all cursor-pointer ${
                        photoIdx === idx ? 'border-[#7047EB]' : 'border-transparent opacity-85 hover:opacity-100'
                      }`}
                    >
                      <AvatarImg
                        src={photo}
                        alt={`${activeProfile.displayName} photo ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
