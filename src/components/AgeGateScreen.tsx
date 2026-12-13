import React, { useState } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, CalendarCheck, LogOut, ShieldAlert } from 'lucide-react';
import { calculateAgeFromBirthDate } from '../lib/safety';

interface AgeGateScreenProps {
  userEmail: string;
  onVerified: (data: { age: number; birthYear: number }) => void;
  onSignOut: () => void;
}

export function AgeGateScreen({ userEmail, onVerified, onSignOut }: AgeGateScreenProps) {
  const [birthDate, setBirthDate] = useState('');
  const [certified, setCertified] = useState(false);
  const [underageBlocked, setUnderageBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxDateObj = new Date();
  maxDateObj.setFullYear(maxDateObj.getFullYear() - 18);
  const maxEligibleHint = maxDateObj.getFullYear();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!birthDate) {
      setError('Please enter your date of birth.');
      return;
    }

    const result = calculateAgeFromBirthDate(birthDate);
    if (result.age < 18) {
      setUnderageBlocked(true);
      return;
    }

    if (!result.valid) {
      setError('Please enter a valid birth date (ages 18 to 100).');
      return;
    }

    if (!certified) {
      setError('Please confirm that you are 18+ and agree to our safety standards.');
      return;
    }

    onVerified({ age: result.age, birthYear: result.birthYear });
  };

  if (underageBlocked) {
    return (
      <div className="min-h-screen bg-[#FAFAFC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-rose-200 p-8 text-center shadow-[0_20px_50px_-20px_rgba(225,29,72,0.18)]">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-5">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#141122] mb-2">
            VYBEMATE is strictly 18+
          </h1>
          <p className="text-sm text-[#5B5675] leading-relaxed mb-6">
            Access is restricted exclusively to verified adults aged 18 and older. Based on the date entered, this account is not eligible to join VYBEMATE.
          </p>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full h-12 rounded-2xl bg-[#141122] text-white text-sm font-semibold hover:bg-[#272240] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFC] flex items-center justify-center p-5 py-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-lg w-full bg-white rounded-3xl border border-[#EAE6F5] p-7 sm:p-9 shadow-[0_20px_50px_-20px_rgba(112,71,235,0.16)]"
      >
        <div className="flex items-center justify-between mb-6">
          <span className="font-display text-lg font-extrabold tracking-tight text-[#7047EB]">
            VYBEMATE
          </span>
          <button
            type="button"
            onClick={onSignOut}
            className="text-xs font-medium text-[#5B5675] hover:text-[#141122] cursor-pointer"
          >
            Sign Out ({userEmail})
          </button>
        </div>

        <div className="w-12 h-12 rounded-2xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center mb-5">
          <CalendarCheck className="w-6 h-6" />
        </div>

        <h1 className="font-display text-2xl font-bold text-[#141122] mb-2">
          Verify 18+ Adult Eligibility
        </h1>
        <p className="text-sm text-[#5B5675] leading-relaxed mb-6">
          VYBEMATE is an adult-only community. Your exact birth date is stored privately and never displayed on your public profile—only your age is shown.
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="dob-input" className="block text-xs font-semibold text-[#3F3A56] mb-1.5">
              Date of birth (must be {maxEligibleHint} or earlier)
            </label>
            <input
              id="dob-input"
              type="date"
              required
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="w-full h-12 px-4 rounded-xl border border-[#EAE6F5] bg-[#FAFAFC] text-sm font-mono-tabular focus:outline-none focus:border-[#7047EB] focus:bg-white transition-colors"
            />
          </div>

          <label className="flex items-start gap-3 p-4 rounded-2xl bg-[#F7F4FF] border border-[#EAE6F5] cursor-pointer">
            <input
              type="checkbox"
              checked={certified}
              onChange={(e) => setCertified(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#7047EB] rounded cursor-pointer"
            />
            <span className="text-xs sm:text-sm text-[#3F3A56] leading-relaxed">
              I confirm that I am at least <strong>18 years old</strong>, the information provided is accurate, and I agree to uphold VYBEMATE&apos;s respectful conduct and zero-harassment rules.
            </span>
          </label>

          {error && (
            <div className="flex items-center gap-2 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full h-12 rounded-2xl bg-[#7047EB] text-white text-sm font-semibold hover:bg-[#5E35D8] transition-colors shadow-[0_10px_24px_-8px_rgba(112,71,235,0.5)] cursor-pointer"
          >
            Confirm 18+ Eligibility & Continue
          </button>
        </form>
      </motion.div>
    </div>
  );
}
