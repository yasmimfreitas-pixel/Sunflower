import React, { useState } from 'react';

export type GhostVariant =
  | 'daisy'
  | 'excellent'
  | 'good'
  | 'normal'
  | 'low'
  | 'overloaded'
  | 'agora'
  | 'calendar'
  | 'shift'
  | 'study'
  | 'reading'
  | 'mood'
  | 'brain'
  | 'pill'
  | 'water'
  | 'food'
  | 'sleep'
  | 'gym'
  | 'sparkle';

interface CuteGhostIconProps {
  variant?: GhostVariant;
  className?: string;
}

/**
 * Custom cute ghost SVGs inspired by Yasmim's drawing:
 * white ghost silhouette, soft ink outline, rosy baby-pink cheeks,
 * baby-blue accents, and the signature tiny yellow daisy over one eye.
 */
export const CuteGhostIcon: React.FC<CuteGhostIconProps> = ({
  variant = 'daisy',
  className = 'w-6 h-6',
}) => {
  const ink = '#1F2430';
  const pink = '#F6B8CA';
  const blue = '#9ED5F0';
  const yellow = '#F3D26B';

  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle baby-blue halo / cloud base for certain variants */}
      {(variant === 'daisy' || variant === 'agora' || variant === 'low' || variant === 'overloaded') && (
        <path
          d="M5 29.5C8.5 27.5 13 28 18 29C23 30 27.5 28 31 29.5C29.5 32.5 24 33.5 18 33.5C12 33.5 6.5 32.5 5 29.5Z"
          fill={blue}
          opacity="0.85"
        />
      )}

      {/* Main Ghost Body (White, rounded dome with soft scalloped hem) */}
      <path
        d="M9.5 27.5C9.5 15.8 12.2 8 18 8C23.8 8 26.5 15.8 26.5 27.5C26.5 28.8 25.1 29.3 24 28.6C23 28 22.1 28 21.1 28.7C20.1 29.4 19 29.4 18 28.7C17 28 15.9 28 14.9 28.7C13.9 29.4 13 29.4 12 28.6C10.9 29.3 9.5 28.8 9.5 27.5Z"
        fill="#FFFFFF"
        stroke={ink}
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Rosy baby-pink cheeks */}
      <circle cx="13.2" cy="20.4" r="1.5" fill={pink} />
      <circle cx="22.8" cy="20.4" r="1.5" fill={pink} />

      {/* Eyes & Expressions by variant */}
      {variant === 'daisy' && (
        <>
          {/* Right dot eye */}
          <circle cx="21.5" cy="17.2" r="1.35" fill={ink} />
          {/* Tiny yellow daisy over left eye (signature drawing detail) */}
          <g transform="translate(14.5 17.2)">
            <circle cx="0" cy="-2.2" r="1.15" fill={yellow} stroke={ink} strokeWidth="0.7" />
            <circle cx="2" cy="-0.8" r="1.15" fill={yellow} stroke={ink} strokeWidth="0.7" />
            <circle cx="1.2" cy="1.8" r="1.15" fill={yellow} stroke={ink} strokeWidth="0.7" />
            <circle cx="-1.2" cy="1.8" r="1.15" fill={yellow} stroke={ink} strokeWidth="0.7" />
            <circle cx="-2" cy="-0.8" r="1.15" fill={yellow} stroke={ink} strokeWidth="0.7" />
            <circle cx="0" cy="0" r="1.1" fill="#8C6239" />
          </g>
        </>
      )}

      {variant === 'excellent' && (
        <>
          <path d="M13 17.5C13.5 16 15.2 16 15.7 17.5" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M20.3 17.5C20.8 16 22.5 16 23 17.5" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M16.2 20.5C17 21.6 19 21.6 19.8 20.5" stroke={ink} strokeWidth="1.4" strokeLinecap="round" />
          {/* Little floating heart/star */}
          <path d="M28.5 11.5L29.2 13L30.8 13.7L29.2 14.4L28.5 16L27.8 14.4L26.2 13.7L27.8 13L28.5 11.5Z" fill={pink} stroke={ink} strokeWidth="0.9" strokeLinejoin="round" />
        </>
      )}

      {variant === 'good' && (
        <>
          <circle cx="14.7" cy="17.2" r="1.25" fill={ink} />
          <circle cx="21.3" cy="17.2" r="1.25" fill={ink} />
          <path d="M16.4 20.3C17.2 21.2 18.8 21.2 19.6 20.3" stroke={ink} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}

      {variant === 'normal' && (
        <>
          <circle cx="14.7" cy="17.2" r="1.2" fill={ink} />
          <circle cx="21.3" cy="17.2" r="1.2" fill={ink} />
          <path d="M16.7 20.6H19.3" stroke={ink} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}

      {variant === 'low' && (
        <>
          <path d="M13.2 17.3C14 18.3 15.4 18.3 16.1 17.3" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M19.9 17.3C20.6 18.3 22 18.3 22.8 17.3" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M27 10.5H29.5L27 13H29.5" stroke={ink} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {variant === 'overloaded' && (
        <>
          {/* Cozy spiral / cloud blanket hug */}
          <circle cx="14.7" cy="17.2" r="1.15" fill={ink} />
          <circle cx="21.3" cy="17.2" r="1.15" fill={ink} />
          <path d="M16.5 20.7C17.2 20.1 18.8 20.1 19.5 20.7" stroke={ink} strokeWidth="1.35" strokeLinecap="round" />
          <path
            d="M7.5 11.5C7.5 9.8 9 8.7 10.6 9C11.2 7.5 13 7 14.3 8C15.5 7.4 17 8.4 17 9.8C17 11.3 15.8 12.2 14.2 12.2H9.6C8.3 12.2 7.5 11.9 7.5 11.5Z"
            fill={blue}
            stroke={ink}
            strokeWidth="1.1"
          />
        </>
      )}

      {variant === 'agora' && (
        <>
          <circle cx="21.2" cy="17.2" r="1.3" fill={ink} />
          <g transform="translate(14.5 17.2)">
            <circle cx="0" cy="-2" r="1.05" fill={yellow} stroke={ink} strokeWidth="0.65" />
            <circle cx="1.9" cy="-0.6" r="1.05" fill={yellow} stroke={ink} strokeWidth="0.65" />
            <circle cx="1.1" cy="1.6" r="1.05" fill={yellow} stroke={ink} strokeWidth="0.65" />
            <circle cx="-1.1" cy="1.6" r="1.05" fill={yellow} stroke={ink} strokeWidth="0.65" />
            <circle cx="-1.9" cy="-0.6" r="1.05" fill={yellow} stroke={ink} strokeWidth="0.65" />
            <circle cx="0" cy="0" r="0.95" fill="#8C6239" />
          </g>
        </>
      )}

      {variant === 'calendar' && (
        <>
          <circle cx="14.8" cy="17" r="1.2" fill={ink} />
          <circle cx="21.2" cy="17" r="1.2" fill={ink} />
          <path d="M16.6 20C17.4 20.8 18.6 20.8 19.4 20" stroke={ink} strokeWidth="1.3" strokeLinecap="round" />
          {/* Little baby-blue cloud floating above */}
          <path
            d="M23.5 9.2C23.5 7.9 24.6 7 25.9 7.2C26.5 6 28.2 5.9 29.1 6.8C30.4 6.7 31.3 7.8 31.1 9C31 9.9 30.1 10.4 29.1 10.4H24.9C24 10.4 23.5 9.9 23.5 9.2Z"
            fill={blue}
            stroke={ink}
            strokeWidth="1.1"
          />
        </>
      )}

      {variant === 'shift' && (
        <>
          <circle cx="14.8" cy="16.8" r="1.2" fill={ink} />
          <circle cx="21.2" cy="16.8" r="1.2" fill={ink} />
          {/* Cute tiny nurse/doctor headband or stethoscope badge */}
          <rect x="15.2" y="7.2" width="5.6" height="3.6" rx="1" fill={pink} stroke={ink} strokeWidth="1.1" />
          <path d="M18 8.1V9.9M17.1 9H18.9" stroke={ink} strokeWidth="1.1" strokeLinecap="round" />
          <path d="M14 23.8C15.8 25.5 20.2 25.5 22 23.8" stroke={blue} strokeWidth="2" strokeLinecap="round" />
        </>
      )}

      {variant === 'study' && (
        <>
          <circle cx="14.8" cy="16.4" r="1.2" fill={ink} />
          <circle cx="21.2" cy="16.4" r="1.2" fill={ink} />
          {/* Tiny open book in front */}
          <path
            d="M11.5 22.5L18 24L24.5 22.5V27.8L18 29.2L11.5 27.8V22.5Z"
            fill={blue}
            stroke={ink}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M18 24V29.2" stroke={ink} strokeWidth="1.1" />
        </>
      )}

      {variant === 'reading' && (
        <>
          {/* Cute round reading glasses */}
          <circle cx="14.6" cy="17" r="2.6" fill="none" stroke={ink} strokeWidth="1.2" />
          <circle cx="21.4" cy="17" r="2.6" fill="none" stroke={ink} strokeWidth="1.2" />
          <line x1="17.2" y1="17" x2="18.8" y2="17" stroke={ink} strokeWidth="1.2" />
          <circle cx="14.6" cy="17" r="1" fill={ink} />
          <circle cx="21.4" cy="17" r="1" fill={ink} />
          {/* Tiny baby-pink storybook with baby-blue bookmark */}
          <rect
            x="12.5"
            y="22.4"
            width="11"
            height="6.2"
            rx="1.2"
            fill={pink}
            stroke={ink}
            strokeWidth="1.15"
          />
          <line x1="18" y1="22.4" x2="18" y2="28.6" stroke={ink} strokeWidth="1" />
          <path d="M20.5 22.4V26.4L21.5 25.5L22.5 26.4V22.4" fill={blue} stroke={ink} strokeWidth="0.85" />
        </>
      )}

      {variant === 'mood' && (
        <>
          <circle cx="14.8" cy="17.2" r="1.2" fill={ink} />
          <circle cx="21.2" cy="17.2" r="1.2" fill={ink} />
          <path d="M16.4 20.3C17.2 21.1 18.8 21.1 19.6 20.3" stroke={ink} strokeWidth="1.35" strokeLinecap="round" />
          {/* Tiny pink heart above */}
          <path
            d="M18 6.8C17.3 5.7 15.6 5.9 15.4 7.1C15.2 8.4 18 10.2 18 10.2C18 10.2 20.8 8.4 20.6 7.1C20.4 5.9 18.7 5.7 18 6.8Z"
            fill={pink}
            stroke={ink}
            strokeWidth="1"
          />
        </>
      )}

      {variant === 'brain' && (
        <>
          <circle cx="14.8" cy="17.2" r="1.2" fill={ink} />
          <circle cx="21.2" cy="17.2" r="1.2" fill={ink} />
          <path d="M16.5 20.4C17.3 21.1 18.7 21.1 19.5 20.4" stroke={ink} strokeWidth="1.3" strokeLinecap="round" />
          {/* Plus thought */}
          <circle cx="27.5" cy="9.5" r="4" fill={pink} stroke={ink} strokeWidth="1.1" />
          <path d="M27.5 7.8V11.2M25.8 9.5H29.2" stroke={ink} strokeWidth="1.3" strokeLinecap="round" />
        </>
      )}

      {variant === 'pill' && (
        <>
          <circle cx="14.8" cy="17" r="1.2" fill={ink} />
          <circle cx="21.2" cy="17" r="1.2" fill={ink} />
          <rect x="14.5" y="21.5" width="7" height="3.2" rx="1.6" fill={pink} stroke={ink} strokeWidth="1.1" />
          <line x1="18" y1="21.5" x2="18" y2="24.7" stroke={ink} strokeWidth="1" />
        </>
      )}

      {variant === 'water' && (
        <>
          <circle cx="14.8" cy="17" r="1.2" fill={ink} />
          <circle cx="21.2" cy="17" r="1.2" fill={ink} />
          {/* Cute droplet */}
          <path
            d="M27.5 11.5C27.5 11.5 30 14.5 30 16.2C30 17.6 28.9 18.7 27.5 18.7C26.1 18.7 25 17.6 25 16.2C25 14.5 27.5 11.5 27.5 11.5Z"
            fill={blue}
            stroke={ink}
            strokeWidth="1.1"
          />
        </>
      )}

      {variant === 'food' && (
        <>
          <path d="M13.4 17.2C13.9 16 15.3 16 15.8 17.2" stroke={ink} strokeWidth="1.45" strokeLinecap="round" />
          <path d="M20.2 17.2C20.7 16 22.1 16 22.6 17.2" stroke={ink} strokeWidth="1.45" strokeLinecap="round" />
          <circle cx="18" cy="23.5" r="2.6" fill={pink} stroke={ink} strokeWidth="1.1" />
        </>
      )}

      {variant === 'sleep' && (
        <>
          <path d="M13.2 17.5C14 18.4 15.3 18.4 16 17.5" stroke={ink} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M20 17.5C20.7 18.4 22 18.4 22.8 17.5" stroke={ink} strokeWidth="1.4" strokeLinecap="round" />
          <path
            d="M27.5 9.5C26 9.8 25.2 11.4 25.9 12.9C26.6 14.3 28.5 14.8 29.8 13.8C28.4 14 27.3 12.9 27.3 11.5C27.3 10.7 27.4 10 27.5 9.5Z"
            fill={yellow}
            stroke={ink}
            strokeWidth="1"
          />
        </>
      )}

      {variant === 'gym' && (
        <>
          {/* Cute baby-pink sporty headband */}
          <path
            d="M11 13.8C13.5 12.6 22.5 12.6 25 13.8"
            stroke={pink}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="14.8" cy="17.2" r="1.2" fill={ink} />
          <circle cx="21.2" cy="17.2" r="1.2" fill={ink} />
          <path d="M16.4 20.2C17.2 21 18.8 21 19.6 20.2" stroke={ink} strokeWidth="1.3" strokeLinecap="round" />
          {/* Tiny baby-blue dumbbell */}
          <line x1="25.2" y1="22.8" x2="31.2" y2="20.4" stroke={ink} strokeWidth="1.35" strokeLinecap="round" />
          <rect x="23.8" y="21.3" width="2.4" height="3.2" rx="0.9" transform="rotate(-22 25 22.9)" fill={blue} stroke={ink} strokeWidth="0.9" />
          <rect x="29.9" y="18.9" width="2.4" height="3.2" rx="0.9" transform="rotate(-22 31.1 20.5)" fill={blue} stroke={ink} strokeWidth="0.9" />
        </>
      )}

      {variant === 'sparkle' && (
        <>
          <circle cx="14.8" cy="17.2" r="1.2" fill={ink} />
          <circle cx="21.2" cy="17.2" r="1.2" fill={ink} />
          <path d="M16.5 20.3C17.3 21.1 18.7 21.1 19.5 20.3" stroke={ink} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M28 8L28.7 9.8L30.5 10.5L28.7 11.2L28 13L27.3 11.2L25.5 10.5L27.3 9.8L28 8Z" fill={blue} stroke={ink} strokeWidth="0.9" />
        </>
      )}
    </svg>
  );
};

/**
 * Framed oval vignette displaying Yasmim's inspiration illustration
 * (/assets/aistudio/IMG_1641_1e065d04.png) with resilient inline SVG fallback.
 */
export const ArtworkGhostVignette: React.FC<{
  className?: string;
  profileAvatar?: string;
}> = ({ className = '', profileAvatar = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const ghostVariantMap: Record<string, GhostVariant> = {
    'ghost:daisy': 'daisy',
    'ghost:sparkle': 'sparkle',
    'ghost:mood': 'mood',
    'ghost:reading': 'reading',
    'ghost:study': 'study',
    'ghost:shift': 'shift',
    'ghost:gym': 'gym',
  };

  const presetVariant = ghostVariantMap[profileAvatar];
  if (presetVariant) {
    return (
      <div
        className={`relative overflow-hidden rounded-3xl border p-1.5 sm:p-2.5 shadow-sm flex items-center justify-center ${className}`}
        style={{
          backgroundColor: '#FAD4DF',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div
          className="w-full h-full rounded-[1.15rem] flex items-center justify-center p-2"
          style={{ backgroundColor: '#EAF6FA' }}
        >
          <CuteGhostIcon variant={presetVariant} className="w-16 h-16 sm:w-20 sm:h-20" />
        </div>
      </div>
    );
  }

  const isCustomPhoto = profileAvatar.startsWith('data:image/') && !imgFailed;
  const src = isCustomPhoto
    ? profileAvatar
    : `${import.meta.env.BASE_URL}assets/aistudio/IMG_1641_1e065d04.png`;

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border p-1.5 sm:p-2.5 shadow-sm ${className}`}
      style={{
        backgroundColor: '#FAD4DF',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {!imgFailed || isCustomPhoto ? (
        <img
          src={src}
          alt={
            isCustomPhoto
              ? 'Sua imagem de perfil escolhida'
              : 'Ilustração de inspiração da Yasmim: fantasminha branco com florzinha amarela emergindo em ondas azuis sob nuvens claras e fundo rosa'
          }
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover rounded-[1.15rem]"
        />
      ) : (
        <div
          className="w-full h-full rounded-[1.5rem] flex items-center justify-center p-6"
          style={{ backgroundColor: '#EAF6FA' }}
        >
          <CuteGhostIcon variant="daisy" className="w-20 h-20" />
        </div>
      )}
    </div>
  );
};
