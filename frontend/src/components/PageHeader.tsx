import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  meta?: string;
  action?: ReactNode;
}

export function PageHeader({ eyebrow, title, meta, action }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-5 px-5 pt-8 sm:px-8 lg:pt-12">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-3 inline-flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.2em] text-amber">
            <span className="h-px w-8 bg-gradient-to-r from-teal-deep via-pulse-cyan to-amber" />
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-[36px] font-semibold leading-[1.05] tracking-tight text-ink sm:text-[52px] 2xl:text-[64px]">
          {title}
        </h1>
        {meta && <p className="mt-3 max-w-[90ch] text-[14px] leading-relaxed text-stone">{meta}</p>}
      </div>
      {action}
    </header>
  );
}
