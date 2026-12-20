import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface ShowcaseButtonProps {
  children: ReactNode;
  to?: string;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  type?: 'button' | 'submit';
  ariaLabel?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'px-3.5 py-1.5 text-xs',
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-6 py-3.5 text-sm sm:text-base',
};

const VARIANT_CLASSES: Record<'primary' | 'secondary' | 'ghost', string> = {
  primary:
    'bg-showcase-accent text-showcase-bgDeep font-semibold hover:bg-[#c8ea3c]',
  secondary:
    'bg-showcase-card/85 text-showcase-textPrimary font-medium border border-showcase-border hover:border-showcase-borderStrong',
  ghost:
    'text-showcase-textSecondary font-medium hover:text-showcase-textPrimary',
};

export function ShowcaseButton({
  children,
  to,
  onClick,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ariaLabel,
}: ShowcaseButtonProps) {
  const base = `inline-flex items-center justify-center gap-2 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-showcase-accent ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${className}`;

  if (to) {
    return (
      <Link to={to} className={base} aria-label={ariaLabel}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} onClick={onClick} className={base} aria-label={ariaLabel}>
      {children}
    </button>
  );
}
