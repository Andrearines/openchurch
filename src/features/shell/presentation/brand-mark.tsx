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
          className="flex shrink-0 items-center justify-center rounded bg-primary text-on-primary font-display"
          style={{ width: size, height: size, fontSize: size / 2 }}
        >
          {name.trim().charAt(0).toUpperCase() || 'O'}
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
