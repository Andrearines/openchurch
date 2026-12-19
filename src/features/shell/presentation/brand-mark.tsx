import { Church } from 'lucide-react';
import Image from 'next/image';

interface BrandMarkProps {
  name: string;
  logoUrl: string | null;
  size?: number;
}

export function BrandMark({ name, logoUrl, size = 32 }: BrandMarkProps) {
  return (
    <div className="flex min-w-0 max-w-full items-center gap-gutter-sm">
      {logoUrl ? (
        <Image
          src={logoUrl}
          alt=""
          width={size}
          height={size}
          unoptimized
          className="shrink-0 rounded border border-line object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex shrink-0 items-center justify-center rounded border border-line bg-primary-soft text-primary"
          style={{ width: size, height: size }}
        >
          <Church size={Math.round(size * 0.6)} strokeWidth={1.6} />
        </span>
      )}
      <span
        className="min-w-0 truncate font-display text-headline-md leading-none text-ink"
        title={name}
      >
        {name}
      </span>
    </div>
  );
}
