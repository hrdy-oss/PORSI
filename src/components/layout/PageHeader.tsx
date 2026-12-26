import type { ReactNode } from 'react';

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
}

export function PageHeader({ eyebrow, title, description }: PageHeaderProps) {
  return (
    <header className="mb-5 sm:mb-8">
      {eyebrow ? (
        <p className="mb-1.5 text-[11px] font-semibold sm:text-xs font-medium uppercase tracking-[0.08em] text-ink-secondary-strong">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="font-display text-2xl font-bold leading-tight text-ink sm:text-[2rem] lg:text-4xl">
        {title}
      </h1>
      {description ? (
        <p className="mt-2 max-w-[62ch] text-sm leading-relaxed sm:text-base text-ink-secondary-strong">
          {description}
        </p>
      ) : null}
    </header>
  );
}
