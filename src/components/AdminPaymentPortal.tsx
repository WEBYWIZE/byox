import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { PaymentConfig, UsdtNetwork } from '../types';
import {
  DEFAULT_PAYMENT_CONFIG,
  isValidBep20Address,
  isValidTrc20Address,
} from '../lib/store';
import { formatRelativeTime } from '../data/catalog';

interface AdminPaymentPortalProps {
  paymentConfig: PaymentConfig;
  saving: boolean;
  onSave: (next: {
    trc20Address: string;
    bep20Address: string;
    feePercent: number;
    minDepositUsd: number;
  }) => Promise<void>;
  onCopy: (text: string, key: string) => void;
  copiedId: string;
}

function NetworkGlyph({ network }: { network: UsdtNetwork }) {
  if (network === 'TRC20') {
    return (
      <div className="w-9 h-9 rounded-xl bg-[#EF0027]/[0.08] dark:bg-[#EF0027]/15 text-[#D90024] dark:text-[#FF5A6E] flex items-center justify-center shrink-0">
        <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" aria-hidden="true">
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
    <div className="w-9 h-9 rounded-xl bg-[#F0B90B]/[0.14] dark:bg-[#F0B90B]/20 text-[#A87900] dark:text-[#F5C842] flex items-center justify-center shrink-0">
      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" aria-hidden="true">
        <path
          d="M12 4.5l3.6 3.6-1.9 1.9L12 8.3 10.3 10 8.4 8.1 12 4.5ZM12 19.5l-3.6-3.6 1.9-1.9L12 15.7l1.7-1.7 1.9 1.9L12 19.5ZM6.5 10l1.9 1.9-1.9 1.9-1.9-1.9L6.5 10ZM17.5 10l1.9 1.9-1.9 1.9-1.9-1.9 1.9-1.9ZM12 10.2l1.8 1.8-1.8 1.8-1.8-1.8 1.8-1.8Z"
          fill="currentColor"
        />
      </svg>
    </div>
  );
}

function maskAddress(addr: string): string {
  const clean = addr.trim();
  if (clean.length <= 14) return clean;
  return `${clean.slice(0, 7)}…${clean.slice(-5)}`;
}

export const AdminPaymentPortal: React.FC<AdminPaymentPortalProps> = ({
  paymentConfig,
  saving,
  onSave,
  onCopy,
  copiedId,
}) => {
  const [trc20Address, setTrc20Address] = useState(paymentConfig.trc20Address);
  const [bep20Address, setBep20Address] = useState(paymentConfig.bep20Address);
  const [feePercent, setFeePercent] = useState(String(paymentConfig.feePercent));
  const [minDepositUsd, setMinDepositUsd] = useState(String(paymentConfig.minDepositUsd));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setTrc20Address(paymentConfig.trc20Address);
    setBep20Address(paymentConfig.bep20Address);
    setFeePercent(String(paymentConfig.feePercent));
    setMinDepositUsd(String(paymentConfig.minDepositUsd));
  }, [
    paymentConfig.trc20Address,
    paymentConfig.bep20Address,
    paymentConfig.feePercent,
    paymentConfig.minDepositUsd,
  ]);

  const cleanTrc = trc20Address.trim();
  const cleanBep = bep20Address.trim();
  const parsedFee = Number(feePercent);
  const parsedMin = Math.round(Number(minDepositUsd));

  const trcValid = isValidTrc20Address(cleanTrc);
  const bepValid = isValidBep20Address(cleanBep);
  const feeValid = Number.isFinite(parsedFee) && parsedFee >= 0 && parsedFee <= 25;
  const minValid = Number.isFinite(parsedMin) && parsedMin >= 10 && parsedMin <= 10000;

  const trcChanged = cleanTrc !== paymentConfig.trc20Address;
  const bepChanged = cleanBep !== paymentConfig.bep20Address;
  const feeChanged = feeValid && Number(parsedFee.toFixed(2)) !== paymentConfig.feePercent;
  const minChanged = minValid && parsedMin !== paymentConfig.minDepositUsd;
  const hasChanges = trcChanged || bepChanged || feeChanged || minChanged;
  const allValid = trcValid && bepValid && feeValid && minValid;

  const pendingChanges = useMemo(() => {
    const items: { label: string; from: string; to: string; mono?: boolean }[] = [];
    if (trcChanged) {
      items.push({
        label: 'TRC20 Address (Tron)',
        from: paymentConfig.trc20Address,
        to: cleanTrc,
        mono: true,
      });
    }
    if (bepChanged) {
      items.push({
        label: 'BEP20 Address (BSC)',
        from: paymentConfig.bep20Address,
        to: cleanBep,
        mono: true,
      });
    }
    if (feeChanged) {
      items.push({
        label: 'Processing Fee',
        from: `${paymentConfig.feePercent}%`,
        to: `${Number(parsedFee.toFixed(2))}%`,
      });
    }
    if (minChanged) {
      items.push({
        label: 'Minimum Deposit',
        from: `$${paymentConfig.minDepositUsd} USDT`,
        to: `$${parsedMin} USDT`,
      });
    }
    return items;
  }, [
    trcChanged,
    bepChanged,
    feeChanged,
    minChanged,
    paymentConfig,
    cleanTrc,
    cleanBep,
    parsedFee,
    parsedMin,
  ]);

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!trcValid) {
      setFormError('TRC20 address must start with T and be exactly 34 Base58 characters.');
      return;
    }
    if (!bepValid) {
      setFormError('BEP20 address must start with 0x and be exactly 42 hexadecimal characters.');
      return;
    }
    if (!feeValid) {
      setFormError('Processing fee must be between 0% and 25%.');
      return;
    }
    if (!minValid) {
      setFormError('Minimum deposit must be between $10 and $10,000 USDT.');
      return;
    }
    if (!hasChanges) {
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmSave = async () => {
    setFormError('');
    try {
      await onSave({
        trc20Address: cleanTrc,
        bep20Address: cleanBep,
        feePercent: Number(parsedFee.toFixed(2)),
        minDepositUsd: parsedMin,
      });
      setConfirmOpen(false);
    } catch (err) {
      setConfirmOpen(false);
      setFormError(err instanceof Error ? err.message : 'Unable to save payment settings.');
    }
  };

  const handleRevertDraft = () => {
    setTrc20Address(paymentConfig.trc20Address);
    setBep20Address(paymentConfig.bep20Address);
    setFeePercent(String(paymentConfig.feePercent));
    setMinDepositUsd(String(paymentConfig.minDepositUsd));
    setFormError('');
  };

  const handleLoadDefaults = () => {
    setTrc20Address(DEFAULT_PAYMENT_CONFIG.trc20Address);
    setBep20Address(DEFAULT_PAYMENT_CONFIG.bep20Address);
    setFeePercent(String(DEFAULT_PAYMENT_CONFIG.feePercent));
    setMinDepositUsd(String(DEFAULT_PAYMENT_CONFIG.minDepositUsd));
    setFormError('');
  };

  return (
    <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#070B14] dark:text-white">
            USDT Receiving Addresses
          </h2>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5 max-w-[60ch]">
            Manage the live TRC20 and BEP20 wallet addresses shown in every client&apos;s USDT payment gateway. Updates sync instantly in real time.
          </p>
        </div>

        <div className="text-[12px] text-slate-500 dark:text-slate-400 sm:text-right shrink-0">
          <div className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            Admin-only portal
          </div>
          <div className="mt-0.5 tabular-nums">
            {paymentConfig.updatedAt
              ? `Updated ${formatRelativeTime(paymentConfig.updatedAt)} · ${paymentConfig.updatedByName}`
              : 'Using default wallet addresses'}
          </div>
        </div>
      </div>

      <form onSubmit={handleOpenConfirm} className="p-5 sm:p-6 space-y-6">
        {formError && (
          <div className="px-4 py-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200/80 dark:border-red-900/70 text-[13px] text-red-700 dark:text-red-300 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {/* 2-Column Live Network Address Editors */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
          {/* TRC20 Card */}
          <div
            className={`rounded-2xl border p-5 flex flex-col gap-4 transition-colors ${
              trcChanged && trcValid
                ? 'border-[#0052FF] bg-[#0052FF]/[0.02] dark:bg-[#0052FF]/[0.06]'
                : !trcValid
                  ? 'border-red-300 dark:border-red-800 bg-red-50/30 dark:bg-red-950/20'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <NetworkGlyph network="TRC20" />
                <div className="min-w-0">
                  <div className="text-[15px] font-bold text-[#070B14] dark:text-white leading-tight">
                    USDT · TRC20
                  </div>
                  <div className="text-[12.5px] text-slate-500 dark:text-slate-400">
                    Tron Network
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onCopy(cleanTrc, 'portal-trc20')}
                disabled={!cleanTrc}
                className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D111A] text-[12px] font-medium text-slate-600 dark:text-slate-300 hover:border-[#0052FF] hover:text-[#0052FF] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                {copiedId === 'portal-trc20' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="bg-white p-2.5 rounded-xl border border-slate-200/90 dark:border-slate-700 shrink-0">
                {trcValid ? (
                  <QRCodeSVG value={cleanTrc} size={96} level="M" includeMargin={false} />
                ) : (
                  <div className="w-24 h-24 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[11px] font-medium text-slate-400 dark:text-slate-300 text-center px-2">
                    Invalid address
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 w-full space-y-2">
                <label
                  htmlFor="admin-trc20-input"
                  className="block text-[12px] font-semibold text-slate-600 dark:text-slate-300"
                >
                  Receiving wallet address
                </label>
                <input
                  id="admin-trc20-input"
                  type="text"
                  value={trc20Address}
                  onChange={(e) => {
                    setTrc20Address(e.target.value);
                    setFormError('');
                  }}
                  spellCheck={false}
                  autoComplete="off"
                  placeholder="T... (34 characters)"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D111A] byox-code text-[12.5px] text-[#070B14] dark:text-white focus:outline-none focus:border-[#0052FF] focus:ring-4 focus:ring-[#0052FF]/10 transition-all"
                />
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  {trcValid ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      Valid TRC20 format
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-medium">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Starts with T · 34 Base58 chars
                    </span>
                  )}
                  <span className="text-slate-400 tabular-nums">{cleanTrc.length}/34</span>
                </div>
              </div>
            </div>

            {trcChanged && (
              <div className="mt-auto pt-3 border-t border-slate-200/80 dark:border-slate-800 text-[12px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-1.5">
                <span className="text-slate-400">Live:</span>
                <span className="byox-code text-slate-500">{maskAddress(paymentConfig.trc20Address)}</span>
                <ArrowRight className="w-3 h-3 text-[#0052FF] dark:text-blue-400" />
                <span className="byox-code font-medium text-[#0052FF] dark:text-blue-400">
                  {cleanTrc ? maskAddress(cleanTrc) : 'empty'}
                </span>
              </div>
            )}
          </div>

          {/* BEP20 Card */}
          <div
            className={`rounded-2xl border p-5 flex flex-col gap-4 transition-colors ${
              bepChanged && bepValid
                ? 'border-[#0052FF] bg-[#0052FF]/[0.02] dark:bg-[#0052FF]/[0.06]'
                : !bepValid
                  ? 'border-red-300 dark:border-red-800 bg-red-50/30 dark:bg-red-950/20'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <NetworkGlyph network="BEP20" />
                <div className="min-w-0">
                  <div className="text-[15px] font-bold text-[#070B14] dark:text-white leading-tight">
                    USDT · BEP20
                  </div>
                  <div className="text-[12.5px] text-slate-500 dark:text-slate-400">
                    BNB Smart Chain
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onCopy(cleanBep, 'portal-bep20')}
                disabled={!cleanBep}
                className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D111A] text-[12px] font-medium text-slate-600 dark:text-slate-300 hover:border-[#0052FF] hover:text-[#0052FF] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                {copiedId === 'portal-bep20' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="bg-white p-2.5 rounded-xl border border-slate-200/90 dark:border-slate-700 shrink-0">
                {bepValid ? (
                  <QRCodeSVG value={cleanBep} size={96} level="M" includeMargin={false} />
                ) : (
                  <div className="w-24 h-24 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[11px] font-medium text-slate-400 dark:text-slate-300 text-center px-2">
                    Invalid address
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 w-full space-y-2">
                <label
                  htmlFor="admin-bep20-input"
                  className="block text-[12px] font-semibold text-slate-600 dark:text-slate-300"
                >
                  Receiving wallet address
                </label>
                <input
                  id="admin-bep20-input"
                  type="text"
                  value={bep20Address}
                  onChange={(e) => {
                    setBep20Address(e.target.value);
                    setFormError('');
                  }}
                  spellCheck={false}
                  autoComplete="off"
                  placeholder="0x... (42 characters)"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D111A] byox-code text-[12.5px] text-[#070B14] dark:text-white focus:outline-none focus:border-[#0052FF] focus:ring-4 focus:ring-[#0052FF]/10 transition-all"
                />
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  {bepValid ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      Valid BEP20 format
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-medium">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Starts with 0x · 42 hex chars
                    </span>
                  )}
                  <span className="text-slate-400 tabular-nums">{cleanBep.length}/42</span>
                </div>
              </div>
            </div>

            {bepChanged && (
              <div className="mt-auto pt-3 border-t border-slate-200/80 dark:border-slate-800 text-[12px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-1.5">
                <span className="text-slate-400">Live:</span>
                <span className="byox-code text-slate-500">{maskAddress(paymentConfig.bep20Address)}</span>
                <ArrowRight className="w-3 h-3 text-[#0052FF] dark:text-blue-400" />
                <span className="byox-code font-medium text-[#0052FF] dark:text-blue-400">
                  {cleanBep ? maskAddress(cleanBep) : 'empty'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Gateway Parameters Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label
              htmlFor="admin-fee-percent"
              className="block text-[13px] font-semibold text-[#070B14] dark:text-slate-200 mb-1.5"
            >
              Deposit processing fee (%)
            </label>
            <input
              id="admin-fee-percent"
              type="number"
              min={0}
              max={25}
              step={0.5}
              value={feePercent}
              onChange={(e) => setFeePercent(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D111A] text-[14px] font-semibold text-[#070B14] dark:text-white tabular-nums focus:outline-none focus:border-[#0052FF] focus:ring-4 focus:ring-[#0052FF]/10"
            />
            <p className="text-[12px] text-slate-400 mt-1">
              Applied inside the USDT Gateway fee summary (0%–25%).
            </p>
          </div>

          <div>
            <label
              htmlFor="admin-min-deposit"
              className="block text-[13px] font-semibold text-[#070B14] dark:text-slate-200 mb-1.5"
            >
              Minimum deposit (USDT)
            </label>
            <input
              id="admin-min-deposit"
              type="number"
              min={10}
              max={10000}
              step={10}
              value={minDepositUsd}
              onChange={(e) => setMinDepositUsd(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D111A] text-[14px] font-semibold text-[#070B14] dark:text-white tabular-nums focus:outline-none focus:border-[#0052FF] focus:ring-4 focus:ring-[#0052FF]/10"
            />
            <p className="text-[12px] text-slate-400 mt-1">
              Minimum amount required to proceed to payment ($10–$10,000).
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleLoadDefaults}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-slate-500 hover:text-[#070B14] dark:hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Load default addresses
            </button>
            {hasChanges && (
              <button
                type="button"
                onClick={handleRevertDraft}
                className="text-[12.5px] font-medium text-slate-500 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
              >
                Discard unsaved changes
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={!hasChanges || !allValid || saving}
            className="h-11 px-6 rounded-xl bg-[#0052FF] hover:bg-[#0045D8] disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {hasChanges ? 'Review & Save Live' : 'All changes saved'}
          </button>
        </div>
      </form>

      {/* Safety Confirmation Modal */}
      <AnimatePresence>
        {confirmOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-payment-config-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmOpen(false)}
              className="absolute inset-0 bg-[#060912]/65 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 10 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-w-[480px] bg-white dark:bg-[#0D111A] text-[#070B14] dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3
                    id="confirm-payment-config-title"
                    className="text-[18px] font-bold tracking-[-0.02em] text-[#070B14] dark:text-white"
                  >
                    Confirm live gateway update
                  </h3>
                  <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-1">
                    Double-check every character below. These values update immediately for all users opening the USDT Gateway.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  aria-label="Close confirmation"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                {pendingChanges.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-1.5"
                  >
                    <div className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                      {item.label}
                    </div>
                    <div className="text-[11.5px] text-slate-400">
                      Previous:{' '}
                      <span className={item.mono ? 'byox-code break-all' : 'font-medium tabular-nums'}>
                        {item.from}
                      </span>
                    </div>
                    <div className="text-[12px] text-[#070B14] dark:text-white">
                      New:{' '}
                      <span
                        className={
                          item.mono
                            ? 'byox-code font-medium text-[#0052FF] dark:text-blue-400 break-all'
                            : 'font-semibold text-[#0052FF] dark:text-blue-400 tabular-nums'
                        }
                      >
                        {item.to}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  disabled={saving}
                  className="flex-1 h-11 rounded-xl border border-slate-200 dark:border-slate-700 text-[13.5px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSave}
                  disabled={saving}
                  className="flex-1 h-11 rounded-xl bg-[#0052FF] hover:bg-[#0045D8] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Confirm &amp; Go Live
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
