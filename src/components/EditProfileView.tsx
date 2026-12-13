import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Loader2,
  MapPin,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { ALL_INTERESTS, CURATED_PORTRAITS } from '../data/demoProfiles';
import { moderateContent, normalizeUsername, uploadImageAsset } from '../lib/safety';
import { checkUsernameAvailable } from '../services/vybemateService';
import { PublicUserProfile, VALIDATION_LIMITS } from '../types/vybemate';
import { AvatarImg } from './AvatarImg';

interface EditProfileViewProps {
  profile: PublicUserProfile;
  isPreviewMode: boolean;
  onCancel: () => void;
  onSave: (updates: {
    displayName: string;
    username: string;
    bio: string;
    vibePrompt: string;
    avatarUrl: string;
    photos: string[];
    interests: string[];
    city: string;
    showLocation: boolean;
    discoverable: boolean;
  }) => Promise<void>;
}

export function EditProfileView({
  profile,
  isPreviewMode,
  onCancel,
  onSave,
}: EditProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(true);
  const [checkingUsername, setCheckingUsername] = useState(false);

  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [photos, setPhotos] = useState<string[]>(
    profile.photos?.length ? profile.photos : [profile.avatarUrl]
  );
  const [bio, setBio] = useState(profile.bio);
  const [vibePrompt, setVibePrompt] = useState(profile.vibePrompt);
  const [interests, setInterests] = useState<string[]>(profile.interests);
  const [city, setCity] = useState(profile.city);
  const [showLocation, setShowLocation] = useState(profile.showLocation);
  const [discoverable, setDiscoverable] = useState(profile.discoverable);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const clean = normalizeUsername(username);
    if (clean === profile.username) {
      setUsernameAvailable(true);
      return;
    }
    if (clean.length < VALIDATION_LIMITS.USERNAME_MIN) {
      setUsernameAvailable(false);
      return;
    }
    if (isPreviewMode) {
      setUsernameAvailable(true);
      return;
    }
    let cancelled = false;
    setCheckingUsername(true);
    const timer = setTimeout(async () => {
      try {
        const available = await checkUsernameAvailable(clean, profile.uid);
        if (!cancelled) setUsernameAvailable(available);
      } catch {
        if (!cancelled) setUsernameAvailable(null);
      } finally {
        if (!cancelled) setCheckingUsername(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, profile.username, profile.uid, isPreviewMode]);

  const handleAddPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (photos.length >= VALIDATION_LIMITS.MAX_PHOTOS) {
      setError(`Maximum ${VALIDATION_LIMITS.MAX_PHOTOS} photos allowed.`);
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const { url } = await uploadImageAsset(
        file,
        `users/${profile.uid}/photos/photo_${Date.now()}.jpg`
      );
      if (url.length > 2048 && !isPreviewMode) {
        setError(
          'Storage upload was unavailable on this project. You can pick any studio portrait below or enable Firebase Storage.'
        );
      } else {
        setPhotos((prev) => [...prev, url].slice(0, VALIDATION_LIMITS.MAX_PHOTOS));
      }
    } catch {
      setError('Unable to read image file.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const toggleInterest = (item: string) => {
    setInterests((prev) => {
      if (prev.includes(item)) return prev.filter((x) => x !== item);
      if (prev.length >= VALIDATION_LIMITS.MAX_INTERESTS) return prev;
      return [...prev, item];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const modName = moderateContent(displayName);
    const modBio = moderateContent(bio);
    const modPrompt = moderateContent(vibePrompt);
    const modCity = moderateContent(city);

    if (!modName.ok || !modBio.ok || !modPrompt.ok || !modCity.ok) {
      setError(
        modName.reason ||
          modBio.reason ||
          modPrompt.reason ||
          modCity.reason ||
          'Content flagged by moderation.'
      );
      return;
    }

    if (modName.cleaned.length < VALIDATION_LIMITS.DISPLAY_NAME_MIN) {
      setError('Display name must be at least 2 characters.');
      return;
    }
    if (username.length < VALIDATION_LIMITS.USERNAME_MIN || usernameAvailable === false) {
      setError('Choose a valid, available username.');
      return;
    }
    if (interests.length < 2) {
      setError('Select at least 2 interests.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        displayName: modName.cleaned,
        username,
        bio: modBio.cleaned,
        vibePrompt: modPrompt.cleaned,
        avatarUrl,
        photos: photos.length > 0 ? photos : [avatarUrl],
        interests,
        city: modCity.cleaned,
        showLocation,
        discoverable,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile updates.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#5B5675] hover:text-[#141122] cursor-pointer min-h-[44px]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Profile
        </button>
        <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#141122]">
          Edit Profile
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-[#EAE6F5] p-6 sm:p-8 space-y-7 shadow-[0_16px_45px_-22px_rgba(20,17,34,0.12)]"
      >
        {/* Photo Gallery Manager */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#141122]">
                Profile & Gallery Photos
              </h2>
              <p className="text-xs text-[#5B5675]">
                Tap the star on any photo to set it as your primary profile picture.
              </p>
            </div>
            <span className="text-xs font-semibold text-[#7047EB] font-mono-tabular">
              {photos.length}/{VALIDATION_LIMITS.MAX_PHOTOS}
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
            {photos.map((url, idx) => {
              const isPrimary = avatarUrl === url;
              return (
                <div
                  key={`${url}-${idx}`}
                  className={`relative aspect-[3/4] rounded-2xl overflow-hidden border-2 ${
                    isPrimary ? 'border-[#7047EB]' : 'border-[#EAE6F5]'
                  }`}
                >
                  <AvatarImg src={url} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setAvatarUrl(url)}
                    className={`absolute top-1.5 left-1.5 w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                      isPrimary ? 'bg-[#7047EB] text-white' : 'bg-black/45 text-white hover:bg-black/65'
                    }`}
                    aria-label="Set as profile picture"
                    title="Set as primary"
                  >
                    <Star className={`w-3.5 h-3.5 ${isPrimary ? 'fill-current' : ''}`} />
                  </button>
                  {photos.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const remaining = photos.filter((_, i) => i !== idx);
                        setPhotos(remaining);
                        if (isPrimary && remaining[0]) setAvatarUrl(remaining[0]);
                      }}
                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-lg bg-black/45 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Remove photo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}

            {photos.length < VALIDATION_LIMITS.MAX_PHOTOS && (
              <label className="aspect-[3/4] rounded-2xl border-2 border-dashed border-[#D7C9FF] bg-[#F7F4FF] hover:bg-[#EFE8FF] flex flex-col items-center justify-center gap-1 text-[#7047EB] cursor-pointer transition-colors">
                {uploading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Plus className="w-5 h-5" />
                )}
                <span className="text-[11px] font-semibold">Add Photo</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAddPhoto}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-[#8A84A3]">Quick add studio photo:</span>
            {CURATED_PORTRAITS.map((p, i) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  if (!photos.includes(p) && photos.length < VALIDATION_LIMITS.MAX_PHOTOS) {
                    setPhotos((prev) => [...prev, p]);
                  }
                }}
                className="w-8 h-8 rounded-lg overflow-hidden border border-[#EAE6F5] hover:border-[#7047EB] cursor-pointer"
                aria-label={`Add studio portrait ${i + 1}`}
              >
                <AvatarImg src={p} alt={`Studio ${i + 1}`} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        {/* Identity Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="edit-name" className="block text-xs font-semibold text-[#3F3A56] mb-1.5">
              Display Name
            </label>
            <input
              id="edit-name"
              type="text"
              maxLength={VALIDATION_LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-11 px-4 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB] focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="edit-username" className="block text-xs font-semibold text-[#3F3A56] mb-1.5">
              Unique Username
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#8A84A3]">
                @
              </span>
              <input
                id="edit-username"
                type="text"
                maxLength={VALIDATION_LIMITS.USERNAME_MAX}
                value={username}
                onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                className="w-full h-11 pl-8 pr-10 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB] focus:bg-white"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                {checkingUsername ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#8A84A3]" />
                ) : usernameAvailable ? (
                  <Check className="w-4 h-4 text-emerald-600" />
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="edit-bio" className="text-xs font-semibold text-[#3F3A56]">
              Bio
            </label>
            <span className="text-[11px] text-[#8A84A3] font-mono-tabular">
              {bio.length}/{VALIDATION_LIMITS.BIO_MAX}
            </span>
          </div>
          <textarea
            id="edit-bio"
            rows={3}
            maxLength={VALIDATION_LIMITS.BIO_MAX}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full p-3.5 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB] focus:bg-white resize-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="edit-prompt" className="text-xs font-semibold text-[#3F3A56]">
              Conversation Starter Prompt
            </label>
            <span className="text-[11px] text-[#8A84A3] font-mono-tabular">
              {vibePrompt.length}/{VALIDATION_LIMITS.VIBE_PROMPT_MAX}
            </span>
          </div>
          <input
            id="edit-prompt"
            type="text"
            maxLength={VALIDATION_LIMITS.VIBE_PROMPT_MAX}
            value={vibePrompt}
            onChange={(e) => setVibePrompt(e.target.value)}
            className="w-full h-11 px-4 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB] focus:bg-white"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-semibold text-[#3F3A56]">Interests</span>
            <span className="text-xs font-semibold text-[#7047EB] font-mono-tabular">
              {interests.length}/{VALIDATION_LIMITS.MAX_INTERESTS}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {ALL_INTERESTS.map((item) => {
              const selected = interests.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleInterest(item)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#7047EB] text-white border-[#7047EB]'
                      : 'bg-[#FAFAFC] text-[#3F3A56] border-[#EAE6F5]'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        {/* Location & Visibility */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#F4F1FA]">
          <div>
            <label htmlFor="edit-city" className="block text-xs font-semibold text-[#3F3A56] mb-1.5">
              Optional City
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-[#8A84A3] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="edit-city"
                type="text"
                maxLength={VALIDATION_LIMITS.CITY_MAX}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="San Francisco"
                className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB] focus:bg-white"
              />
            </div>
          </div>

          <div className="flex flex-col justify-center gap-2.5 pt-2">
            <label className="flex items-center gap-2.5 text-xs font-semibold text-[#3F3A56] cursor-pointer">
              <input
                type="checkbox"
                checked={showLocation}
                onChange={(e) => setShowLocation(e.target.checked)}
                className="w-4 h-4 accent-[#7047EB]"
              />
              Show city on profile
            </label>
            <label className="flex items-center gap-2.5 text-xs font-semibold text-[#3F3A56] cursor-pointer">
              <input
                type="checkbox"
                checked={discoverable}
                onChange={(e) => setDiscoverable(e.target.checked)}
                className="w-4 h-4 accent-[#7047EB]"
              />
              Appear in Discovery
            </label>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-3 rounded-xl border border-[#EAE6F5] text-sm font-semibold text-[#5B5675] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-7 py-3 rounded-xl bg-[#7047EB] text-white text-sm font-semibold hover:bg-[#5E35D8] transition-colors cursor-pointer disabled:opacity-60 inline-flex items-center gap-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Profile
          </button>
        </div>
      </form>
    </div>
  );
}
