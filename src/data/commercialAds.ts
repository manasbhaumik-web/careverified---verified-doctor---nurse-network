export type AdCategory = 'screening' | 'pharmacy' | 'insurance' | 'labs' | 'homecare' | 'device';

export interface CommercialAd {
  id: string;
  partnerName: string;
  category: AdCategory;
  complianceTag: string;
  badgeText: string;
  title: string;
  description: string;
  priceCallout: string;
  ctaLabel: string;
  imageUrl: string;
  imageAlt: string;
  promoCode?: string;
  terms: string;
  targetTabs: string[];
  actionTab?: string;
}

/**
 * Curated Malaysian commercial healthcare partner campaigns for the Patient Workspace.
 * All entries follow MOH / KKLIU & Act 586 disclosure norms ("Sponsored" + statutory tag)
 * and are excluded from urgent clinical flows (Live Consult, Private Messages, Emergency).
 */
export const COMMERCIAL_ADS: CommercialAd[] = [
  {
    id: 'ad-exec-screening-kl',
    partnerName: 'Kuala Lumpur Diagnostic Centre',
    category: 'screening',
    complianceTag: 'Act 586 · KKLIU 2841/2026',
    badgeText: 'Save RM 120',
    title: '48-Biomarker Executive Health Screening',
    description: 'Full lipid profile, HbA1c, liver & kidney panel, thyroid screen, and same-week doctor review.',
    priceCallout: 'RM 299',
    ctaLabel: 'View Screening Packages',
    imageUrl: '/assets/partners/partner_exec_screening.jpg',
    imageAlt: 'Modern Malaysian executive diagnostic laboratory and health screening suite',
    promoCode: 'MEDICRED299',
    terms: 'Valid for MediCred members at participating Klang Valley & Penang centres. Fasting 8–10 hours required.',
    targetTabs: ['overview', 'packages', 'records', 'labs', 'articles'],
    actionTab: 'packages',
  },
  {
    id: 'ad-erx-delivery-careplus',
    partnerName: 'CarePlus Community Pharmacy',
    category: 'pharmacy',
    complianceTag: 'LFM Verified Partner',
    badgeText: 'Free 2-Hr Delivery',
    title: 'Same-Day QR e-Prescription Delivery',
    description: 'Dispensed by licensed Malaysian pharmacists with automated allergy cross-checking and cold-chain care.',
    priceCallout: 'RM 0 Delivery',
    ctaLabel: 'Find Partner Pharmacy',
    imageUrl: '/assets/partners/partner_erx_delivery.jpg',
    imageAlt: 'Licensed Malaysian pharmacist preparing a sealed QR e-prescription delivery parcel',
    promoCode: 'FREEERX',
    terms: 'Applies to verified QR e-Prescriptions within Klang Valley, Johor Bahru, and Penang island.',
    targetTabs: ['overview', 'prescriptions', 'pharmacies', 'appointments', 'certs'],
    actionTab: 'pharmacies',
  },
  {
    id: 'ad-pathlab-home-draw',
    partnerName: 'PathLab Express Malaysia',
    category: 'labs',
    complianceTag: 'KKLIU 1904/2026',
    badgeText: '12-Hr Results',
    title: 'Home Blood Draw & Diabetes Care Panel',
    description: 'Certified phlebotomist visits your home or office. Digital lab results sync straight to your MediCred records.',
    priceCallout: 'From RM 149',
    ctaLabel: 'Explore Lab Tests',
    imageUrl: '/assets/partners/partner_home_lab_draw.jpg',
    imageAlt: 'Sterile mobile phlebotomy tray and diagnostic blood collection kit for home lab visits',
    promoCode: 'HOMELAB15',
    terms: 'Morning slots available 7:00 AM – 11:30 AM daily. Includes HbA1c, fasting glucose, and renal function.',
    targetTabs: ['labs', 'records', 'overview', 'packages'],
    actionTab: 'labs',
  },
  {
    id: 'ad-mymed-shield-takaful',
    partnerName: 'MyMed Shield Takaful & Health',
    category: 'insurance',
    complianceTag: 'BNM Regulated Partner',
    badgeText: 'Cashless GL',
    title: 'Outpatient Telehealth & Hospitalisation Cover',
    description: 'Zero-deductible panel hospital admission plus unlimited GP video consultations for individuals and families.',
    priceCallout: 'From RM 89/mo',
    ctaLabel: 'View Partner Offer',
    imageUrl: '/assets/partners/partner_health_shield.jpg',
    imageAlt: 'Malaysian family consulting with a doctor in a bright private hospital lounge',
    promoCode: 'SHIELD2026',
    terms: 'Underwritten by licensed Malaysian takaful & insurance partners. Subject to standard underwriting.',
    targetTabs: ['overview', 'appointments', 'certs', 'saved', 'tourism', 'articles', 'registry'],
  },
  {
    id: 'ad-serenecare-nursing',
    partnerName: 'SereneCare Home Nursing',
    category: 'homecare',
    complianceTag: 'LJM Verified Partner',
    badgeText: '15% Member Off',
    title: 'Post-Discharge Home Nursing & Physiotherapy',
    description: 'Wound dressing, IV therapy, elderly ADL support, and stroke rehab delivered by LJM-registered nurses.',
    priceCallout: '15% Off First Week',
    ctaLabel: 'Browse Home Care',
    imageUrl: '/assets/partners/partner_home_nursing.jpg',
    imageAlt: 'Malaysian registered nurse caring for an older adult during a home nursing visit',
    promoCode: 'CAREHOME15',
    terms: 'Available across Selangor, Kuala Lumpur, Putrajaya, and Penang for booked care plans.',
    targetTabs: ['nurses', 'homecare', 'registry', 'appointments'],
    actionTab: 'homecare',
  },
  {
    id: 'ad-medigear-bp-monitor',
    partnerName: 'MediGear Diagnostics MY',
    category: 'device',
    complianceTag: 'MDA Registered Device',
    badgeText: 'Member Price',
    title: 'Clinically Validated Bluetooth BP Monitor',
    description: 'Upper-arm oscillometric monitor with irregular heartbeat detection for accurate 7-day home BP tracking.',
    priceCallout: 'RM 189',
    ctaLabel: 'Claim Member Offer',
    imageUrl: '/assets/partners/partner_bp_monitor.jpg',
    imageAlt: 'Digital upper-arm Bluetooth blood pressure monitor beside a smartphone syncing readings',
    promoCode: 'BPTRACK189',
    terms: 'Includes 3-year Malaysian distributor warranty and nationwide courier delivery.',
    targetTabs: ['records', 'labs', 'articles', 'packages', 'saved'],
  },
];

