import { useState } from 'react';
import { ImageOff } from 'lucide-react';

interface StudioImageProps {
  src: string;
  alt: string;
  fallbackTitle: string;
  className?: string;
  style?: React.CSSProperties;
  draggable?: boolean;
  priority?: boolean;
}

export function StudioImage({
  src,
  alt,
  fallbackTitle,
  className = '',
  style,
  draggable = false,
  priority = false,
}: StudioImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#e7e8ea] via-[#dcdee1] to-[#cfd2d6] text-ink-secondary ${className}`}
        style={style}
      >
        <ImageOff className="w-8 h-8 opacity-60" strokeWidth={1.5} />
        <span className="text-sm font-medium">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      draggable={draggable}
      loading={priority ? 'eager' : 'lazy'}
      onError={() => setHasError(true)}
      className={className}
      style={style}
    />
  );
}
