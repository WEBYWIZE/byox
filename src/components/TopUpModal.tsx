import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  X,
} from 'lucide-react';
import {
  USDT_FEE_PERCENT,
  USDT_MIN_DEPOSIT_USD,
  USDT_NETWORKS,
  formatUsd,
} from '../data/catalog';
import { PaymentConfig, UsdtNetwork, UserProfile } from '../types';
import { submitUsdtDeposit } from '../lib/store';

interface TopUpModalProps {
  open: boolean;
  suggestedAmountUsd?: number;
  profile: UserProfile;
  paymentConfig?: PaymentConfig;
  onClose: () => void;
  onSubmitted: (message: string) => void;
}

const PRESETS_USD = [100, 250, 500, 1000];
const SESSION_SECONDS = 30 * 60;

const STEPS = [
  { id: 'amount', number: 1, label: 'Amount' },
  { id: 'pay', number: 2, label: 'Transfer' },
  { id: 'receipt', number: 3, label: 'Submitted' },
] as const;

function TetherMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M5.75 6.5h12.5v2.35h-4.95v1.62c2.92.15 5.12.78 5.12 1.54 0 .77-2.2 1.4-5.12 1.55v4.94h-2.6v-4.94c-2.92-.15-5.12-.78-5.12-1.55 0-.76 2.2-1.39 5.12-1.54V8.85H5.75V6.5Zm6.25 6.23c2.42 0 4.38-.36 4.38-.8 0-.44-1.96-.8-4.38-.8-2.42 0-4.38.36-4.38.8 0 .44 1.96.8 4.38.8Z"
        fill="currentColor"
      />
    </svg>
  );
}

