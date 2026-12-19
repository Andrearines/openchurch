import { UserRound } from 'lucide-react';

interface UserAvatarProps {
  size?: number;
  className?: string;
}

export function UserAvatar({ size = 40, className = '' }: UserAvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-primary ${className}`}
      style={{ width: size, height: size }}
    >
      <UserRound size={Math.round(size * 0.5)} strokeWidth={1.6} />
    </span>
  );
}
