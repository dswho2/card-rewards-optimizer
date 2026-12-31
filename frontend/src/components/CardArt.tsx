'use client';

import Image from 'next/image';
import { useState } from 'react';
import { cardColor, shortName } from '@/lib/cards';
import { cn } from '@/lib/utils';

interface CardArtProps {
  name: string;
  issuer?: string;
  imageUrl?: string | null;
  /** Rendered width, for choosing an image size. */
  sizes?: string;
  /** Leaves the name off the drawn card, for sizes too small to read. */
  small?: boolean;
  priority?: boolean;
  className?: string;
}

/** A card's photo, or a plain card in its colour if there is no photo. */
export default function CardArt({ name, issuer, imageUrl, sizes = '320px', small, priority, className }: CardArtProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const color = cardColor(name);
  const showImage = imageUrl?.includes('.vercel-storage.com') && failedUrl !== imageUrl;

  return (
    <div
      aria-hidden
      className={cn('@container relative aspect-[1.586] w-full overflow-hidden text-white', className)}
      style={{
        borderRadius: '4.6% / 7.3%',
        background: `linear-gradient(125deg, ${color}, color-mix(in oklab, ${color}, black 45%))`,
      }}
    >
      {showImage ? (
        <Image
          src={imageUrl!}
          alt=""
          fill
          sizes={sizes}
          priority={priority}
          draggable={false}
          className="object-cover"
          onError={() => setFailedUrl(imageUrl!)}
        />
      ) : (
        !small && (
          <span className="absolute inset-0 flex flex-col justify-between p-[7cqw] leading-tight">
            <span className="text-[5cqw] opacity-80">{issuer}</span>
            <span className="text-[7.5cqw] font-semibold">{shortName(name)}</span>
          </span>
        )
      )}
    </div>
  );
}
