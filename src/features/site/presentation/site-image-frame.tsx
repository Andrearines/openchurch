import { ImageOff } from 'lucide-react';
import type { PublicSiteImage } from '../domain/site-image';

interface SiteImageFrameProps {
  image: PublicSiteImage | null;
  label: string;
  className?: string;
}

export function SiteImageFrame({ image, label, className = '' }: SiteImageFrameProps) {
  return (
    <figure
      className={`min-w-0 overflow-hidden rounded-md border border-[#3A424B] bg-[#2A3037] ${className}`}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image.url}
          alt={image.alt}
          className="block h-full min-h-40 w-full min-w-0 object-cover"
        />
      ) : (
        <div className="flex min-h-40 min-w-0 flex-col items-center justify-center gap-gutter-sm p-gutter-lg text-center">
          <ImageOff aria-hidden="true" size={28} className="shrink-0 text-[#AAB4BF]" />
          <span className="min-w-0 break-words text-body-md text-[#F2F5F8]">{label}</span>
          <span className="min-w-0 break-words text-body-sm text-[#AAB4BF]">
            Sin imagen todavía
          </span>
        </div>
      )}
    </figure>
  );
}
