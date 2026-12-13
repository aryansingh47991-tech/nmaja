import { useState } from 'react';
import { motion } from 'motion/react';
import { Heart, MapPin, Sparkles, X } from 'lucide-react';
import { PublicUserProfile } from '../types/vybemate';
import { AvatarImg } from './AvatarImg';

interface LikesViewProps {
  incomingLikes: PublicUserProfile[];
  sentLikes: PublicUserProfile[];
  loading: boolean;
  onLikeBack: (profile: PublicUserProfile) => void;
  onPassIncoming: (profile: PublicUserProfile) => void;
  onGoDiscover: () => void;
}

export function LikesView({
  incomingLikes,
  sentLikes,
  loading,
  onLikeBack,
  onPassIncoming,
  onGoDiscover,
}: LikesViewProps) {
  const [tab, setTab] = useState<'incoming' | 'sent'>('incoming');
  const activeList = tab === 'incoming' ? incomingLikes : sentLikes;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#141122]">
            Likes
          </h1>
          <p className="text-sm text-[#5B5675] mt-0.5">
            Like back to create an instant mutual match and start chatting.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-[#F7F4FF] rounded-xl border border-[#EAE6F5] self-start">
          <button
            type="button"
            onClick={() => setTab('incoming')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              tab === 'incoming'
                ? 'bg-white text-[#141122] shadow-xs'
                : 'text-[#5B5675] hover:text-[#141122]'
            }`}
          >
            Liked You ({incomingLikes.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('sent')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              tab === 'sent'
                ? 'bg-white text-[#141122] shadow-xs'
                : 'text-[#5B5675] hover:text-[#141122]'
            }`}
          >
            Sent Likes ({sentLikes.length})
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-80 rounded-3xl bg-[#FAFAFC] border border-[#EAE6F5] animate-pulse"
            />
          ))}
        </div>
      ) : activeList.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#EAE6F5] p-10 text-center max-w-lg mx-auto my-8">
          <div className="w-12 h-12 rounded-2xl bg-[#F1ECFF] text-[#7047EB] flex items-center justify-center mx-auto mb-4">
            <Sparkles className="w-5 h-5" />
          </div>
          <h2 className="font-display text-lg font-bold text-[#141122] mb-1.5">
            {tab === 'incoming' ? 'No pending likes right now' : 'No sent likes yet'}
          </h2>
          <p className="text-sm text-[#5B5675] mb-6 leading-relaxed">
            {tab === 'incoming'
              ? 'Keep exploring Discovery—when someone likes your profile, they appear right here.'
              : 'Profiles you like in Discovery show up here until they match back.'}
          </p>
          <button
            type="button"
            onClick={onGoDiscover}
            className="px-6 py-3 rounded-xl bg-[#7047EB] text-white text-sm font-semibold hover:bg-[#5E35D8] cursor-pointer"
          >
            Go to Discover
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {activeList.map((person, index) => (
            <motion.div
              key={person.uid}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: index * 0.04 }}
              className="bg-white rounded-3xl border border-[#EAE6F5] overflow-hidden flex flex-col shadow-[0_10px_30px_-18px_rgba(20,17,34,0.14)]"
            >
              <div className="relative aspect-[4/3] bg-[#F7F4FF] overflow-hidden">
                <AvatarImg
                  src={person.avatarUrl}
                  alt={person.displayName}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 z-10">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/90 backdrop-blur-md text-[#141122] text-[11px] font-semibold">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        person.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                    />
                    {person.isOnline ? 'Online' : 'Offline'}
                  </span>
                </div>
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#141122]/80 to-transparent" />
                <div className="absolute bottom-3.5 left-4 right-4 text-white">
                  <div className="flex items-baseline gap-2">
                    <h3 className="font-display text-lg font-bold">
                      {person.displayName}
                    </h3>
                    <span className="font-mono-tabular text-sm text-white/90">
                      {person.age}
                    </span>
                  </div>
                  <p className="text-xs text-white/80 flex items-center gap-1.5">
                    <span>@{person.username}</span>
                    {person.showLocation && person.city && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-0.5">
                          <MapPin className="w-3 h-3" />
                          {person.city}
                        </span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <p className="text-xs sm:text-sm text-[#5B5675] line-clamp-2 leading-relaxed">
                  {person.bio}
                </p>

                {tab === 'incoming' ? (
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onPassIncoming(person)}
                      className="h-11 px-4 rounded-xl border border-[#EAE6F5] text-[#5B5675] hover:text-rose-600 hover:border-rose-200 flex items-center justify-center cursor-pointer"
                      aria-label={`Pass on ${person.displayName}`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onLikeBack(person)}
                      className="flex-1 h-11 rounded-xl bg-[#7047EB] text-white text-xs font-semibold hover:bg-[#5E35D8] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Heart className="w-4 h-4 fill-current" />
                      Like Back & Match
                    </button>
                  </div>
                ) : (
                  <p className="text-xs font-medium text-[#7047EB]">
                    Waiting for {person.displayName.split(' ')[0]} to like back
                  </p>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
