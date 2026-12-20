import type { ReactNode } from 'react';

interface ShowcaseSectionProps {
  id?: string;
  children: ReactNode;
  className?: string;
  ambientGlow?: boolean;
  secondaryBg?: boolean;
}

export function ShowcaseSection({
  id,
  children,
  className = '',
  ambientGlow = false,
  secondaryBg = false,
}: ShowcaseSectionProps) {
  return (
    <section
      id={id}
      className={`relative overflow-hidden py-16 sm:py-24 ${
        secondaryBg ? 'bg-showcase-bgSecondary' : 'bg-showcase-bg'
      } ${className}`}
    >
      {ambientGlow && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 sr-ambient-radial"
        />
      )}
      <div className="relative max-w-[1240px] mx-auto px-5 sm:px-8">{children}</div>
    </section>
  );
}

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
  className?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'left',
  className = '',
}: SectionHeadingProps) {
  const alignment = align === 'center' ? 'text-center mx-auto max-w-2xl' : 'max-w-2xl';
  return (
    <div className={`space-y-3 ${alignment} ${className}`}>
      {eyebrow && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(190,255,205,0.2)] bg-showcase-card/80 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-showcase-accent">
          {eyebrow}
        </span>
      )}
      <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-showcase-textPrimary leading-[1.15]">
        {title}
      </h2>
      {subtitle && (
        <p className="text-sm sm:text-base text-showcase-textSecondary leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>
  );
}
