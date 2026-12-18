import { CatalogPackage, CurrencyType, PlatformType } from '../types';

export const INR_PER_USD = 84;

export const USDT_FEE_PERCENT = 5;
export const USDT_MIN_DEPOSIT_USD = 100;

export const USDT_NETWORKS = {
  TRC20: {
    id: 'TRC20' as const,
    name: 'Tron (TRC20)',
    shortLabel: 'TRC20',
    token: 'USDT',
    address: 'TQ2CRh6g6pFk2kJ8EKaZMmHV4XfEEaotTq',
    confirmations: '19 confirmations · ~1–2 min',
    networkFeeNote: 'Low Tron network fee (~1 USDT)',
    explorerBase: 'https://tronscan.org/#/transaction/',
    accent: '#FF0013',
  },
  BEP20: {
    id: 'BEP20' as const,
    name: 'BNB Smart Chain (BEP20)',
    shortLabel: 'BEP20',
    token: 'USDT',
    address: '0xb7979129CF861a878d1412E6c7CF89058B170d9c',
    confirmations: '15 confirmations · ~1 min',
    networkFeeNote: 'Low BSC gas fee (~0.10–0.30 USD)',
    explorerBase: 'https://bscscan.com/tx/',
    accent: '#F0B90B',
  },
};

export const CATALOG_PACKAGES: CatalogPackage[] = [
  {
    id: 'meta-blackhat-agency',
    platform: 'Meta',
    category: 'Agency Accounts',
    badge: 'Best Seller · 3 Repl.',
    title: 'Meta Black Hat Agency Account',
    shortDesc: '1 high-trust Meta agency ad account with 3 full replacements included for scaling aggressive offers.',
    priceInr: 1680,
    priceUsd: 20,
    replacements: 3,
    spendTier: 'High-risk · No cap',
    deliveryTime: '10–20 min',
    recommended: true,
    features: [
      '1 active account + 3 replacements included (4 total)',
      'Built for Trading, Forex, Games, Health & Stock niches',
      'Shared directly to up to 3 Business Manager IDs',
      'USDT TRC20 & BEP20 instant wallet checkout',
    ],
  },
  {
    id: 'fb-account-mail',
    platform: 'Meta',
    category: 'FB Assets',
    badge: 'With Mail Access',
    title: 'FB Account with Mail',
    shortDesc: 'Fresh verified Facebook profile delivered with full email access and clean login credentials.',
    priceInr: 840,
    priceUsd: 10,
    replacements: 0,
    spendTier: 'Profile + Email',
    deliveryTime: 'Instant–15 min',
    features: [
      'Full Facebook login + original email access included',
      'Verified identity profile ready for BM & ad setup',
      '2FA recovery details provided upon delivery',
      'Fast dispatch directly inside your BYOX workspace',
    ],
  },
  {
    id: 'fb-page-ready',
    platform: 'Meta',
    category: 'FB Assets',
    badge: 'Starter Asset',
    title: 'FB Page',
    shortDesc: 'Ready-to-use Facebook Page prepared for campaign launches, lead gen, and creative testing.',
    priceInr: 420,
    priceUsd: 5,
    replacements: 0,
    spendTier: 'Ready to launch',
    deliveryTime: '< 15 min',
    features: [
      'Clean page status with zero policy strikes',
      'Transferred directly to your Business Manager or profile',
      'Compatible with Meta conversion & lead campaigns',
      'Instant ordering via BYOX USDT balance',
    ],
  },
  {
    id: 'meta-bm-standard',
    platform: 'Meta',
    category: 'Business Managers',
    badge: 'Standard BM',
    title: 'Business Manager (BM)',
    shortDesc: 'Clean Meta Business Manager invite ready to house ad accounts, pages, and pixels.',
    priceInr: 420,
    priceUsd: 5,
    replacements: 0,
    spendTier: 'Standard limit',
    deliveryTime: '< 15 min',
    features: [
      'Fresh BM admin invite delivered to your email',
      'Ready to link pages, pixels & agency ad accounts',
      'Clean history with no prior ad restrictions',
      'Manage and track invites from your dashboard',
    ],
  },
  {
    id: 'meta-bm-250-limit',
    platform: 'Meta',
    category: 'Business Managers',
    badge: '$250 / Day Limit',
    title: '250 Limit BM',
    shortDesc: 'Meta Business Manager with a $250 daily spending limit ready for immediate scaling.',
    priceInr: 1680,
    priceUsd: 20,
    replacements: 0,
    spendTier: '$250 / day',
    deliveryTime: '15–30 min',
    features: [
      'Pre-unlocked $250 daily spend tier out of the box',
      'Ideal for testing Trading, Games & D2C funnels',
      'Full admin ownership via BM invite link',
      'Fast replacement support if delivery fails',
    ],
  },
  {
    id: 'meta-bm-2k-verified',
    platform: 'Meta',
    category: 'Business Managers',
    badge: 'Verified · 2K Limit',
    title: '2K Verified BM',
    shortDesc: 'Fully business-verified Meta BM with a $2,000 daily spend limit for serious scaling teams.',
    priceInr: 4200,
    priceUsd: 50,
    replacements: 0,
    spendTier: '$2,000 / day',
    deliveryTime: '20–45 min',
    features: [
      'Business-verified status for maximum trust score',
      'High $2,000 daily ad spend capacity included',
      'Supports multi-account & multi-pixel operations',
      'Priority BYOX onboarding & desk support',
    ],
  },
];

export const NICHES = [
  'Trading',
  'Stock market',
  'Forex',
  'Games',
  'Health',
  'E-commerce / D2C',
  'Lead Generation',
  'Education & Courses',
  'Finance & Fintech',
  'App Installs',
  'Real Estate',
  'Local Services',
  'Media & Channels',
  'Other',
];

export const CURRENCIES: CurrencyType[] = ['USD', 'INR', 'EUR', 'GBP', 'AED'];

export const TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Singapore',
];

export const PLATFORM_LABELS: Record<PlatformType, string> = {
  Meta: 'Meta Agency BM',
  Google: 'Google Agency MCC',
  TikTok: 'TikTok Agency BC',
};

export function formatInr(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatUsd(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatRelativeTime(date: Date | null): string {
  if (!date) return 'Just now';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
