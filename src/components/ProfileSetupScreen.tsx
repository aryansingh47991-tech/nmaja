import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Camera,
  Check,
  Loader2,
  MapPin,
  Shield,
  Sparkles,
  Upload,
} from 'lucide-react';
import { ALL_INTERESTS, CURATED_PORTRAITS } from '../data/demoProfiles';
import { moderateContent, normalizeUsername, uploadImageAsset } from '../lib/safety';
import { checkUsernameAvailable, createCompleteProfile } from '../services/vybemateService';
import { PublicUserProfile, PrivateUserAccount, VALIDATION_LIMITS } from '../types/vybemate';
import { AvatarImg } from './AvatarImg';

interface ProfileSetupScreenProps {
  uid: string;
  email: string;
  initialDisplayName: string;
  verifiedAge: { age: number; birthYear: number };
  onComplete: (publicProfile: PublicUserProfile, privateAccount: PrivateUserAccount) => void;
}

export function ProfileSetupScreen({
  uid,
  email,
  initialDisplayName,
  verifiedAge,
  onComplete,
}: ProfileSetupScreenProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [displayName, setDisplayName] = useState(initialDisplayName || '');
  const [username, setUsername] = useState(
    normalizeUsername(initialDisplayName || email.split('@')[0] || 'vybemate_user')
  );
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);

  const [avatarUrl, setAvatarUrl] = useState(CURATED_PORTRAITS[0]);
  const [photos, setPhotos] = useState<string[]>([CURATED_PORTRAITS[0]]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [bio, setBio] = useState('');
  const [vibePrompt, setVibePrompt] = useState('');
  const [interests, setInterests] = useState<string[]>(['Specialty Coffee', 'Cinema', 'Design']);

  const [city, setCity] = useState('');
  const [showLocation, setShowLocation] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const clean = normalizeUsername(username);
    if (clean.length < VALIDATION_LIMITS.USERNAME_MIN) {
      setUsernameAvailable(false);
      return;
    }
    let cancelled = false;
    setCheckingUsername(true);
    const timer = setTimeout(async () => {
      try {
        const available = await checkUsernameAvailable(clean, uid);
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
  }, [username, uid]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const { url, usedFallback } = await uploadImageAsset(
        file,
        `users/${uid}/photos/avatar_${Date.now()}.jpg`
      );
      if (usedFallback || url.length > 2048) {
        // If Storage isn't enabled on this Firebase project yet, warn gently and allow curated portrait or Storage URL
        if (url.length <= 2048) {
          setAvatarUrl(url);
          setPhotos((prev) => [url, ...prev.filter((p) => p !== url)].slice(0, VALIDATION_LIMITS.MAX_PHOTOS));
        } else {
          setError(
            'Photo upload requires Firebase Storage rules enabled, or choose one of our studio portraits below.'
          );
        }
      } else {
        setAvatarUrl(url);
        setPhotos((prev) => [url, ...prev.filter((p) => p !== url)].slice(0, VALIDATION_LIMITS.MAX_PHOTOS));
      }
    } catch {
      setError('Could not process that image file. Try another JPEG or PNG.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const toggleInterest = (interest: string) => {
    setInterests((prev) => {
      if (prev.includes(interest)) {
        return prev.filter((i) => i !== interest);
      }
      if (prev.length >= VALIDATION_LIMITS.MAX_INTERESTS) return prev;
      return [...prev, interest];
    });
  };

  const handleNextStep = () => {
    setError(null);
    if (step === 1) {
      const modName = moderateContent(displayName);
      if (!modName.ok) {
        setError(modName.reason || 'Please adjust your display name.');
        return;
      }
      if (
        modName.cleaned.length < VALIDATION_LIMITS.DISPLAY_NAME_MIN ||
        modName.cleaned.length > VALIDATION_LIMITS.DISPLAY_NAME_MAX
      ) {
        setError('Display name must be between 2 and 40 characters.');
        return;
      }
      if (username.length < VALIDATION_LIMITS.USERNAME_MIN || usernameAvailable === false) {
        setError('Choose an available unique username (3–24 lowercase letters, numbers, or _).');
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      const modBio = moderateContent(bio);
      const modPrompt = moderateContent(vibePrompt);
      if (!modBio.ok || !modPrompt.ok) {
        setError(modBio.reason || modPrompt.reason || 'Please revise your bio text.');
        return;
      }
      if (interests.length < 2) {
        setError('Select at least 2 interests to power recommendations.');
        return;
      }
      setStep(3);
    }
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const modCity = moderateContent(city);
    if (!modCity.ok) {
      setError(modCity.reason || 'Invalid location text.');
      return;
    }

    setSubmitting(true);
    try {
      const { publicProfile, privateAccount } = await createCompleteProfile({
        uid,
        email,
        birthYear: verifiedAge.birthYear,
        age: verifiedAge.age,
        displayName,
        username,
        bio,
        vibePrompt,
        avatarUrl,
        photos: photos.length > 0 ? photos : [avatarUrl],
        interests,
        city: showLocation ? modCity.cleaned : '',
        showLocation,
      });
      onComplete(publicProfile, privateAccount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFC] px-5 py-10">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <span className="font-display text-lg font-extrabold tracking-tight text-[#7047EB]">
            VYBEMATE
          </span>
          <span className="text-xs font-medium text-[#5B5675] font-mono-tabular">
            Step {step} of 3
          </span>
        </div>

        {/* Clean Progress Bar */}
        <div className="h-1.5 bg-[#EAE6F5] rounded-full overflow-hidden mb-8">
          <div
            className="h-full bg-[#7047EB] transition-all duration-300"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>

        <motion.div
          key={step}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white rounded-3xl border border-[#EAE6F5] p-6 sm:p-9 shadow-[0_20px_50px_-20px_rgba(112,71,235,0.14)]"
        >
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#141122]">
                  Create your identity
                </h1>
                <p className="text-sm text-[#5B5675] mt-1">
                  Choose a photo, display name, and unique handle for your VYBEMATE profile.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div className="relative w-28 h-28 rounded-3xl overflow-hidden border border-[#EAE6F5] shrink-0 bg-[#F7F4FF]">
                  <AvatarImg
                    src={avatarUrl}
                    alt={displayName || 'Profile photo'}
                    className="w-full h-full object-cover"
                  />
                  {uploadingPhoto && (
                    <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                      <Loader2 className="w-5 h-5 animate-spin text-[#7047EB]" />
                    </div>
                  )}
                </div>

                <div className="flex-1 w-full space-y-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F1ECFF] text-[#4E2BC4] text-xs font-semibold hover:bg-[#E7DFFF] transition-colors cursor-pointer">
                    <Upload className="w-4 h-4" />
                    Upload Profile Photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoUpload}
                      className="sr-only"
                    />
                  </label>
                  <p className="text-xs text-[#8A84A3]">
                    Or select a starter portrait below (you can change photos anytime):
                  </p>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {CURATED_PORTRAITS.map((portrait, idx) => (
                      <button
                        key={portrait}
                        type="button"
                        onClick={() => {
                          setAvatarUrl(portrait);
                          setPhotos([portrait]);
                        }}
                        className={`w-11 h-11 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                          avatarUrl === portrait
                            ? 'border-[#7047EB] scale-105'
                            : 'border-transparent opacity-75 hover:opacity-100'
                        }`}
                        aria-label={`Starter portrait ${idx + 1}`}
                      >
                        <AvatarImg
                          src={portrait}
                          alt={`Starter portrait ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="setup-name" className="block text-xs font-semibold text-[#3F3A56] mb-1.5">
                    Display Name
                  </label>
                  <input
                    id="setup-name"
                    type="text"
                    maxLength={VALIDATION_LIMITS.DISPLAY_NAME_MAX}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Jordan Rivera"
                    className="w-full h-11 px-4 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB] focus:bg-white"
                  />
                </div>

                <div>
                  <label htmlFor="setup-username" className="block text-xs font-semibold text-[#3F3A56] mb-1.5">
                    Unique Username
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#8A84A3]">
                      @
                    </span>
                    <input
                      id="setup-username"
                      type="text"
                      maxLength={VALIDATION_LIMITS.USERNAME_MAX}
                      value={username}
                      onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                      placeholder="jordan_vibes"
                      className="w-full h-11 pl-8 pr-10 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB] focus:bg-white"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      {checkingUsername ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#8A84A3]" />
                      ) : usernameAvailable === true ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : null}
                    </div>
                  </div>
                  <p className="text-[11px] mt-1 text-[#8A84A3]">
                    {username.length < 3
                      ? 'Minimum 3 lowercase letters, numbers, or underscores.'
                      : usernameAvailable === true
                        ? 'Username is available.'
                        : usernameAvailable === false
                          ? 'Username is already taken.'
                          : 'Checking availability...'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#141122]">
                  Share your vibe & interests
                </h1>
                <p className="text-sm text-[#5B5675] mt-1">
                  Tell potential matches what energizes you and pick up to 10 interests.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="setup-bio" className="text-xs font-semibold text-[#3F3A56]">
                    Bio
                  </label>
                  <span className="text-[11px] text-[#8A84A3] font-mono-tabular">
                    {bio.length}/{VALIDATION_LIMITS.BIO_MAX}
                  </span>
                </div>
                <textarea
                  id="setup-bio"
                  rows={3}
                  maxLength={VALIDATION_LIMITS.BIO_MAX}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Weekend espresso walks, film photography, and discovering live acoustic sets..."
                  className="w-full p-3.5 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB] focus:bg-white resize-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="setup-prompt" className="text-xs font-semibold text-[#3F3A56]">
                    Conversation starter prompt (optional)
                  </label>
                  <span className="text-[11px] text-[#8A84A3] font-mono-tabular">
                    {vibePrompt.length}/{VALIDATION_LIMITS.VIBE_PROMPT_MAX}
                  </span>
                </div>
                <input
                  id="setup-prompt"
                  type="text"
                  maxLength={VALIDATION_LIMITS.VIBE_PROMPT_MAX}
                  value={vibePrompt}
                  onChange={(e) => setVibePrompt(e.target.value)}
                  placeholder="My ideal Sunday morning looks like..."
                  className="w-full h-11 px-4 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB] focus:bg-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-semibold text-[#3F3A56]">
                    Interests (pick 2–10)
                  </span>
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
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                          selected
                            ? 'bg-[#7047EB] text-white border-[#7047EB]'
                            : 'bg-[#FAFAFC] text-[#3F3A56] border-[#EAE6F5] hover:border-[#C7B7FA]'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <form id="finish-profile-form" onSubmit={handleFinish} className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#141122]">
                  Location & privacy
                </h1>
                <p className="text-sm text-[#5B5675] mt-1">
                  You control whether your city appears on your discovery card.
                </p>
              </div>

              <div>
                <label htmlFor="setup-city" className="block text-xs font-semibold text-[#3F3A56] mb-1.5">
                  City or neighborhood (optional)
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#8A84A3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="setup-city"
                    type="text"
                    maxLength={VALIDATION_LIMITS.CITY_MAX}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. San Francisco"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm focus:outline-none focus:border-[#7047EB] focus:bg-white"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#FAFAFC] border border-[#EAE6F5] cursor-pointer">
                <div>
                  <p className="text-sm font-semibold text-[#141122]">
                    Show city on discovery profile
                  </p>
                  <p className="text-xs text-[#5B5675] mt-0.5">
                    When turned off, your location stays completely hidden from other members.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={showLocation}
                  onChange={(e) => setShowLocation(e.target.checked)}
                  className="w-5 h-5 accent-[#7047EB] cursor-pointer"
                />
              </label>

              <div className="p-4 rounded-2xl bg-[#F1ECFF] flex items-start gap-3">
                <Shield className="w-5 h-5 text-[#7047EB] shrink-0 mt-0.5" />
                <div className="text-xs text-[#3F3A56] leading-relaxed">
                  Your email address and exact birth year are isolated in your private account record. Verified age: <strong>{verifiedAge.age}</strong>.
                </div>
              </div>
            </form>
          )}

          {error && (
            <div className="mt-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="mt-8 flex items-center justify-between gap-4">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep((s) => (s === 3 ? 2 : 1));
                }}
                className="px-5 py-3 rounded-xl border border-[#EAE6F5] text-sm font-semibold text-[#5B5675] hover:text-[#141122] cursor-pointer"
              >
                Back
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 text-xs text-[#8A84A3]">
                <Camera className="w-4 h-4 text-[#7047EB]" />
                <span>Add up to 6 photos after setup</span>
              </div>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="px-7 py-3 rounded-2xl bg-[#7047EB] text-white text-sm font-semibold hover:bg-[#5E35D8] transition-colors cursor-pointer"
              >
                Continue
              </button>
            ) : (
              <button
                type="submit"
                form="finish-profile-form"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-7 py-3 rounded-2xl bg-[#7047EB] text-white text-sm font-semibold hover:bg-[#5E35D8] transition-colors shadow-[0_10px_24px_-8px_rgba(112,71,235,0.5)] cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                Launch VYBEMATE Profile
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
