import type { ReactNode } from 'react';

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
}

export function PageHeader({ eyebrow, title, description }: PageHeaderProps) {
  return (
    <header className="mb-6 sm:mb-8">
      {eyebrow ? (
        <p className="mb-2 text-xs font-medium uppercase tracking-[0.08em] text-ink-secondary-strong">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="font-display text-[1.75rem] font-bold leading-tight text-ink sm:text-4xl">
        {title}
      </h1>
      {description ? (
        <p className="mt-2 max-w-[60ch] text-base leading-relaxed text-ink-secondary-strong">
          {description}
        </p>
      ) : null}
    </header>
  );
}
