import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Flag,
  Loader2,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import {
  CATALOG_PACKAGES,
  CURRENCIES,
  INR_PER_USD,
  NICHES,
  TIMEZONES,
  USDT_MIN_DEPOSIT_USD,
  formatUsd,
} from '../data/catalog';
import { CatalogPackage, CurrencyType, UserProfile } from '../types';
import { issueAgencyAccounts } from '../lib/store';
import { PlatformIcon } from './BrandMark';

const DARK_WAVE = '/src/assets/images/byox_dashboard_banner_1797616560389.jpg';

type OrderFormKind = 'agency' | 'fb_page' | 'fb_profile' | 'bm';

const AGENCY_PKG_ID = 'meta-blackhat-agency';
const FB_PAGE_PKG_ID = 'fb-page-ready';
const FB_PROFILE_PKG_ID = 'fb-account-mail';
const BM_PKG_IDS = ['meta-bm-standard', 'meta-bm-250-limit', 'meta-bm-2k-verified'];

function getOrderKind(pkgId: string): OrderFormKind {
  if (pkgId === FB_PAGE_PKG_ID) return 'fb_page';
  if (pkgId === FB_PROFILE_PKG_ID) return 'fb_profile';
  if (BM_PKG_IDS.includes(pkgId)) return 'bm';
  return 'agency';
}

const KIND_DEFAULT_PKG: Record<OrderFormKind, string> = {
  agency: AGENCY_PKG_ID,
  fb_page: FB_PAGE_PKG_ID,
  fb_profile: FB_PROFILE_PKG_ID,
  bm: 'meta-bm-standard',
};

const KIND_META: Record<
  OrderFormKind,
  { label: string; title: string; subtitle: string; icon: React.ElementType; footerNote: string }
> = {
  agency: {
    label: 'Agency account',
    title: 'Order Meta Agency Ad Account',
    subtitle: 'Meta Black Hat Agency line · $20 USDT · 1 active + 3 replacements included.',
    icon: ShoppingBag,
    footerNote: 'BM invite shared across up to 3 portfolios',
  },
  fb_page: {
    label: 'FB page',
    title: 'Order Facebook Page',
    subtitle: 'Clean ready-to-launch FB Page transferred directly to your profile.',
    icon: Flag,
    footerNote: 'Delivered directly to your submitted Facebook profile',
  },
  fb_profile: {
    label: 'FB profile',
    title: 'Order FB Account with Mail',
    subtitle: 'Verified Facebook profile delivered with original email login access.',
    icon: UserCheck,
    footerNote: 'Login credentials delivered securely via email & WhatsApp',
  },
  bm: {
    label: 'Business Manager',
    title: 'Order Business Manager (BM)',
    subtitle: 'Choose Standard BM ($10), 250 Limit BM ($20), or 2K Verified BM ($50).',
    icon: Building2,
    footerNote: 'BM invite sent to your registered email address',
  },
};

interface BuyAccountModalProps {
  open: boolean;
  initialPackage?: CatalogPackage | null;
  profile: UserProfile;
  onClose: () => void;
  onOpenTopUp: (suggestedAmountUsd: number) => void;
  onSuccess: (
    message: string,
    newWalletInr: number,
    newWalletUsd: number,
    accountsCount: number
  ) => void;
}

interface AccountRowForm {
  accountName: string;
  bm1: string;
  bm2: string;
  bm3: string;
}

