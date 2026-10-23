import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export function Badge({
  children,
  tone = 'neutral',
  className
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return <span className={cn('badge', `badge-${tone}`, className)}>{children}</span>;
}
