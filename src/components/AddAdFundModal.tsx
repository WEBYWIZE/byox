import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { AgencyAdAccount, UserProfile } from '../types';
import { fundAdAccountFromWallet } from '../lib/store';
import { formatUsd } from '../data/catalog';
import { PlatformIcon } from './BrandMark';

interface AddAdFundModalProps {
  account: AgencyAdAccount | null;
  profile: UserProfile;
  onClose: () => void;
  onSuccess: (msg: string) => Promise<void> | void;
  onOpenTopUp: (suggested?: number) => void;
}

const MIN_AD_FUND = 100;
const PRESET_AMOUNTS = [100, 250, 500, 1000, 2500];

const RollingUsd: React.FC<{ value: number; className?: string }> = ({ value, className }) => {
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    let raf = 0;
    const from = display;
    const start = performance.now();
    const duration = 420;
    const tick = (now: number) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 4);
      setDisplay(from + (value - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <span className={className}>{formatUsd(display)}</span>;
};

export const AddAdFundModal: React.FC<AddAdFundModalProps> = ({
  account,
  profile,
  onClose,
  onSuccess,
  onOpenTopUp,
}) => {
  const [amountStr, setAmountStr] = useState('100');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<{
    fundedAmount: number;
    newAdBalanceUsd: number;
    newWalletUsd: number;
    referenceId: string;
    accountName: string;
  } | null>(null);

  useEffect(() => {
    if (account) {
      setAmountStr('100');
      setError('');
      setReceipt(null);
      setSubmitting(false);
    }
  }, [account]);

  const parsedAmount = Number(amountStr);
  const isValidNumber = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const belowMin = !isValidNumber || parsedAmount < MIN_AD_FUND;
  const aboveMax = isValidNumber && parsedAmount > 100000;
  const insufficient = isValidNumber && parsedAmount > profile.walletUsd + 0.001;
  const currentAdBal = Number(account?.adBalanceUsd ?? 0);
  const previewAdBal = isValidNumber && !belowMin ? currentAdBal + parsedAmount : currentAdBal;
  const previewWallet =
    isValidNumber && !belowMin ? Math.max(0, profile.walletUsd - parsedAmount) : profile.walletUsd;
  const shortfall = Math.max(MIN_AD_FUND, Math.ceil((parsedAmount || MIN_AD_FUND) - profile.walletUsd));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    setError('');
    if (belowMin) {
      setError(`Minimum ad fund top-up is $${MIN_AD_FUND} USDT.`);
      return;
    }
    if (aboveMax) {
      setError('Maximum single top-up is $100,000 USDT.');
      return;
    }
    if (insufficient) {
      setError(`Insufficient wallet balance. Please deposit at least $${shortfall} USDT first.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fundAdAccountFromWallet(profile, account, parsedAmount);
      setReceipt({
        fundedAmount: parsedAmount,
        newAdBalanceUsd: res.newAdBalanceUsd,
        newWalletUsd: res.newWalletUsd,
        referenceId: res.referenceId,
        accountName: account.accountName,
      });
      await onSuccess(
        `Added ${formatUsd(parsedAmount)} USDT to ${account.accountName} · Ref ${res.referenceId}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add fund right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {account && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !submitting && onClose()}
            className="absolute inset-0 bg-[#070B14]/65 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="relative z-10 w-full max-w-[480px] max-h-[92vh] overflow-y-auto bg-white dark:bg-[#0B101B] text-[#070B14] dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-[0_32px_90px_-24px_rgba(7,11,20,0.6)]"
          >
            {receipt ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center space-y-5 py-2"
              >
                <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
                  <motion.div
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1.25, opacity: 0 }}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                    className="absolute inset-0 rounded-full bg-emerald-500/25"
                  />
                  <div className="w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-500/15 ring-1 ring-emerald-200 dark:ring-emerald-500/30 flex items-center justify-center">
                    <svg
                      viewBox="0 0 52 52"
                      className="w-10 h-10 text-emerald-600 dark:text-emerald-400"
                      fill="none"
                    >
                      <motion.circle
                        cx="26"
                        cy="26"
                        r="22"
                        stroke="currentColor"
                        strokeWidth="3"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.45, ease: 'easeOut' }}
                      />
                      <motion.path
                        d="M15 27l7 7 15-15"
                        stroke="currentColor"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.35, delay: 0.28, ease: 'easeOut' }}
                      />
                    </svg>
                  </div>
                </div>

                <div>
                  <h3 className="font-display font-extrabold text-xl text-[#070B14] dark:text-white">
                    Fund Added Successfully
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Deducted from your wallet &amp; recorded in your ledger.
                  </p>
                </div>

                <div className="rounded-2xl bg-[#F4F7FC] dark:bg-slate-800/70 ring-1 ring-slate-200/80 dark:ring-slate-700 p-4 space-y-2.5 text-left text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Ad Account</span>
                    <span className="font-bold text-[#070B14] dark:text-white truncate max-w-[220px]">
                      {receipt.accountName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Amount Added</span>
                    <span className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      +{formatUsd(receipt.fundedAmount)} USDT
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">New Ad Balance</span>
                    <span className="font-mono font-bold text-[#070B14] dark:text-white tabular-nums">
                      {formatUsd(receipt.newAdBalanceUsd)} USDT
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700">
                    <span className="text-slate-500">Remaining Wallet</span>
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                      {formatUsd(receipt.newWalletUsd)} USDT
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Ledger Reference</span>
                    <span className="font-mono font-semibold text-[#0052FF] dark:text-blue-400">
                      {receipt.referenceId}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-3 rounded-xl bg-[#0052FF] hover:bg-[#003ECC] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Done
                </button>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      <Wallet className="w-3.5 h-3.5" />
                      Add Fund from Wallet
                    </div>
                    <h3 className="font-display font-extrabold text-xl text-[#070B14] dark:text-white mt-0.5">
                      Top up ad account
                    </h3>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={onClose}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Target Ad Account Obsidian Card */}
                <div className="rounded-2xl bg-[#070B14] dark:bg-slate-950 ring-1 ring-slate-800 p-4 text-white flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                      <PlatformIcon platform={account.platform} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm truncate">
                        {account.accountName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400 truncate mt-0.5">
                        {account.externalAccountId || 'Active account'}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      Ad Balance
                    </div>
                    <RollingUsd
                      value={currentAdBal}
                      className="font-mono font-extrabold text-base text-emerald-400 tabular-nums"
                    />
                  </div>
                </div>

                {/* Quick Presets with sliding highlight */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#070B14] dark:text-white">
                      Select Amount (USDT)
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#EEF4FF] dark:bg-[#0052FF]/20 text-[#0052FF] dark:text-blue-300 font-bold text-[10.5px]">
                      Min $100
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                    {PRESET_AMOUNTS.map((amt) => {
                      const active = Number(amountStr) === amt;
                      return (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => {
                            setAmountStr(String(amt));
                            setError('');
                          }}
                          className={`relative py-2 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                            active
                              ? 'text-white'
                              : 'text-slate-600 dark:text-slate-300 hover:text-[#070B14] dark:hover:text-white'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="adFundPresetPill"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                              className="absolute inset-0 rounded-lg bg-[#0052FF] shadow-xs"
                            />
                          )}
                          <span className="relative z-10">${amt.toLocaleString('en-US')}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Amount Input */}
                <div className="space-y-1.5">
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 font-mono font-bold text-lg text-slate-400">
                      $
                    </span>
                    <input
                      type="number"
                      min={MIN_AD_FUND}
                      step="1"
                      max={100000}
                      value={amountStr}
                      onChange={(e) => {
                        setAmountStr(e.target.value);
                        setError('');
                      }}
                      placeholder="100"
                      className="w-full pl-9 pr-16 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono font-extrabold text-xl text-[#070B14] dark:text-white tabular-nums focus:outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/15"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      USDT
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Deducted instantly from your BYOX wallet ledger. Minimum $100 USDT per transfer.
                  </p>
                </div>

                {/* Live Before → After Summary */}
                <div className="rounded-2xl bg-[#F4F7FC] dark:bg-slate-800/65 ring-1 ring-slate-200/80 dark:ring-slate-700 p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">BYOX Wallet</span>
                    <div className="flex items-center gap-1.5 font-mono font-bold tabular-nums">
                      <span className="text-slate-600 dark:text-slate-300">
                        {formatUsd(profile.walletUsd)}
                      </span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                      <span
                        className={
                          insufficient
                            ? 'text-red-500'
                            : 'text-[#070B14] dark:text-white'
                        }
                      >
                        {formatUsd(previewWallet)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Ad Account Balance</span>
                    <div className="flex items-center gap-1.5 font-mono font-bold tabular-nums">
                      <span className="text-slate-600 dark:text-slate-300">
                        {formatUsd(currentAdBal)}
                      </span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                      <RollingUsd
                        value={previewAdBal}
                        className="text-emerald-600 dark:text-emerald-400"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 pt-1.5 border-t border-slate-200/70 dark:border-slate-700 text-[11px] text-slate-500">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    Zero fee · Atomic wallet debit &amp; instant ledger receipt
                  </div>
                </div>

                {/* Error / Insufficient Balance Callout */}
                {(error || insufficient) && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl bg-red-50 dark:bg-red-500/10 ring-1 ring-red-200 dark:ring-red-500/30 p-3 flex items-start justify-between gap-3 text-xs text-red-700 dark:text-red-300"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        {error ||
                          `Your wallet has ${formatUsd(profile.walletUsd)} USDT. Deposit ${formatUsd(shortfall)} more to add ${formatUsd(parsedAmount)}.`}
                      </span>
                    </div>
                    {insufficient && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenTopUp(shortfall);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#26A17B] hover:bg-[#1E8A68] text-white font-semibold whitespace-nowrap cursor-pointer shrink-0"
                      >
                        + Deposit
                      </button>
                    )}
                  </motion.div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={onClose}
                    className="px-4 py-3 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <motion.button
                    type="submit"
                    whileHover={{ scale: submitting || belowMin || insufficient ? 1 : 1.01 }}
                    whileTap={{ scale: submitting || belowMin || insufficient ? 1 : 0.98 }}
                    disabled={submitting || belowMin || aboveMax || insufficient}
                    className="byox-btn-shine flex-1 py-3 rounded-xl bg-gradient-to-r from-[#0052FF] to-[#003ECC] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_14px_28px_-12px_rgba(0,82,255,0.55)] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Add {isValidNumber && !belowMin ? formatUsd(parsedAmount) : '$100'} Fund
                      </>
                    )}
                  </motion.button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
