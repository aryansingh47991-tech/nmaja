import { useState } from 'react';
import { User } from 'lucide-react';
import { isSafeMediaUrl } from '../lib/safety';

interface AvatarImgProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackInitials?: string;
}

export function AvatarImg({ src, alt, className = '', fallbackInitials }: AvatarImgProps) {
  const [errored, setErrored] = useState(false);
  const validSrc = src && isSafeMediaUrl(src) ? src : '';

  if (!validSrc || errored) {
    const initials =
      fallbackInitials ||
      alt
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join('');

    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#F1ECFF] via-[#E4DAFF] to-[#D4C3FF] text-[#7047EB] select-none ${className}`}
        aria-label={alt}
      >
        {initials ? (
          <span className="font-display font-bold tracking-tight text-sm">
            {initials}
          </span>
        ) : (
          <User className="w-5 h-5" />
        )}
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
}