function NetworkGlyph({ network }: { network: UsdtNetwork }) {
  if (network === 'TRC20') {
    return (
      <div className="w-7 h-7 rounded-lg bg-[#EF0027]/[0.08] dark:bg-[#EF0027]/15 text-[#D90024] dark:text-[#FF5A6E] flex items-center justify-center shrink-0">
        <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4" aria-hidden="true">
          <path
            d="M4.5 5.2L19.6 8.1l-7.2 11.4L4.5 5.2Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M4.5 5.2l8.4 6.2 6.7-3.3M12.9 11.4l-.5 8.1"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }
  return (
    <div className="w-7 h-7 rounded-lg bg-[#F0B90B]/[0.14] dark:bg-[#F0B90B]/20 text-[#A87900] dark:text-[#F5C842] flex items-center justify-center shrink-0">
      <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4" aria-hidden="true">
        <path
          d="M12 4.5l3.6 3.6-1.9 1.9L12 8.3 10.3 10 8.4 8.1 12 4.5ZM12 19.5l-3.6-3.6 1.9-1.9L12 15.7l1.7-1.7 1.9 1.9L12 19.5ZM6.5 10l1.9 1.9-1.9 1.9-1.9-1.9L6.5 10ZM17.5 10l1.9 1.9-1.9 1.9-1.9-1.9 1.9-1.9ZM12 10.2l1.8 1.8-1.8 1.8-1.8-1.8 1.8-1.8Z"
          fill="currentColor"
        />
      </svg>
    </div>
  );
}

function formatPlainAmount(value: number): string {
  const safe = Number.isFinite(value) && value >= 0 ? value : 0;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

const AnimatedUsdValue: React.FC<{ value: number; duration?: number }> = ({
  value,
  duration = 280,
}) => {
  const [display, setDisplay] = useState(value);
  const prevRef = React.useRef(value);

  useEffect(() => {
    const from = prevRef.current;
    const to = Number.isFinite(value) ? value : 0;
    if (Math.abs(to - from) < 0.005) {
      setDisplay(to);
      prevRef.current = to;
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(from + (to - from) * eased);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevRef.current = to;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <>{formatUsd(display)}</>;
};

const SPRING_FAST = { type: 'spring' as const, stiffness: 460, damping: 34 };

export const TopUpModal: React.FC<TopUpModalProps> = ({
  open,
  suggestedAmountUsd,
  profile,
  paymentConfig,
  onClose,
  onSubmitted,
}) => {
  const liveFeePercent = paymentConfig ? paymentConfig.feePercent : USDT_FEE_PERCENT;
  const liveMinDepositUsd = paymentConfig ? paymentConfig.minDepositUsd : USDT_MIN_DEPOSIT_USD;
  const liveAddresses: Record<UsdtNetwork, string> = {
    TRC20: paymentConfig?.trc20Address || USDT_NETWORKS.TRC20.address,
    BEP20: paymentConfig?.bep20Address || USDT_NETWORKS.BEP20.address,
  };

  const [step, setStep] = useState<'amount' | 'pay' | 'receipt'>('amount');
  const [network, setNetwork] = useState<UsdtNetwork>('TRC20');
  const [amountUsd, setAmountUsd] = useState<number>(
    Math.max(liveMinDepositUsd, suggestedAmountUsd || 250)
  );
  const [txHash, setTxHash] = useState('');
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(SESSION_SECONDS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<{
    referenceId: string;
    txHash: string;
    network: UsdtNetwork;
    sentUsd: number;
    feeUsd: number;
    netUsd: number;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setStep('amount');
      setError('');
      setTxHash('');
      setReceipt(null);
      setCopiedAddr(false);
      setCopiedRef(false);
      setSecondsLeft(SESSION_SECONDS);
      setAmountUsd(Math.max(liveMinDepositUsd, suggestedAmountUsd || 250));
    }
  }, [open, suggestedAmountUsd, liveMinDepositUsd]);

  useEffect(() => {
    if (!open || step !== 'pay') return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, step]);

  const activeNet = USDT_NETWORKS[network];
  const activeAddress = liveAddresses[network];
  const safeAmount = Number.isFinite(amountUsd) && amountUsd > 0 ? amountUsd : 0;
  const feeUsd = Number(((safeAmount * liveFeePercent) / 100).toFixed(2));
  const netUsd = Number(Math.max(0, safeAmount - feeUsd).toFixed(2));

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const timerPct = Math.round((secondsLeft / SESSION_SECONDS) * 100);
  const currentStepIdx = STEPS.findIndex((s) => s.id === step);

  const handleCopyAddress = () => {
    navigator.clipboard?.writeText(activeAddress).catch(() => {});
    setCopiedAddr(true);
    setTimeout(() => setCopiedAddr(false), 1800);
  };

  const handleCopyRef = (ref: string) => {
    navigator.clipboard?.writeText(ref).catch(() => {});
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 1800);
  };

  const handleProceedToPay = () => {
    setError('');
    if (!Number.isFinite(amountUsd) || amountUsd < liveMinDepositUsd) {
      setError(`Minimum USDT deposit is $${liveMinDepositUsd}.`);
      return;
    }
    setSecondsLeft(SESSION_SECONDS);
    setStep('pay');
  };

  const handleSubmitTx = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const clean = txHash.trim();
    if (clean.length < 12) {
      setError('Please enter a valid Transaction ID / Hash (at least 12 characters).');
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitUsdtDeposit({
        profile,
        amountUsd: safeAmount,
        network,
        feePercent: liveFeePercent,
        txHash: clean,
      });
      setReceipt({
        referenceId: res.referenceId,
        txHash: clean,
        network,
        sentUsd: safeAmount,
        feeUsd: res.feeUsd,
        netUsd: res.netUsd,
      });
      setStep('receipt');
      onSubmitted(`Deposit ${res.referenceId} submitted for verification!`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message.slice(0, 140) : 'Could not submit deposit.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto font-sans antialiased"
          role="dialog"
          aria-modal="true"
          aria-labelledby="byox-usdt-gateway-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#060912]/65 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 22 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 14 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="relative z-10 w-full max-w-[492px] max-h-[94dvh] overflow-y-auto bg-white dark:bg-[#0D111A] text-[#070B14] dark:text-slate-100 border border-slate-200/90 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-[0_32px_80px_-24px_rgba(7,11,20,0.45)] pb-[env(safe-area-inset-bottom)]"
          >
            {/* Header */}
            <div className="sticky top-0 z-20 bg-white/95 dark:bg-[#0D111A]/95 backdrop-blur-md px-6 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800/90">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <motion.div
                    initial={{ scale: 0.85, rotate: -6 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={SPRING_FAST}
                    whileHover={{ scale: 1.06 }}
                    className="w-10 h-10 rounded-xl bg-[#1F9D77] text-white flex items-center justify-center shrink-0 shadow-[0_6px_18px_-6px_rgba(31,157,119,0.55)]"
                  >
                    <TetherMark className="w-6 h-6" />
                  </motion.div>
                  <div className="min-w-0">
                    <h2
                      id="byox-usdt-gateway-title"
                      className="font-sans text-[17px] font-semibold tracking-[-0.02em] text-[#0A0F1C] dark:text-white leading-snug truncate"
                    >
                      BYOX USDT Gateway
                    </h2>
                    <p className="text-[12.5px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5 truncate">
                      Balance <span className="font-medium text-slate-700 dark:text-slate-200">{formatUsd(profile.walletUsd)}</span>
                      <span className="mx-1.5 text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                      TRC20 &amp; BEP20
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close payment gateway"
                  className="w-9 h-9 -mr-1.5 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0052FF]/40"
                >
                  <X className="w-[18px] h-[18px]" />
                </button>
              </div>

              {/* Clean Checkout Stepper */}
              <div className="mt-5 flex items-center gap-2">
                {STEPS.map((s, idx) => {
                  const isCompleted = idx < currentStepIdx;
                  const isActive = idx === currentStepIdx;
                  return (
                    <React.Fragment key={s.id}>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`w-5 h-5 rounded-full text-[11px] font-semibold flex items-center justify-center tabular-nums transition-colors ${
                            isCompleted
                              ? 'bg-[#0A0F1C] text-white dark:bg-white dark:text-[#0A0F1C]'
                              : isActive
                                ? 'bg-[#0052FF] text-white'
                                : 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                          }`}
                        >
                          {isCompleted ? <Check className="w-3 h-3 stroke-[2.5]" /> : s.number}
                        </span>
                        <span
                          className={`text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                            isActive
                              ? 'text-[#0A0F1C] dark:text-white'
                              : isCompleted
                                ? 'text-slate-600 dark:text-slate-300'
                                : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {s.label}
                        </span>
                      </div>
                      {idx < STEPS.length - 1 && (
                        <span className="relative flex-1 h-[2px] rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                          <motion.span
                            initial={false}
                            animate={{ scaleX: idx < currentStepIdx ? 1 : 0 }}
                            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                            className="absolute inset-0 origin-left bg-[#0052FF] dark:bg-blue-400"
                          />
                        </span>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            {/* Body */}
            <div className="p-6">
              {error && (
                <div className="mb-5 px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200/80 dark:border-red-900/70 text-[12.5px] text-red-700 dark:text-red-300 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <AnimatePresence mode="wait">
                {/* === STEP 1: AMOUNT & NETWORK === */}
                {step === 'amount' && (
                  <motion.div
                    key="step-amount"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-6"
                  >
                    {/* Network Selector */}
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <label className="text-[13px] font-medium text-slate-700 dark:text-slate-200">
                          Network
                        </label>
                        <span className="text-[12px] text-slate-400 dark:text-slate-500">
                          USDT stablecoin
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        {(['TRC20', 'BEP20'] as const).map((netKey) => {
                          const net = USDT_NETWORKS[netKey];
                          const active = network === netKey;
                          const shortChain = netKey === 'TRC20' ? 'Tron network' : 'BNB Smart Chain';
                          const feeText = netKey === 'TRC20' ? '~$1 gas fee' : '~$0.20 gas fee';
                          return (
                            <motion.button
                              key={netKey}
                              type="button"
                              whileTap={{ scale: 0.985 }}
                              onClick={() => setNetwork(netKey)}
                              aria-pressed={active}
                              className={`relative group p-3.5 rounded-xl border text-left transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0052FF]/40 ${
                                active
                                  ? 'border-transparent bg-[#0052FF]/[0.035] dark:bg-[#0052FF]/12'
                                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700'
                              }`}
                            >
                              {active && (
                                <motion.span
                                  layoutId="byoxUsdtNetworkRing"
                                  transition={SPRING_FAST}
                                  className="pointer-events-none absolute inset-0 rounded-xl border-[1.5px] border-[#0052FF] ring-2 ring-[#0052FF]/15"
                                />
                              )}
                              <div className="relative z-10 flex items-center justify-between gap-2 mb-2.5">
                                <div className="flex items-center gap-2 min-w-0">
                                  <NetworkGlyph network={netKey} />
                                  <span className="text-[14px] font-semibold tracking-[-0.01em] text-[#0A0F1C] dark:text-white whitespace-nowrap">
                                    {net.shortLabel}
                                  </span>
                                </div>
                                <span
                                  className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                    active
                                      ? 'border-[#0052FF] bg-[#0052FF]'
                                      : 'border-slate-300 dark:border-slate-600'
                                  }`}
                                >
                                  <AnimatePresence>
                                    {active && (
                                      <motion.span
                                        initial={{ scale: 0 }}
                                        animate={{ scale: 1 }}
                                        exit={{ scale: 0 }}
                                        transition={SPRING_FAST}
                                        className="w-1.5 h-1.5 rounded-full bg-white"
                                      />
                                    )}
                                  </AnimatePresence>
                                </span>
                              </div>
                              <div className="relative z-10 text-[12.5px] font-medium text-slate-600 dark:text-slate-300 leading-tight">
                                {shortChain}
                              </div>
                              <div className="relative z-10 text-[11.5px] text-slate-400 dark:text-slate-500 mt-1 tabular-nums">
                                {feeText}
                              </div>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Deposit Amount */}
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <label
                          htmlFor="byox-deposit-amount"
                          className="text-[13px] font-medium text-slate-700 dark:text-slate-200"
                        >
                          Deposit amount
                        </label>
                        <span className="text-[12px] text-slate-400 dark:text-slate-500 tabular-nums">
                          Minimum ${liveMinDepositUsd}
                        </span>
                      </div>

                      <div className="relative flex items-center rounded-xl border border-slate-200 dark:border-slate-700/90 bg-white dark:bg-slate-900/60 focus-within:border-[#0052FF] focus-within:ring-4 focus-within:ring-[#0052FF]/10 transition-all">
                        <span className="pl-4 text-[22px] font-medium text-slate-400 dark:text-slate-500 select-none">
                          $
                        </span>
                        <input
                          id="byox-deposit-amount"
                          type="number"
                          inputMode="decimal"
                          min={liveMinDepositUsd}
                          max={50000}
                          step={10}
                          value={Number.isFinite(amountUsd) && amountUsd !== 0 ? amountUsd : ''}
                          onChange={(e) => setAmountUsd(e.target.value === '' ? 0 : Number(e.target.value))}
                          placeholder="100"
                          className="w-full px-2.5 py-3.5 bg-transparent font-sans text-[28px] font-semibold tracking-[-0.03em] text-[#0A0F1C] dark:text-white placeholder:text-slate-300 dark:placeholder:text-slate-600 focus:outline-none tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="pr-4 text-[12.5px] font-medium text-slate-500 dark:text-slate-400 tracking-[0.02em] select-none whitespace-nowrap">
                          USDT
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-2 mt-2.5">
                        {PRESETS_USD.map((preset) => {
                          const selected = amountUsd === preset;
                          return (
                            <motion.button
                              key={preset}
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              onClick={() => setAmountUsd(preset)}
                              className={`relative h-9 rounded-lg text-[13px] font-medium border transition-colors cursor-pointer tabular-nums whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0052FF]/40 ${
                                selected
                                  ? 'border-transparent text-white dark:text-[#0A0F1C]'
                                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                              }`}
                            >
                              {selected && (
                                <motion.span
                                  layoutId="byoxUsdtPresetBg"
                                  transition={SPRING_FAST}
                                  className="absolute inset-0 rounded-lg bg-[#0A0F1C] dark:bg-white shadow-sm"
                                />
                              )}
                              <span className="relative z-10">${preset.toLocaleString('en-US')}</span>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Clean Breakdown Summary */}
                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-4 py-3.5 space-y-2.5">
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="text-slate-500 dark:text-slate-400">
                          You send ({network})
                        </span>
                        <span className="font-medium text-[#0A0F1C] dark:text-slate-100 tabular-nums">
                          {formatPlainAmount(safeAmount)} USDT
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="text-slate-500 dark:text-slate-400">
                          Processing fee ({liveFeePercent}%)
                        </span>
                        <span className="font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                          −{formatPlainAmount(feeUsd)} USDT
                        </span>
                      </div>
                      <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                        <span className="text-[13.5px] font-semibold text-[#0A0F1C] dark:text-white">
                          Wallet credit
                        </span>
                        <span className="text-[17px] font-semibold tracking-[-0.02em] text-[#0052FF] dark:text-blue-400 tabular-nums">
                          <AnimatedUsdValue value={netUsd} />
                        </span>
                      </div>
                    </div>

                    {/* CTA */}
                    <div className="space-y-3 pt-0.5">
                      <motion.button
                        type="button"
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.985 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        onClick={handleProceedToPay}
                        className="group w-full h-12 rounded-xl bg-[#0052FF] hover:bg-[#0045D8] text-white text-[14.5px] font-semibold tracking-[-0.01em] transition-colors shadow-[0_10px_24px_-10px_rgba(0,82,255,0.65)] flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0052FF]/25"
                      >
                        Continue to {network} Payment
                        <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                      </motion.button>

                      <div className="flex items-center justify-center gap-1.5 text-[12px] text-slate-400 dark:text-slate-500">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>Verified manually after transfer · Typical review 5–15 min</span>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* === STEP 2: QR + ADDRESS + TXID SUBMIT === */}
                {step === 'pay' && (
                  <motion.form
                    key="step-pay"
                    onSubmit={handleSubmitTx}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5"
                  >
                    {/* Exact Amount & Timer Bar */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#0A0F1C] dark:bg-slate-900 text-white overflow-hidden">
                      <div className="px-4 py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[11.5px] text-slate-400">
                            Send exact amount
                          </div>
                          <div className="text-[17px] font-semibold tracking-[-0.02em] tabular-nums leading-tight mt-0.5">
                            {formatPlainAmount(safeAmount)}{' '}
                            <span className="text-[13px] font-medium text-slate-300">
                              USDT · {network}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 text-[13px] font-medium text-slate-200 tabular-nums bg-white/10 px-2.5 py-1 rounded-lg shrink-0">
                          <Clock className="w-3.5 h-3.5 text-slate-300" />
                          <span>
                            {mins}:{secs}
                          </span>
                        </div>
                      </div>
                      <div className="h-[2px] bg-white/10">
                        <div
                          className="h-full bg-[#3B82F6] transition-all duration-1000"
                          style={{ width: `${timerPct}%` }}
                        />
                      </div>
                    </div>

                    {/* QR & Wallet Address */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-4 flex flex-col sm:flex-row items-center gap-4">
                      <motion.div
                        key={activeAddress}
                        initial={{ opacity: 0, scale: 0.92 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={SPRING_FAST}
                        className="relative bg-white p-3 rounded-xl border border-slate-200/80 dark:border-slate-700 shadow-[0_8px_24px_-12px_rgba(7,11,20,0.18)] shrink-0"
                      >
                        <span aria-hidden="true" className="absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-[#0052FF]/60 rounded-tl-sm" />
                        <span aria-hidden="true" className="absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-[#0052FF]/60 rounded-tr-sm" />
                        <span aria-hidden="true" className="absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-[#0052FF]/60 rounded-bl-sm" />
                        <span aria-hidden="true" className="absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-[#0052FF]/60 rounded-br-sm" />
                        <QRCodeSVG
                          value={activeAddress}
                          size={128}
                          level="H"
                          includeMargin={false}
                        />
                      </motion.div>

                      <div className="min-w-0 flex-1 w-full space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <NetworkGlyph network={network} />
                            <span className="text-[13px] font-semibold text-[#0A0F1C] dark:text-white truncate">
                              {activeNet.name}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setNetwork(network === 'TRC20' ? 'BEP20' : 'TRC20')}
                            className="text-[12px] font-medium text-[#0052FF] dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer shrink-0"
                          >
                            Switch to {network === 'TRC20' ? 'BEP20' : 'TRC20'}
                          </button>
                        </div>

                        <div className="p-2.5 rounded-lg bg-white dark:bg-[#0D111A] border border-slate-200 dark:border-slate-700/80 font-mono text-[11.5px] break-all text-[#0A0F1C] dark:text-slate-100 leading-relaxed select-all">
                          {activeAddress}
                        </div>

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.975 }}
                          onClick={handleCopyAddress}
                          className={`w-full h-9 rounded-lg text-[12.5px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0052FF]/40 ${
                            copiedAddr
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#0A0F1C] hover:bg-slate-800 dark:bg-white dark:text-[#0A0F1C] dark:hover:bg-slate-100 text-white'
                          }`}
                        >
                          <AnimatePresence mode="wait" initial={false}>
                            {copiedAddr ? (
                              <motion.span
                                key="copied"
                                initial={{ opacity: 0, scale: 0.85 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.85 }}
                                transition={{ duration: 0.14 }}
                                className="inline-flex items-center gap-1.5"
                              >
                                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                Address copied
                              </motion.span>
                            ) : (
                              <motion.span
                                key="copy"
                                initial={{ opacity: 0, scale: 0.85 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.85 }}
                                transition={{ duration: 0.14 }}
                                className="inline-flex items-center gap-1.5"
                              >
                                <Copy className="w-3.5 h-3.5" />
                                Copy {network} address
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </motion.button>
                      </div>
                    </div>

                    {/* Network Notice */}
                    <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/60 px-3.5 py-2.5 flex items-start gap-2.5 text-[12px] text-amber-900 dark:text-amber-200 leading-relaxed">
                      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span>
                        Send only <strong className="font-semibold">USDT on {activeNet.name}</strong>. Transfers on other networks cannot be recovered.
                      </span>
                    </div>

                    {/* TxID Input */}
                    <div>
                      <label
                        htmlFor="byox-tx-hash"
                        className="block text-[13px] font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                      >
                        Transaction ID / Hash (TxID)
                      </label>
                      <input
                        id="byox-tx-hash"
                        type="text"
                        required
                        value={txHash}
                        onChange={(e) => setTxHash(e.target.value)}
                        placeholder={
                          network === 'TRC20'
                            ? 'Paste 64-character Tron TxID'
                            : 'Paste BSC TxHash (0x...)'
                        }
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700/90 bg-white dark:bg-slate-900/60 font-mono text-[12.5px] text-[#0A0F1C] dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-[#0052FF] focus:ring-4 focus:ring-[#0052FF]/10 transition-all"
                      />
                      <p className="text-[12px] text-slate-400 dark:text-slate-500 mt-1.5">
                        Copy the transaction hash from Binance, Trust Wallet, OKX, or Bybit after sending.
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setStep('amount')}
                        className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-[13.5px] font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        Back
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="flex-1 h-11 rounded-xl bg-[#0052FF] hover:bg-[#0045D8] text-white text-[14px] font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0052FF]/25"
                      >
                        {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                        {submitting ? 'Submitting...' : 'Submit for Verification'}
                      </button>
                    </div>
                  </motion.form>
                )}

                {/* === STEP 3: RECEIPT === */}
                {step === 'receipt' && receipt && (
                  <motion.div
                    key="step-receipt"
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5"
                  >
                    <div className="text-center pt-1">
                      <div className="relative w-14 h-14 mx-auto flex items-center justify-center">
                        <motion.span
                          initial={{ scale: 0.7, opacity: 0.7 }}
                          animate={{ scale: 1.55, opacity: 0 }}
                          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
                          className="absolute inset-0 rounded-full border-2 border-emerald-400/70"
                        />
                        <motion.div
                          initial={{ scale: 0.6, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 360, damping: 22 }}
                          className="w-14 h-14 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/90 dark:border-emerald-800/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center"
                        >
                          <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7" aria-hidden="true">
                            <motion.path
                              d="M5.5 12.5l4.2 4.2 8.8-9.2"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              initial={{ pathLength: 0 }}
                              animate={{ pathLength: 1 }}
                              transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1], delay: 0.14 }}
                            />
                          </svg>
                        </motion.div>
                      </div>
                      <motion.h3
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25, delay: 0.16 }}
                        className="text-[20px] font-semibold tracking-[-0.025em] text-[#0A0F1C] dark:text-white mt-3.5"
                      >
                        Deposit submitted
                      </motion.h3>
                      <motion.p
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25, delay: 0.22 }}
                        className="text-[13px] text-slate-500 dark:text-slate-400 mt-1 max-w-[34ch] mx-auto leading-relaxed"
                      >
                        Your {receipt.network} transfer is queued for review. Your wallet credits automatically once approved.
                      </motion.p>
                    </div>

                    {/* Receipt Ledger */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-2.5 text-[13px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">Reference</span>
                        <button
                          type="button"
                          onClick={() => handleCopyRef(receipt.referenceId)}
                          className="font-mono font-medium text-[12.5px] text-[#0052FF] dark:text-blue-400 inline-flex items-center gap-1.5 hover:underline cursor-pointer"
                        >
                          {receipt.referenceId}
                          {copiedRef ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">Status</span>
                        <span className="font-medium text-amber-700 dark:text-amber-400 inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          Pending verification
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">Network</span>
                        <span className="font-medium text-[#0A0F1C] dark:text-slate-100">
                          USDT ({receipt.network})
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">Amount sent</span>
                        <span className="font-medium text-[#0A0F1C] dark:text-slate-100 tabular-nums">
                          {formatPlainAmount(receipt.sentUsd)} USDT
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">
                          Processing fee ({liveFeePercent}%)
                        </span>
                        <span className="font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                          −{formatPlainAmount(receipt.feeUsd)} USDT
                        </span>
                      </div>
                      <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-semibold text-[#0A0F1C] dark:text-white">
                          Net wallet credit
                        </span>
                        <span className="text-[16px] font-semibold tracking-[-0.02em] text-emerald-600 dark:text-emerald-400 tabular-nums">
                          +{formatUsd(receipt.netUsd)}
                        </span>
                      </div>
                      <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800">
                        <div className="text-[11.5px] text-slate-400 dark:text-slate-500 mb-1">
                          Transaction hash
                        </div>
                        <div className="font-mono text-[11px] break-all text-slate-600 dark:text-slate-300 bg-white dark:bg-[#0D111A] px-2.5 py-2 rounded-lg border border-slate-200/80 dark:border-slate-800 leading-relaxed">
                          {receipt.txHash}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5 pt-0.5">
                      <a
                        href={`${USDT_NETWORKS[receipt.network].explorerBase}${encodeURIComponent(receipt.txHash)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 h-11 rounded-xl border border-slate-200 dark:border-slate-700 text-[13.5px] font-medium text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" />
                        View on {receipt.network === 'TRC20' ? 'TronScan' : 'BscScan'}
                      </a>
                      <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 h-11 rounded-xl bg-[#0A0F1C] hover:bg-slate-800 dark:bg-white dark:text-[#0A0F1C] dark:hover:bg-slate-100 text-white text-[13.5px] font-semibold inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
