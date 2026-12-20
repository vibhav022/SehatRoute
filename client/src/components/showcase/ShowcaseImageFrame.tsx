interface ShowcaseImageFrameProps {
  src: string;
  alt: string;
  aspectClass?: string;
  className?: string;
  caption?: string;
}

export function ShowcaseImageFrame({
  src,
  alt,
  aspectClass = 'aspect-[4/3]',
  className = '',
  caption,
}: ShowcaseImageFrameProps) {
  return (
    <figure
      className={`relative overflow-hidden rounded-3xl border border-[rgba(190,255,205,0.16)] bg-showcase-card ${aspectClass} ${className}`}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        className="h-full w-full object-cover"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-showcase-bg/70 via-transparent to-transparent"
      />
      {caption && (
        <figcaption className="absolute bottom-3 left-4 right-4 text-xs font-medium text-showcase-textPrimary">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
