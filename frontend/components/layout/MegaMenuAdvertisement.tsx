'use client';

import Link from 'next/link';
import { ArrowRight, ShieldCheck, Truck, Zap } from 'lucide-react';

export interface PromoAdCardProps {
  badgeText?: string;
  headline: string;
  subcopy: string;
  highlightLabel?: string;
  highlightValue?: string;
  ctaLabel?: string;
  href?: string;
  variant?: 'banner' | 'compact';
  className?: string;
}

export function PromoAdCard({
  badgeText = 'SPONSORED DEPOT DEAL',
  headline,
  subcopy,
  highlightLabel = 'B2B ESCROW RATE',
  highlightValue = 'TZS 16,800 / BAG',
  ctaLabel = 'Shop Bulk Offer',
  href = '/construction-materials',
  variant = 'compact',
  className = '',
}: PromoAdCardProps) {
  const isBanner = variant === 'banner';

  return (
    <section
      aria-label={headline}
      className={`
        group relative isolate w-full max-w-none overflow-hidden
        rounded-xl border border-black/10
        bg-gradient-to-br from-yellow-400
        via-orange-500 to-red-600
        text-slate-950 shadow-md
        ${isBanner ? 'p-4 sm:px-6 sm:py-4' : 'px-4 py-3'}
        ${className}
      `}
    >
      {/* Decorative background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-14 h-36 w-36 rounded-full border-[20px] border-white/15"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-14 -left-8 h-32 w-32 rounded-full border-[18px] border-black/5"
      />

      <div className="relative z-10 flex h-full flex-col justify-between">
        <div>
          {/* Top badge & trust icon */}
          <div className={isBanner ? 'mb-2 flex items-center justify-between gap-2' : 'mb-1.5 flex items-center justify-between gap-2'}>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-black/10 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.12em]">
              <Zap size={11} />
              {badgeText}
            </span>

            <ShieldCheck size={16} className="shrink-0" />
          </div>

          {/* Main content */}
          <div className={isBanner ? 'grid gap-4 sm:grid-cols-[1.35fr_auto] sm:items-center' : 'space-y-1.5'}>
            <div>
              <h3
                className={`
                  font-extrabold leading-snug tracking-tight
                  ${isBanner ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'}
                `}
              >
                {headline}
              </h3>

              <p className="mt-1 text-xs font-medium leading-snug text-slate-950/85">
                {subcopy}
              </p>
            </div>

            <div className={isBanner ? 'flex flex-col sm:flex-row sm:items-center gap-2.5 sm:min-w-[230px]' : 'mt-2.5 space-y-2'}>
              {/* Offer highlight */}
              <div className="flex items-center justify-between gap-2 rounded-lg border border-black/10 bg-black/10 px-3 py-2">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-950/75">
                    {highlightLabel}
                  </p>

                  <p className="text-sm sm:text-base font-extrabold leading-tight tabular-nums">
                    {highlightValue}
                  </p>
                </div>
              </div>

              {/* CTA */}
              <Link
                href={href}
                className={`
                  flex items-center justify-between gap-2
                  rounded-lg bg-slate-950 px-3.5 py-2
                  text-xs font-bold text-white
                  transition-all duration-200
                  hover:bg-slate-800 hover:shadow-md
                  focus-visible:outline-none focus-visible:ring-2
                  focus-visible:ring-white focus-visible:ring-offset-2
                  focus-visible:ring-offset-orange-500
                  ${isBanner ? 'shrink-0' : 'w-full'}
                `}
              >
                <span>{ctaLabel}</span>
                <ArrowRight size={14} className="shrink-0 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        </div>

        {/* Trust information */}
        <div className="mt-2.5 flex items-center gap-1.5 border-t border-black/10 pt-2 text-[10px] font-semibold text-slate-950/75">
          <Truck size={13} className="shrink-0" />
          <span>Discover trusted suppliers on Makutanoni</span>
        </div>
      </div>
    </section>
  );
}