export const BuyAccountModal: React.FC<BuyAccountModalProps> = ({
  open,
  initialPackage,
  profile,
  onClose,
  onOpenTopUp,
  onSuccess,
}) => {
  const [formKind, setFormKind] = useState<OrderFormKind>(
    initialPackage ? getOrderKind(initialPackage.id) : 'agency'
  );
  const [selectedPkgId, setSelectedPkgId] = useState(
    initialPackage?.id || AGENCY_PKG_ID
  );

  // Agency Account form state
  const [clientName, setClientName] = useState('');
  const [niche, setNiche] = useState('');
  const [currency, setCurrency] = useState<CurrencyType>('USD');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [rows, setRows] = useState<AccountRowForm[]>([
    { accountName: '', bm1: '', bm2: '', bm3: '' },
  ]);

  // Dedicated shared contact fields for FB Page / FB Profile / Business Manager
  const [fullName, setFullName] = useState(profile.displayName || '');
  const [contactEmail, setContactEmail] = useState(profile.email || '');
  const [whatsappNumber, setWhatsappNumber] = useState('');

  // FB Page Access fields
  const [fbProfileUrl, setFbProfileUrl] = useState('');
  const [fbRegisteredEmail, setFbRegisteredEmail] = useState('');

  // Business Manager Access fields
  const [bmRegisteredEmail, setBmRegisteredEmail] = useState('');

  // Common order fields
  const [quantity, setQuantity] = useState(1);
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<{
    kind: Exclude<OrderFormKind, 'agency'>;
    pkgTitle: string;
    qty: number;
    totalUsd: number;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    const nextPkgId = initialPackage?.id || AGENCY_PKG_ID;
    setSelectedPkgId(nextPkgId);
    setFormKind(getOrderKind(nextPkgId));
    setFullName((prev) => prev || profile.displayName || '');
    setContactEmail((prev) => prev || profile.email || '');
    setQuantity(1);
    setError('');
    setConfirmedOrder(null);
  }, [initialPackage, open, profile.displayName, profile.email]);

  useEffect(() => {
    if (formKind !== 'agency') return;
    const safeCount = Math.min(5, Math.max(1, quantity));
    setRows((prev) => {
      if (prev.length === safeCount) return prev;
      if (prev.length < safeCount) {
        return [
          ...prev,
          ...Array.from({ length: safeCount - prev.length }, () => ({
            accountName: '',
            bm1: '',
            bm2: '',
            bm3: '',
          })),
        ];
      }
      return prev.slice(0, safeCount);
    });
  }, [quantity, formKind]);

  const switchFormKind = (nextKind: OrderFormKind) => {
    setFormKind(nextKind);
    setSelectedPkgId(KIND_DEFAULT_PKG[nextKind]);
    setQuantity(1);
    setError('');
  };

  const bmPackages = CATALOG_PACKAGES.filter((p) => BM_PKG_IDS.includes(p.id));
  const activePkg =
    CATALOG_PACKAGES.find((p) => p.id === selectedPkgId) || CATALOG_PACKAGES[0];
  const isLockedToInitial = Boolean(initialPackage);
  const meta = KIND_META[formKind];
  const MetaIcon = meta.icon;

  const totalCostInr = activePkg.priceInr * quantity;
  const totalCostUsd = Number((activePkg.priceUsd * quantity).toFixed(2));
  const totalReplacements = activePkg.replacements * quantity;
  const shortfallUsd = Math.max(0, Number((totalCostUsd - profile.walletUsd).toFixed(2)));
  const shortfallInr = Math.max(0, totalCostInr - profile.walletInr);
  const balanceRatio = Math.min(
    100,
    Math.round((profile.walletUsd / Math.max(totalCostUsd, 1)) * 100)
  );

  const updateRow = (index: number, field: keyof AccountRowForm, val: string) => {
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: val } : row))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (formKind === 'agency') {
      if (!niche) {
        setError('Please choose a niche for your ad account.');
        return;
      }
      for (let i = 0; i < rows.length; i++) {
        if (!rows[i].accountName.trim()) {
          setError(`Please enter an ad account name for Ad account ${i + 1}.`);
          return;
        }
        if (!rows[i].bm1.trim()) {
          setError(`Please enter at least BM ID 1 for Ad account ${i + 1}.`);
          return;
        }
      }
    } else {
      if (!fullName.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (!contactEmail.trim() || !contactEmail.includes('@')) {
        setError('Please enter a valid email address.');
        return;
      }
      if (!whatsappNumber.trim() || whatsappNumber.trim().length < 7) {
        setError('Please enter a valid WhatsApp number.');
        return;
      }
      if (formKind === 'fb_page') {
        if (!fbProfileUrl.trim()) {
          setError('Please enter your Facebook Profile URL.');
          return;
        }
        if (!fbRegisteredEmail.trim() || !fbRegisteredEmail.includes('@')) {
          setError('Please enter your Facebook Registered Email.');
          return;
        }
      }
      if (formKind === 'bm') {
        if (!bmRegisteredEmail.trim() || !bmRegisteredEmail.includes('@')) {
          setError('Please enter your Business Manager Registered Email.');
          return;
        }
      }
    }

    if (!agreed) {
      setError('Please accept the Terms & Conditions to continue.');
      return;
    }

    if (shortfallUsd > 0 || shortfallInr > 0) {
      const needUsd = Math.max(
        USDT_MIN_DEPOSIT_USD,
        Math.ceil(Math.max(shortfallUsd, shortfallInr / INR_PER_USD))
      );
      setError(
        `Insufficient USDT balance. Deposit at least ${formatUsd(needUsd)} via TRC20 / BEP20 to continue.`
      );
      return;
    }

    setSubmitting(true);
    try {
      let resolvedClientName = clientName.trim();
      let resolvedNiche = niche;
      let items: { accountName: string; bmIds: string[] }[] = [];

      if (formKind === 'agency') {
        items = rows.map((r) => ({
          accountName: r.accountName.trim(),
          bmIds: [r.bm1, r.bm2, r.bm3].map((b) => b.trim()).filter(Boolean),
        }));
      } else if (formKind === 'fb_page') {
        resolvedClientName = fullName.trim().slice(0, 80);
        resolvedNiche = `WA: ${whatsappNumber.trim()}`.slice(0, 60);
        const ids = [
          fbRegisteredEmail.trim(),
          fbProfileUrl.trim().replace(/^https?:\/\//i, ''),
          contactEmail.trim(),
        ]
          .filter(Boolean)
          .slice(0, 3);
        items = Array.from({ length: quantity }, (_, idx) => ({
          accountName: `${fullName.trim()} · FB Page #${idx + 1}`.slice(0, 100),
          bmIds: ids,
        }));
      } else if (formKind === 'fb_profile') {
        resolvedClientName = fullName.trim().slice(0, 80);
        resolvedNiche = `WA: ${whatsappNumber.trim()}`.slice(0, 60);
        const ids = [contactEmail.trim(), whatsappNumber.trim()].filter(Boolean).slice(0, 3);
        items = Array.from({ length: quantity }, (_, idx) => ({
          accountName: `${fullName.trim()} · FB Profile #${idx + 1}`.slice(0, 100),
          bmIds: ids,
        }));
      } else {
        resolvedClientName = fullName.trim().slice(0, 80);
        resolvedNiche = `WA: ${whatsappNumber.trim()}`.slice(0, 60);
        const ids = [
          bmRegisteredEmail.trim(),
          contactEmail.trim(),
          whatsappNumber.trim(),
        ]
          .filter(Boolean)
          .slice(0, 3);
        items = Array.from({ length: quantity }, (_, idx) => ({
          accountName: `${fullName.trim()} · ${activePkg.title} #${idx + 1}`.slice(0, 100),
          bmIds: ids,
        }));
      }

      const res = await issueAgencyAccounts({
        profile,
        clientName: resolvedClientName,
        niche: resolvedNiche,
        platform: activePkg.platform,
        planLabel: activePkg.title,
        currency,
        timezone,
        pricePerAccountInr: activePkg.priceInr,
        replacementsPerAccount: activePkg.replacements,
        autoActivate: formKind === 'agency',
        items,
      });

      const isAssetOrder =
        formKind === 'fb_page' || formKind === 'fb_profile' || formKind === 'bm';

      onSuccess(
        isAssetOrder
          ? 'Thank you for trusting BYOX! Your order is ready to be shown here.'
          : `Order placed: ${quantity} × ${activePkg.title}!`,
        res.newWalletInr,
        res.newWalletUsd,
        res.accountsCount
      );

      if (isAssetOrder) {
        setConfirmedOrder({
          kind: formKind,
          pkgTitle: activePkg.title,
          qty: quantity,
          totalUsd: totalCostUsd,
        });
      }

      setClientName('');
      setNiche('');
      setRows([{ accountName: '', bm1: '', bm2: '', bm3: '' }]);
      setWhatsappNumber('');
      setFbProfileUrl('');
      setFbRegisteredEmail('');
      setBmRegisteredEmail('');
      setQuantity(1);
      setAgreed(false);
      if (!isAssetOrder) {
        onClose();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message.slice(0, 140) : 'Failed to place order.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 text-sm text-[#070B14] dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/15 transition-colors';

  const sectionHeader = (num: string, title: string, desc?: string) => (
    <div className="pb-2 border-b border-slate-100 dark:border-slate-800">
      <div className="text-xs font-bold text-[#070B14] dark:text-white">
        {num}. {title}
      </div>
      {desc && <p className="text-[11px] text-slate-400 mt-0.5">{desc}</p>}
    </div>
  );

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#070B14]/70 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 28 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 20 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-[1040px] max-h-[94dvh] overflow-y-auto overscroll-contain bg-white dark:bg-slate-900 text-[#070B14] dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-t-[24px] sm:rounded-[28px] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.55)] grid grid-cols-1 lg:grid-cols-12"
          >
            {/* Left Column: Animated Confirmation OR Dedicated Form */}
            {confirmedOrder ? (
              <motion.div
                key="asset-order-confirmed"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-8 p-7 sm:p-10 flex flex-col items-center justify-center text-center min-h-[420px]"
              >
                <div className="relative mb-6 flex items-center justify-center">
                  <motion.span
                    initial={{ scale: 0.6, opacity: 0.7 }}
                    animate={{ scale: 1.55, opacity: 0 }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
                    aria-hidden="true"
                    className="absolute w-20 h-20 rounded-full bg-emerald-400/40"
                  />
                  <motion.div
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 22 }}
                    className="relative w-20 h-20 rounded-full bg-emerald-50 dark:bg-emerald-500/15 ring-2 ring-emerald-400/50 flex items-center justify-center shadow-[0_18px_40px_-12px_rgba(16,185,129,0.45)]"
                  >
                    <svg viewBox="0 0 36 36" className="w-10 h-10 text-emerald-600 dark:text-emerald-400" fill="none">
                      <motion.path
                        d="M9 18.5l6 6 12-13"
                        stroke="currentColor"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.55, delay: 0.15, ease: 'easeOut' }}
                      />
                    </svg>
                  </motion.div>
                </div>

                <motion.h2
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.2 }}
                  className="font-display font-extrabold text-2xl sm:text-3xl text-[#070B14] dark:text-white tracking-tight"
                >
                  Thank you for trusting BYOX
                </motion.h2>
                <motion.p
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.28 }}
                  className="text-sm sm:text-base font-medium text-emerald-700 dark:text-emerald-300 mt-2"
                >
                  Your order is ready to be shown here.
                </motion.p>
                <motion.p
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.34 }}
                  className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mt-2 leading-relaxed"
                >
                  {confirmedOrder.kind === 'fb_profile'
                    ? 'Our team has received your details and will provide your ID & password when you claim it.'
                    : confirmedOrder.kind === 'fb_page'
                      ? 'Our team has received your page details and will update your status live right here.'
                      : 'Our team has received your Business Manager request and will share your invite update live right here.'}
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.4 }}
                  className="mt-6 w-full max-w-sm rounded-2xl bg-[#F4F7FC] dark:bg-slate-800/70 ring-1 ring-slate-200/80 dark:ring-slate-700 p-4 flex items-center justify-between text-sm"
                >
                  <div className="text-left min-w-0">
                    <div className="font-bold text-[#070B14] dark:text-white truncate">
                      {confirmedOrder.pkgTitle}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Quantity: {confirmedOrder.qty}
                    </div>
                  </div>
                  <div className="text-right shrink-0 ml-3">
                    <div className="text-[10.5px] uppercase tracking-wider text-slate-400 font-semibold">
                      Paid
                    </div>
                    <div className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatUsd(confirmedOrder.totalUsd)}
                    </div>
                  </div>
                </motion.div>

                <motion.button
                  type="button"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.46 }}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    setConfirmedOrder(null);
                    onClose();
                  }}
                  className="mt-6 px-7 py-3 rounded-xl bg-[#0052FF] hover:bg-[#003ECC] text-white text-sm font-semibold shadow-[0_14px_30px_-10px_rgba(0,82,255,0.6)] transition-colors cursor-pointer"
                >
                  View My Order
                </motion.button>
              </motion.div>
            ) : (
            <form onSubmit={handleSubmit} className="lg:col-span-8 p-5 sm:p-8 space-y-5">
              {/* Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#EEF4FF] dark:bg-[#0052FF]/20 text-[#0052FF] dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                    <MetaIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#070B14] dark:text-white tracking-tight">
                      {meta.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                      {meta.subtitle}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close modal"
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Isolated Category Switcher (shown only when opened globally, not from a specific desk) */}
              {!isLockedToInitial && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                  {(['agency', 'fb_page', 'fb_profile', 'bm'] as const).map((kind) => {
                    const active = formKind === kind;
                    return (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => switchFormKind(kind)}
                        className={`relative py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap truncate ${
                          active
                            ? 'text-[#070B14] dark:text-white'
                            : 'text-slate-500 hover:text-[#070B14] dark:hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="orderFormCategoryTab"
                            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                            className="absolute inset-0 rounded-lg bg-white dark:bg-slate-900 shadow-xs"
                          />
                        )}
                        <span className="relative z-10">{KIND_META[kind].label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <AnimatePresence mode="wait">
                {/* ==================== 1. AGENCY AD ACCOUNT FORM ==================== */}
                {formKind === 'agency' && (
                  <motion.div
                    key="form-agency"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">
                          Client name
                        </label>
                        <input
                          type="text"
                          value={clientName}
                          onChange={(e) => setClientName(e.target.value)}
                          placeholder="e.g. Sonu bhai"
                          className={inputCls}
                        />
                        <p className="text-[11px] text-slate-400 mt-1">
                          Leave empty to use the ad account name.
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">
                          Niche
                        </label>
                        <select
                          required
                          value={niche}
                          onChange={(e) => setNiche(e.target.value)}
                          className={inputCls}
                        >
                          <option value="">Choose...</option>
                          {NICHES.map((item) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">
                          How many ad accounts?
                        </label>
                        <select
                          value={quantity}
                          onChange={(e) => setQuantity(Number(e.target.value))}
                          className={inputCls}
                        >
                          {[1, 2, 3, 4, 5].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">
                          Currency · Time zone
                        </label>
                        <div className="grid grid-cols-2 gap-2.5">
                          <select
                            value={currency}
                            onChange={(e) => setCurrency(e.target.value as CurrencyType)}
                            className={inputCls}
                          >
                            {CURRENCIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          <select
                            value={timezone}
                            onChange={(e) => setTimezone(e.target.value)}
                            className={inputCls}
                          >
                            {TIMEZONES.map((tz) => (
                              <option key={tz} value={tz}>
                                {tz}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3.5">
                      {rows.map((row, idx) => (
                        <div
                          key={idx}
                          className="rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3"
                        >
                          <div className="text-xs font-bold text-[#0052FF] dark:text-blue-400">
                            Ad account {idx + 1}
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1">
                              Ad account name
                            </label>
                            <input
                              type="text"
                              required
                              value={row.accountName}
                              onChange={(e) => updateRow(idx, 'accountName', e.target.value)}
                              placeholder="e.g. Cricket Channel"
                              className={inputCls}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1">
                              Business Manager (BM) IDs{' '}
                              <span className="font-normal text-slate-400">
                                1 required, up to 3
                              </span>
                            </label>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <input
                                type="text"
                                required
                                value={row.bm1}
                                onChange={(e) => updateRow(idx, 'bm1', e.target.value)}
                                placeholder="BM ID 1"
                                className={`${inputCls} font-mono text-xs`}
                              />
                              <input
                                type="text"
                                value={row.bm2}
                                onChange={(e) => updateRow(idx, 'bm2', e.target.value)}
                                placeholder="BM ID 2 (optional)"
                                className={`${inputCls} font-mono text-xs`}
                              />
                              <input
                                type="text"
                                value={row.bm3}
                                onChange={(e) => updateRow(idx, 'bm3', e.target.value)}
                                placeholder="BM ID 3 (optional)"
                                className={`${inputCls} font-mono text-xs`}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* ==================== 2. FB PAGE ORDER FORM ==================== */}
                {formKind === 'fb_page' && (
                  <motion.div
                    key="form-fb-page"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-5"
                  >
                    <div className="space-y-3.5">
                      {sectionHeader('1', 'Contact Information')}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">Full Name</label>
                          <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Enter your full name"
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">
                            WhatsApp Number
                          </label>
                          <input
                            type="tel"
                            required
                            value={whatsappNumber}
                            onChange={(e) => setWhatsappNumber(e.target.value)}
                            placeholder="+91 98765 43210"
                            className={`${inputCls} font-mono`}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">
                          Email Address
                        </label>
                        <input
                          type="email"
                          required
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="you@example.com"
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div className="space-y-3.5">
                      {sectionHeader(
                        '2',
                        'Facebook Page Access',
                        'Required to transfer page admin access directly to your profile.'
                      )}
                      <div>
                        <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">
                          Facebook Profile URL
                        </label>
                        <input
                          type="text"
                          required
                          value={fbProfileUrl}
                          onChange={(e) => setFbProfileUrl(e.target.value)}
                          placeholder="https://facebook.com/your.profile"
                          className={`${inputCls} font-mono text-xs`}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">
                          Facebook Registered Email
                        </label>
                        <input
                          type="email"
                          required
                          value={fbRegisteredEmail}
                          onChange={(e) => setFbRegisteredEmail(e.target.value)}
                          placeholder="fb-login@example.com"
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div className="space-y-3.5">
                      {sectionHeader('3', 'Order Information')}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">
                            Service Required
                          </label>
                          <div className="w-full px-3.5 py-2.5 rounded-xl border border-[#0052FF]/30 bg-[#EEF4FF]/60 dark:bg-[#0052FF]/15 text-sm font-semibold text-[#070B14] dark:text-white flex items-center justify-between gap-2">
                            <span className="truncate">{activePkg.title}</span>
                            <span className="font-mono text-xs font-bold text-[#0052FF] dark:text-blue-400 shrink-0">
                              {formatUsd(activePkg.priceUsd).replace('.00', '')}
                            </span>
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">Quantity</label>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            required
                            value={quantity}
                            onChange={(e) =>
                              setQuantity(Math.min(20, Math.max(1, Number(e.target.value) || 1)))
                            }
                            className={`${inputCls} font-mono font-bold tabular-nums`}
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* ==================== 3. FB PROFILE (ACCOUNT WITH MAIL) FORM ==================== */}
                {formKind === 'fb_profile' && (
                  <motion.div
                    key="form-fb-profile"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-5"
                  >
                    <div className="space-y-3.5">
                      {sectionHeader(
                        '1',
                        'Contact Information',
                        'Where we deliver your verified FB profile and original email login.'
                      )}
                      <div>
                        <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">Full Name</label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Enter your full name"
                          className={inputCls}
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">
                            Email Address
                          </label>
                          <input
                            type="email"
                            required
                            value={contactEmail}
                            onChange={(e) => setContactEmail(e.target.value)}
                            placeholder="you@example.com"
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">
                            WhatsApp Number
                          </label>
                          <input
                            type="tel"
                            required
                            value={whatsappNumber}
                            onChange={(e) => setWhatsappNumber(e.target.value)}
                            placeholder="+91 98765 43210"
                            className={`${inputCls} font-mono`}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3.5">
                      {sectionHeader('2', 'Order Information')}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">
                            Service Required
                          </label>
                          <div className="w-full px-3.5 py-2.5 rounded-xl border border-[#0052FF]/30 bg-[#EEF4FF]/60 dark:bg-[#0052FF]/15 text-sm font-semibold text-[#070B14] dark:text-white flex items-center justify-between gap-2">
                            <span className="truncate">{activePkg.title}</span>
                            <span className="font-mono text-xs font-bold text-[#0052FF] dark:text-blue-400 shrink-0">
                              {formatUsd(activePkg.priceUsd).replace('.00', '')}
                            </span>
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">Quantity</label>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            required
                            value={quantity}
                            onChange={(e) =>
                              setQuantity(Math.min(20, Math.max(1, Number(e.target.value) || 1)))
                            }
                            className={`${inputCls} font-mono font-bold tabular-nums`}
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* ==================== 4. BUSINESS MANAGER (BM) FORM ==================== */}
                {formKind === 'bm' && (
                  <motion.div
                    key="form-bm"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-5"
                  >
                    <div className="space-y-3.5">
                      {sectionHeader('1', 'Contact Information')}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">Full Name</label>
                          <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Enter your full name"
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">
                            WhatsApp Number
                          </label>
                          <input
                            type="tel"
                            required
                            value={whatsappNumber}
                            onChange={(e) => setWhatsappNumber(e.target.value)}
                            placeholder="+91 98765 43210"
                            className={`${inputCls} font-mono`}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">
                          Email Address
                        </label>
                        <input
                          type="email"
                          required
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="you@example.com"
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div className="space-y-3.5">
                      {sectionHeader(
                        '2',
                        'Business Manager Access',
                        'We send your BM admin invitation link to this email.'
                      )}
                      <div>
                        <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">
                          Registered Email
                        </label>
                        <input
                          type="email"
                          required
                          value={bmRegisteredEmail}
                          onChange={(e) => setBmRegisteredEmail(e.target.value)}
                          placeholder="bm-admin@example.com"
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div className="space-y-3.5">
                      {sectionHeader('3', 'Order Information')}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {bmPackages.map((pkg) => {
                          const selected = pkg.id === activePkg.id;
                          return (
                            <button
                              key={pkg.id}
                              type="button"
                              onClick={() => setSelectedPkgId(pkg.id)}
                              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                                selected
                                  ? 'border-[#0052FF] bg-[#EEF4FF] dark:bg-[#0052FF]/15 shadow-xs'
                                  : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                              }`}
                            >
                              <div className="text-xs font-bold text-[#070B14] dark:text-white truncate">
                                {pkg.title}
                              </div>
                              <div className="flex items-center justify-between mt-1">
                                <span className="font-mono text-xs font-extrabold text-[#0052FF] dark:text-blue-400 tabular-nums">
                                  {formatUsd(pkg.priceUsd).replace('.00', '')}
                                </span>
                                <span className="text-[10px] text-slate-500">{pkg.spendTier}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="max-w-[160px]">
                        <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">Quantity</label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          required
                          value={quantity}
                          onChange={(e) =>
                            setQuantity(Math.min(20, Math.max(1, Number(e.target.value) || 1)))
                          }
                          className={`${inputCls} font-mono font-bold tabular-nums`}
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Terms & Submit */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <label className="flex items-center gap-2.5 text-sm text-[#070B14] dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-[#0052FF] text-[#0052FF] focus:ring-[#0052FF]"
                  />
                  <span>
                    I agree to the{' '}
                    <span className="text-[#FF5B22] font-semibold">Terms &amp; Conditions</span>
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="byox-btn-shine w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 sm:py-3 rounded-xl bg-[#FF5B22] hover:bg-[#E64D17] text-white text-sm font-bold transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {formKind === 'agency'
                    ? `Issue · ${formatUsd(totalCostUsd)}`
                    : `Place order · ${formatUsd(totalCostUsd)}`}
                </button>
              </div>
            </form>
            )}

            {/* Right Live Preview Column */}
            <div className="lg:col-span-4 relative bg-[#070B14] text-white p-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:p-7 flex flex-col justify-between overflow-hidden lg:rounded-r-[28px]">
              <img
                src={DARK_WAVE}
                alt=""
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#070B14]/70 via-[#070B14]/80 to-[#070B14]/95" />

              <div className="relative z-10 space-y-5">
                <div className="text-xs font-semibold text-[#60A5FA]">
                  Live order summary
                </div>

                {/* Live card tailored per form kind */}
                <div className="rounded-2xl bg-white/10 backdrop-blur-xl border border-white/15 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center">
                      <PlatformIcon platform={activePkg.platform} className="w-6 h-6" />
                    </div>
                    <span className="font-mono text-xs text-emerald-300 font-semibold">
                      {activePkg.replacements > 0
                        ? `${quantity} + ${totalReplacements} repl.`
                        : activePkg.badge || activePkg.spendTier}
                    </span>
                  </div>
                  <div>
                    <div className="font-display font-bold text-lg leading-tight truncate">
                      {formKind === 'agency'
                        ? rows[0]?.accountName.trim() || activePkg.title
                        : activePkg.title}
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5 truncate">
                      {formKind === 'agency'
                        ? `${clientName.trim() || 'Client group'} · ${niche || 'Choose niche'}`
                        : `${fullName.trim() || 'Your full name'} · ${whatsappNumber.trim() || 'WhatsApp'}`}
                    </div>
                  </div>
                  <div className="pt-3 border-t border-white/10 flex justify-between font-mono text-xs gap-2">
                    {formKind === 'agency' ? (
                      <>
                        <span className="text-slate-300">{currency}</span>
                        <span className="text-slate-300 truncate">{timezone}</span>
                      </>
                    ) : formKind === 'fb_page' ? (
                      <span className="text-slate-300 truncate">
                        {fbRegisteredEmail.trim() || fbProfileUrl.trim() || 'FB access pending'}
                      </span>
                    ) : formKind === 'bm' ? (
                      <span className="text-slate-300 truncate">
                        {bmRegisteredEmail.trim() || 'BM email pending'}
                      </span>
                    ) : (
                      <span className="text-slate-300 truncate">
                        {contactEmail.trim() || 'Delivery email pending'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Order pricing breakdown */}
                <div className="space-y-2.5 text-sm pt-2">
                  <div className="flex justify-between text-slate-300">
                    <span>Unit price</span>
                    <span className="font-mono tabular-nums">
                      {formatUsd(activePkg.priceUsd)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Quantity ({quantity})</span>
                    <span className="font-mono tabular-nums">{formatUsd(totalCostUsd)}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>
                      {activePkg.replacements > 0 ? 'Replacement pool' : 'Delivery time'}
                    </span>
                    <span className="font-mono tabular-nums">
                      {activePkg.replacements > 0
                        ? `${totalReplacements} included`
                        : activePkg.deliveryTime}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-white/15 flex justify-between font-bold text-lg">
                    <span>Total</span>
                    <span className="font-mono tabular-nums text-[#FF7A45]">
                      {formatUsd(totalCostUsd)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Wallet meter */}
              <div className="relative z-10 mt-6 rounded-2xl bg-white/8 border border-white/12 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <Wallet className="w-3.5 h-3.5 text-[#60A5FA]" />
                    Wallet balance
                  </span>
                  <span className="font-mono font-bold tabular-nums">
                    {formatUsd(profile.walletUsd)}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      shortfallUsd > 0 ? 'bg-[#FF5B22]' : 'bg-emerald-400'
                    }`}
                    style={{ width: `${balanceRatio}%` }}
                  />
                </div>
                {shortfallUsd > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenTopUp(
                        Math.max(
                          USDT_MIN_DEPOSIT_USD,
                          Math.ceil(Math.max(shortfallUsd, shortfallInr / INR_PER_USD))
                        )
                      )
                    }
                    className="w-full py-2 rounded-lg bg-[#26A17B] text-white text-xs font-bold hover:bg-[#1E8A68] transition-colors cursor-pointer"
                  >
                    Deposit USDT (min ${USDT_MIN_DEPOSIT_USD})
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs text-emerald-300 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Ready to process
                  </div>
                )}
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 pt-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {meta.footerNote}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
