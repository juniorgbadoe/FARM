import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { LoaderCircle, type LucideIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
  icon?: LucideIcon;
  children?: ReactNode;
}

export function Button({
  variant = 'primary',
  loading = false,
  icon: Icon,
  className = '',
  disabled,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn('btn', `btn-${variant}`, className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <LoaderCircle size={19} className="spin" />
      ) : Icon ? (
        <Icon size={19} />
      ) : null}
      {children ? <span>{children}</span> : null}
    </button>
  );
}
