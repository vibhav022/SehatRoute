import { HeartPulse } from 'lucide-react';
import { Link } from 'react-router-dom';

interface BrandLogoProps {
  to?: string;
  label?: string;
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md';
}

export function BrandLogo({
  to = '/',
  label = 'SehatRoute',
  variant = 'dark',
  size = 'md',
}: BrandLogoProps) {
  const iconBox =
    variant === 'dark'
      ? 'bg-showcase-accent text-showcase-bg shadow-showcase-glow'
      : 'bg-teal-600 text-white shadow-sm';
  const textColor = variant === 'dark' ? 'text-showcase-textPrimary' : 'text-slate-900';
  const boxSize = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-9 w-9 rounded-xl';

  return (
    <Link
      to={to}
      className={`inline-flex items-center gap-2.5 font-bold ${textColor} focus:outline-none focus-visible:ring-2 focus-visible:ring-showcase-accent rounded-xl`}
    >
      <span className={`flex ${boxSize} items-center justify-center ${iconBox}`}>
        <HeartPulse className="w-5 h-5" aria-hidden="true" />
      </span>
      <span className="text-lg tracking-tight">{label}</span>
    </Link>
  );
}