/** Tabs where commercial advertising is strictly suppressed for clinical safety & privacy. */
export const AD_EXCLUDED_TABS = new Set(['consult', 'messages', 'assistance']);

export function getAdsForTab(tab: string, limit = 3): CommercialAd[] {
  if (AD_EXCLUDED_TABS.has(tab)) return [];
  const exact = COMMERCIAL_ADS.filter(a => a.targetTabs.includes(tab));
  if (exact.length >= limit) return exact.slice(0, limit);
  const rest = COMMERCIAL_ADS.filter(a => !a.targetTabs.includes(tab));
  return [...exact, ...rest].slice(0, limit);
}

export function trackAdEvent(event: 'impression' | 'click' | 'dismiss', adId: string, tab: string): void {
  try {
    const key = 'medicred_ad_metrics';
    const raw = localStorage.getItem(key);
    const store: Record<string, { impressions: number; clicks: number; dismisses: number; lastTab: string }> = raw ? JSON.parse(raw) : {};
    const cur = store[adId] || { impressions: 0, clicks: 0, dismisses: 0, lastTab: tab };
    if (event === 'impression') cur.impressions += 1;
    if (event === 'click') cur.clicks += 1;
    if (event === 'dismiss') cur.dismisses += 1;
    cur.lastTab = tab;
    store[adId] = cur;
    localStorage.setItem(key, JSON.stringify(store));
  } catch {
    // Non-fatal in private browsing
  }
}
