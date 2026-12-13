import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Edit3, Eye, EyeOff, MapPin, Settings, ShieldCheck, X } from 'lucide-react';
import { PublicUserProfile } from '../types/vybemate';
import { AvatarImg } from './AvatarImg';

interface ProfileViewProps {
  profile: PublicUserProfile;
  isPreviewMode: boolean;
  onEditProfile: () => void;
  onOpenSettings: () => void;
}

export function ProfileView({
  profile,
  isPreviewMode,
  onEditProfile,
  onOpenSettings,
}: ProfileViewProps) {
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const gallery = profile.photos?.length ? profile.photos : [profile.avatarUrl];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141122]">
            Your Profile
          </h1>
          <p className="text-sm text-[#5B5675] mt-0.5">
            {isPreviewMode
              ? 'Preview profile · Sign in to persist changes in Cloud Firestore'
              : 'How your verified 18+ profile appears in Discovery'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onEditProfile}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7047EB] text-white text-xs sm:text-sm font-semibold hover:bg-[#5E35D8] transition-colors cursor-pointer"
          >
            <Edit3 className="w-4 h-4" />
            Edit Profile
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#EAE6F5] bg-white text-[#141122] text-xs sm:text-sm font-semibold hover:bg-[#FAFAFC] transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            Settings
          </button>
        </div>
      </div>

      {/* Main Profile Card */}
      <div className="bg-white rounded-3xl border border-[#EAE6F5] overflow-hidden shadow-[0_16px_45px_-22px_rgba(20,17,34,0.14)]">
        <div className="p-6 sm:p-8 flex flex-col md:flex-row gap-7 items-start">
          <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-3xl overflow-hidden border border-[#EAE6F5] shrink-0 bg-[#F7F4FF]">
            <AvatarImg
              src={profile.avatarUrl}
              alt={profile.displayName}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex-1 space-y-4">
            <div>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#141122]">
                  {profile.displayName}
                </h2>
                <span className="font-mono-tabular text-lg font-semibold text-[#5B5675]">
                  {profile.age}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#5B5675] mt-1">
                <span>@{profile.username}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#7047EB] font-medium">
                  <ShieldCheck className="w-4 h-4" />
                  18+ Verified
                </span>
                <span aria-hidden="true">·</span>
                {profile.showLocation && profile.city ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {profile.city}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#8A84A3]">
                    <EyeOff className="w-3.5 h-3.5" />
                    Location hidden
                  </span>
                )}
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  {profile.discoverable ? 'Visible in Discover' : 'Paused from Discover'}
                </span>
              </div>
            </div>

            <p className="text-sm sm:text-base text-[#3F3A56] leading-relaxed">
              {profile.bio || 'Add a short bio so people can learn about your vibe.'}
            </p>

            {profile.vibePrompt && (
              <div className="p-4 rounded-2xl bg-[#F7F4FF]">
                <p className="text-[11px] font-semibold text-[#7047EB] mb-0.5">
                  Conversation Starter
                </p>
                <p className="text-sm font-medium text-[#141122]">
                  “{profile.vibePrompt}”
                </p>
              </div>
            )}

            <div>
              <p className="text-xs font-semibold text-[#5B5675] mb-2.5">Interests</p>
              <div className="flex flex-wrap gap-2">
                {profile.interests.map((item) => (
                  <span
                    key={item}
                    className="px-3 py-1.5 rounded-lg bg-[#FAFAFC] border border-[#EAE6F5] text-xs font-medium text-[#3F3A56]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Photo Gallery */}
        <div className="px-6 sm:px-8 pb-8 pt-4 border-t border-[#F4F1FA]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-bold text-[#141122]">
              Photo Gallery ({gallery.length}/6)
            </h3>
            <button
              type="button"
              onClick={onEditProfile}
              className="text-xs font-semibold text-[#7047EB] hover:underline cursor-pointer"
            >
              Manage Photos
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
            {gallery.map((url, idx) => (
              <button
                key={`${url}-${idx}`}
                type="button"
                onClick={() => setLightboxUrl(url)}
                className="aspect-[3/4] rounded-2xl overflow-hidden border border-[#EAE6F5] bg-[#F7F4FF] hover:opacity-95 transition-opacity cursor-pointer"
              >
                <AvatarImg
                  src={url}
                  alt={`${profile.displayName} gallery ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxUrl(null)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6"
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="absolute top-5 right-5 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
              aria-label="Close photo preview"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxUrl}
              alt="Full size preview"
              referrerPolicy="no-referrer"
              className="max-h-[85vh] max-w-full rounded-2xl object-contain"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
