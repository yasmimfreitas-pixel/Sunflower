import React, { useState } from 'react';
import { getProfileGhostPreset } from '../lib/avatar';
import { CuteGhostIcon } from './GhostIcons';

interface ProfileAvatarProps {
  avatar?: string;
  alt?: string;
  className?: string;
  iconClassName?: string;
  roundedClassName?: string;
}

export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  avatar = '',
  alt = 'Foto de perfil',
  className = 'w-10 h-10',
  iconClassName = 'w-7 h-7',
  roundedClassName = 'rounded-full',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const preset = getProfileGhostPreset(avatar);
  if (preset) {
    return (
      <div
        className={`relative overflow-hidden border flex items-center justify-center shrink-0 ${roundedClassName} ${className}`}
        style={{
          backgroundColor: preset.backdrop,
          borderColor: 'var(--border-hairline)',
        }}
      >
        <CuteGhostIcon variant={preset.variant} className={iconClassName} />
      </div>
    );
  }

  const isCustomDataUrl = avatar.startsWith('data:image/') && !imgFailed;
  const imgSrc = isCustomDataUrl
    ? avatar
    : `${import.meta.env.BASE_URL}assets/aistudio/IMG_1641_1e065d04.png`;

  if (imgFailed && !isCustomDataUrl) {
    return (
      <div
        className={`relative overflow-hidden border flex items-center justify-center shrink-0 ${roundedClassName} ${className}`}
        style={{
          backgroundColor: '#FAD4DF',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <CuteGhostIcon variant="daisy" className={iconClassName} />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden border shrink-0 ${roundedClassName} ${className}`}
      style={{
        backgroundColor: '#FAD4DF',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <img
        src={imgSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
};
