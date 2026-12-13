import { motion } from 'motion/react';
import { ArrowRight, HeartHandshake, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { WELCOME_HERO_IMAGE } from '../data/demoProfiles';
import { AvatarImg } from './AvatarImg';

interface WelcomeScreenProps {
  onGetStarted: () => void;
  onExplorePreview: () => void;
  onOpenAdmin: () => void;
}

export function WelcomeScreen({ onGetStarted, onExplorePreview, onOpenAdmin }: WelcomeScreenProps) {
  return (
    <div className="min-h-screen bg-white text-[#141122] flex flex-col">
      {/* Top Bar Contract: 3 zones */}
      <header className="border-b border-[#EAE6F5] bg-white/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-extrabold tracking-tight text-[#141122] whitespace-nowrap shrink-0"
          >
            VYBEMATE
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5B5675]">
            <a href="#features" className="hover:text-[#7047EB] transition-colors whitespace-nowrap shrink-0">
              Discovery
            </a>
            <a href="#mutual" className="hover:text-[#7047EB] transition-colors whitespace-nowrap shrink-0">
              Mutual Matching
            </a>
            <a href="#safety" className="hover:text-[#7047EB] transition-colors whitespace-nowrap shrink-0">
              Adult Safety
            </a>
            <button
              type="button"
              onClick={onExplorePreview}
              className="hover:text-[#7047EB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Live Preview
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onGetStarted}
              className="px-5 py-2.5 rounded-xl bg-[#7047EB] text-white text-sm font-semibold hover:bg-[#5E35D8] transition-colors shadow-[0_8px_20px_-6px_rgba(112,71,235,0.45)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      {/* Editorial Split Hero */}
      <main id="top" className="flex-1">
        <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 flex flex-col justify-center"
            >
              <p className="text-sm font-semibold text-[#7047EB] tracking-tight mb-4">
                18+ Verified Social Discovery · Mutual Connection Only
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-[#141122] leading-[1.08] [text-wrap:balance] mb-5">
                Find Your Vibe. Make Your Connection.
              </h1>
              <p className="text-base sm:text-lg text-[#5B5675] leading-relaxed max-w-xl mb-8">
                Meet intentional adults who share your creative interests, local culture, and everyday rhythm. Nobody messages until you both choose to connect.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 mb-8">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl bg-[#7047EB] text-white text-base font-semibold hover:bg-[#5E35D8] active:scale-[0.99] transition-all shadow-[0_14px_30px_-10px_rgba(112,71,235,0.5)] cursor-pointer whitespace-nowrap"
                >
                  Create Account or Sign In
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onExplorePreview}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#F1ECFF] text-[#4E2BC4] text-base font-semibold hover:bg-[#E7DFFF] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Explore Interactive Preview
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm text-[#5B5675] pt-4 border-t border-[#EAE6F5]">
                <span>Strict 18+ eligibility</span>
                <span aria-hidden="true">·</span>
                <span>Zero unsolicited messages</span>
                <span aria-hidden="true">·</span>
                <span>Private location controls</span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6"
            >
              <div className="relative h-full min-h-[340px] sm:min-h-[440px] rounded-3xl overflow-hidden border border-[#EAE6F5] shadow-[0_24px_60px_-20px_rgba(20,17,34,0.16)] bg-[#F7F4FF]">
                <AvatarImg
                  src={WELCOME_HERO_IMAGE}
                  alt="Two adults enjoying coffee and warm conversation in a sunlit lounge"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#141122]/75 via-[#141122]/15 to-transparent" />
                <div className="absolute bottom-6 left-6 right-6 text-white">
                  <p className="text-xs font-medium text-white/80 mb-1">
                    Curated Interest Discovery · Real-Time Private Chat
                  </p>
                  <p className="font-display text-lg sm:text-xl font-bold leading-snug">
                    “Conversations feel effortless when you already share three favorite things.”
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Three Core Pillars */}
        <section id="features" className="bg-[#FAFAFC] border-y border-[#EAE6F5] py-14 sm:py-16">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div id="mutual" className="bg-white rounded-3xl p-7 border border-[#EAE6F5]">
              <div className="w-11 h-11 rounded-2xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center mb-5">
                <HeartHandshake className="w-5 h-5" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#141122] mb-2">
                01. Mutual Matching Only
              </h2>
              <p className="text-sm text-[#5B5675] leading-relaxed">
                Swipe or tap through curated profiles. Private chat unlocks strictly when both verified adults express mutual interest.
              </p>
            </div>

            <div className="bg-white rounded-3xl p-7 border border-[#EAE6F5]">
              <div className="w-11 h-11 rounded-2xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center mb-5">
                <Sparkles className="w-5 h-5" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#141122] mb-2">
                02. Interest-Driven Vibes
              </h2>
              <p className="text-sm text-[#5B5675] leading-relaxed">
                Discovery automatically prioritizes people who overlap with your creative, culinary, music, and outdoor passions.
              </p>
            </div>

            <div id="safety" className="bg-white rounded-3xl p-7 border border-[#EAE6F5]">
              <div className="w-11 h-11 rounded-2xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center mb-5">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#141122] mb-2">
                03. Safety & Privacy First
              </h2>
              <p className="text-sm text-[#5B5675] leading-relaxed">
                Strict 18+ age certification, isolated private account records, instant blocking, reporting, and optional city visibility.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white py-8">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#8A84A3]">
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-[#7047EB]" />
            <span>VYBEMATE · Verified 18+ Social Community</span>
          </div>
          <div className="flex items-center gap-4">
            <span>Privacy-isolated profiles · Instant block & report safeguards</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="font-semibold text-[#5B5675] hover:text-[#7047EB] cursor-pointer"
            >
              Admin Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
