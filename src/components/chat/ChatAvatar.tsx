import { Users } from 'lucide-react';
import { initials } from '@/lib/chatUtils';

export function ChatAvatar({
  title,
  isGroup,
  size = 'md',
}: {
  title: string;
  isGroup: boolean;
  size?: 'sm' | 'md';
}) {
  const cls = size === 'sm' ? 'size-9 text-sm' : 'size-12';
  return (
    <div
      className={`grid shrink-0 place-items-center rounded-full bg-brand-100 font-semibold text-brand-900 dark:bg-brand-900/60 dark:text-brand-100 ${cls}`}
      aria-hidden
    >
      {isGroup ? <Users className="size-5" /> : initials(title)}
    </div>
  );
}
