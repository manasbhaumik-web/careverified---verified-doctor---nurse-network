import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Check,
  ChevronRight,
  Copy,
  FlaskConical,
  HeartHandshake,
  Pill,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import { useTr } from '../../locale';
import { useDialogA11y } from '../../shared/ui/useDialogA11y';
import { getAdsForTab, trackAdEvent, type AdCategory, type CommercialAd } from '../../data/commercialAds';

interface SponsoredAdSlotProps {
  tab: string;
  variant: 'ribbon' | 'cards';
  onNavigateTab?: (tab: string) => void;
  maxCards?: number;
}

const CATEGORY_ICON: Record<AdCategory, React.ComponentType<{ className?: string }>> = {
  screening: Stethoscope,
  pharmacy: Pill,
  insurance: ShieldCheck,
  labs: FlaskConical,
  homecare: HeartHandshake,
  device: Activity,
};

export default function SponsoredAdSlot({ tab, variant, onNavigateTab, maxCards = 2 }: SponsoredAdSlotProps) {
  const tx = useTr();
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedAd, setSelectedAd] = useState<CommercialAd | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const dialogRef = useDialogA11y(!!selectedAd, () => setSelectedAd(null));

  const rawAds = getAdsForTab(tab, variant === 'cards' ? maxCards : 3);
  const ads = rawAds.filter(a => !dismissedIds.includes(a.id));

  useEffect(() => {
    setActiveIndex(0);
  }, [tab]);

  useEffect(() => {
    if (!ads.length) return;
    if (variant === 'ribbon') {
      const shown = ads[activeIndex % ads.length];
      if (shown) trackAdEvent('impression', shown.id, tab);
      // The second card is only on screen at lg and up
      const second = ads.length > 1 ? ads[(activeIndex + 1) % ads.length] : null;
      if (second && window.matchMedia('(min-width: 1024px)').matches) trackAdEvent('impression', second.id, tab);
    } else {
      ads.forEach(ad => trackAdEvent('impression', ad.id, tab));
    }
  }, [tab, variant, activeIndex, ads.length]);

  if (!ads.length) return null;

  const handleAction = (ad: CommercialAd) => {
    trackAdEvent('click', ad.id, tab);
    if (ad.actionTab && onNavigateTab && ad.actionTab !== tab) {
      onNavigateTab(ad.actionTab);
    } else {
      setCopiedCode(false);
      setSelectedAd(ad);
    }
  };

  const handleDismiss = (adId: string) => {
    trackAdEvent('dismiss', adId, tab);
    setDismissedIds(prev => [...prev, adId]);
  };

  const copyPromo = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(false);
    }
  };

  return (
    <>
      {variant === 'ribbon' ? (() => {
        // Two offers side by side on wide screens (the second is hidden below lg); "next" steps the pair along by one.
        const shown = ads.length > 1 ? [ads[activeIndex % ads.length], ads[(activeIndex + 1) % ads.length]] : [ads[0]];
        return (
          // A divider line keeps the sponsored offers apart from the page content above them
          <div className={`mt-6 pt-6 border-t border-[color:var(--t-200)] grid gap-4 ${shown.length > 1 ? 'lg:grid-cols-2' : ''}`}>
            {shown.map((ad, i) => (
              <aside
                key={ad.id}
                aria-label={tx('Sponsored healthcare partner offer')}
                className={`bg-white border border-slate-200/90 rounded-none shadow-xs overflow-hidden min-w-0 ${i === 1 ? 'hidden lg:block' : ''}`}
              >
                <div className="h-full flex flex-col sm:flex-row items-stretch">
                  {/* Flush Left Editorial Photo Thumbnail */}
                  <div className="relative sm:w-40 xl:w-44 h-32 sm:h-auto shrink-0 bg-slate-100 overflow-hidden border-b sm:border-b-0 sm:border-r border-slate-200">
                    <img
                      src={ad.imageUrl}
                      alt={ad.imageAlt}
                      className="w-full h-full object-cover object-[center_20%]"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 bg-slate-900/80 text-white text-xs font-bold">
                      {tx('Sponsored')}
                    </span>
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 bg-emerald-700/95 text-white text-xs font-bold">
                      {ad.badgeText}
                    </span>
                  </div>

                  {/* Right Content, with the actions underneath so it fits half the width */}
                  <div className="flex-1 min-w-0 px-4 py-3.5 flex flex-col justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs min-w-0">
                        <span className="font-bold text-[color:var(--t-700)] truncate">{ad.partnerName}</span>
                        <span className="text-slate-300 shrink-0">·</span>
                        <span className="font-medium text-slate-500 truncate">{ad.complianceTag}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <p className="text-sm font-bold text-slate-900">{ad.title}</p>
                        <span className="text-sm font-bold text-[color:var(--t-800)]">{ad.priceCallout}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{ad.description}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAction(ad)}
                        className="btn btn-sm btn-primary inline-flex items-center gap-1.5"
                      >
                        <span>{ad.ctaLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="flex-1" />
                      {ads.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setActiveIndex(n => (n + 1) % ads.length)}
                          aria-label={tx('Next partner offer')}
                          title={tx('Next partner offer')}
                          className={`h-9 w-9 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 items-center justify-center cursor-pointer ${
                            i === 0 && shown.length > 1 ? 'flex lg:hidden' : 'flex'
                          }`}
                        >
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDismiss(ad.id)}
                        aria-label={tx('Hide sponsored offer')}
                        title={tx('Hide for this session')}
                        className="h-9 w-9 border border-transparent hover:border-slate-200 bg-transparent hover:bg-slate-50 text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </aside>
            ))}
          </div>
        );
      })() : (
        <section aria-label={tx('Verified healthcare partner offers')} className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">{tx('Verified Healthcare Partner Offers')}</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-xs font-bold text-slate-600">
                {tx('Sponsored')}
              </span>
            </div>
            <span className="text-xs text-slate-600">{tx('MOH / KKLIU & Act 586 compliant partners')}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {ads.map(ad => {
              const Icon = CATEGORY_ICON[ad.category] ?? Sparkles;
              return (
                <article
                  key={ad.id}
                  className="bg-white border border-slate-200/90 rounded-none shadow-sm hover:border-[color:var(--t-300)] transition-colors flex flex-col justify-between overflow-hidden group"
                >
                  {/* Top Editorial Photography Banner */}
                  <div className="relative h-44 w-full bg-slate-100 overflow-hidden border-b border-slate-200">
                    <img
                      src={ad.imageUrl}
                      alt={ad.imageAlt}
                      className="w-full h-full object-cover object-[center_20%] group-hover:scale-[1.02] transition-transform duration-300"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/15 to-transparent"
                      aria-hidden="true"
                    />

                    {/* Top Overlay Badges */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 bg-slate-900/80 text-white text-xs font-bold">
                        {tx('Sponsored')} · {ad.complianceTag}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="px-2.5 py-0.5 bg-emerald-700 text-white text-xs font-bold">
                          {ad.badgeText}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDismiss(ad.id)}
                          aria-label={tx('Hide sponsored offer')}
                          title={tx('Hide for this session')}
                          className="h-6 w-6 bg-slate-900/70 hover:bg-slate-900 text-white flex items-center justify-center cursor-pointer border-0"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Bottom Partner Identity Strip */}
                    <div className="absolute bottom-3 left-3 right-3 flex items-center gap-2 text-white">
                      <span className="h-7 w-7 shrink-0 bg-white/15 border border-white/25 flex items-center justify-center">
                        <Icon className="h-4 w-4 text-white" aria-hidden="true" />
                      </span>
                      <span className="text-xs font-bold tracking-wide truncate">{ad.partnerName}</span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 sm:p-5 flex-1">
                    <h3 className="text-base font-bold text-slate-900 leading-snug">{ad.title}</h3>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{ad.description}</p>
                  </div>

                  {/* Structured Commercial Footer */}
                  <div className="px-4 py-3 sm:px-5 bg-slate-50/85 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[color:var(--t-800)]">{ad.priceCallout}</span>
                      {ad.promoCode && (
                        <span className="px-2 py-0.5 bg-white border border-slate-200 font-mono text-xs font-bold text-slate-700">
                          {ad.promoCode}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          trackAdEvent('click', ad.id, tab);
                          setCopiedCode(false);
                          setSelectedAd(ad);
                        }}
                        className="btn btn-sm btn-secondary"
                      >
                        {tx('Details')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(ad)}
                        className="btn btn-sm btn-primary inline-flex items-center gap-1"
                      >
                        <span>{ad.ctaLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Partner Offer Details Modal */}
      {selectedAd && (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="partner-offer-title"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setSelectedAd(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-none shadow-xl max-w-md w-full overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            {/* Full-bleed Offer Hero Photo */}
            <div className="relative h-44 w-full bg-slate-100 overflow-hidden border-b border-slate-200">
              <img
                src={selectedAd.imageUrl}
                alt={selectedAd.imageAlt}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-transparent to-slate-900/30" aria-hidden="true" />
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 bg-slate-900/80 text-white text-xs font-bold">
                  {tx('Sponsored Partner')} · {selectedAd.complianceTag}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedAd(null)}
                  aria-label={tx('Close dialog')}
                  className="h-7 w-7 bg-slate-900/75 hover:bg-slate-900 text-white flex items-center justify-center cursor-pointer border-0"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="absolute bottom-3 left-3 right-3 text-white">
                <p className="text-xs font-bold text-slate-200">{selectedAd.partnerName}</p>
                <h3 id="partner-offer-title" className="text-lg font-bold leading-snug mt-0.5">
                  {selectedAd.title}
                </h3>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-sm text-slate-700 leading-relaxed">{selectedAd.description}</p>

              <div className="p-3.5 bg-[color:var(--t-50)] border border-[color:var(--t-200)] flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-slate-600 block">{tx('Member Offer')}</span>
                  <span className="text-base font-bold text-[color:var(--t-800)]">{selectedAd.priceCallout}</span>
                </div>
                {selectedAd.promoCode && (
                  <button
                    type="button"
                    onClick={() => copyPromo(selectedAd.promoCode!)}
                    className="btn btn-sm btn-secondary inline-flex items-center gap-1.5 font-mono"
                  >
                    {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                    <span>{copiedCode ? tx('Copied') : selectedAd.promoCode}</span>
                  </button>
                )}
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">{selectedAd.terms}</p>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button type="button" onClick={() => setSelectedAd(null)} className="btn btn-sm btn-secondary">
                  {tx('Close')}
                </button>
                {selectedAd.actionTab && onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedAd.actionTab!;
                      setSelectedAd(null);
                      onNavigateTab(target);
                    }}
                    className="btn btn-sm btn-primary inline-flex items-center gap-1.5"
                  >
                    <span>{selectedAd.ctaLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
