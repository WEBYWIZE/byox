import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import {
  USDT_FEE_PERCENT,
  USDT_MIN_DEPOSIT_USD,
  USDT_NETWORKS,
  formatUsd,
} from '../data/catalog';
import { UsdtNetwork, UserProfile } from '../types';
import { submitUsdtDeposit } from '../lib/store';

interface TopUpModalProps {
  open: boolean;
  suggestedAmountUsd?: number;
  profile: UserProfile;
  onClose: () => void;
  onSubmitted: (message: string) => void;
}

const PRESETS_USD = [100, 250, 500, 1000];
const SESSION_SECONDS = 30 * 60;

export const TopUpModal: React.FC<TopUpModalProps> = ({
  open,
  suggestedAmountUsd,
  profile,
  onClose,
  onSubmitted,
}) => {
  const [step, setStep] = useState<'amount' | 'pay' | 'receipt'>('amount');
  const [network, setNetwork] = useState<UsdtNetwork>('TRC20');
  const [amountUsd, setAmountUsd] = useState<number>(Math.max(USDT_MIN_DEPOSIT_USD, suggestedAmountUsd || 250));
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
      setSecondsLeft(SESSION_SECONDS);
      setAmountUsd(Math.max(USDT_MIN_DEPOSIT_USD, suggestedAmountUsd || 250));
    }
  }, [open, suggestedAmountUsd]);

  useEffect(() => {
    if (!open || step !== 'pay') return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, step]);

  const activeNet = USDT_NETWORKS[network];
  const feeUsd = Number(((amountUsd * USDT_FEE_PERCENT) / 100).toFixed(2));
  const netUsd = Number(Math.max(0, amountUsd - feeUsd).toFixed(2));

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const timerPct = Math.round((secondsLeft / SESSION_SECONDS) * 100);

  const handleCopyAddress = () => {
    navigator.clipboard?.writeText(activeNet.address).catch(() => {});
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
    if (!Number.isFinite(amountUsd) || amountUsd < USDT_MIN_DEPOSIT_USD) {
      setError(`Minimum USDT deposit is $${USDT_MIN_DEPOSIT_USD}.`);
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
        amountUsd,
        network,
        feePercent: USDT_FEE_PERCENT,
        txHash: clean,
      });
      setReceipt({
        referenceId: res.referenceId,
        txHash: clean,
        network,
        sentUsd: amountUsd,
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
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#070B14]/75 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 28 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 20 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-[540px] max-h-[94dvh] overflow-y-auto bg-white dark:bg-[#0B101B] border border-slate-200 dark:border-slate-800 rounded-t-[24px] sm:rounded-[28px] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.6)] pb-[env(safe-area-inset-bottom)]"
          >
            {/* Top Payment Gateway Header */}
            <div className="sticky top-0 z-20 bg-white/95 dark:bg-[#0B101B]/95 backdrop-blur-md px-5 sm:px-7 py-4 sm:py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#26A17B] text-white font-display font-extrabold text-lg flex items-center justify-center shadow-sm">
                  ₮
                </div>
                <div>
                  <h2 className="font-display font-extrabold text-lg text-[#070B14] dark:text-white leading-tight">
                    BYOX USDT Gateway
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    USDT TRC20 &amp; BEP20 only · Wallet {formatUsd(profile.walletUsd)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close payment gateway"
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step Progress Indicator */}
            <div className="px-6 sm:px-7 pt-4 flex items-center gap-2 text-[11px] font-semibold">
              {[
                { id: 'amount', label: '01 Amount & Network' },
                { id: 'pay', label: '02 Send & TxID' },
                { id: 'receipt', label: '03 Submitted' },
              ].map((s, idx) => {
                const order = ['amount', 'pay', 'receipt'];
                const currentIdx = order.indexOf(step);
                const done = idx <= currentIdx;
                return (
                  <React.Fragment key={s.id}>
                    <span
                      className={
                        done ? 'text-[#0052FF] dark:text-blue-400' : 'text-slate-400'
                      }
                    >
                      {s.label}
                    </span>
                    {idx < 2 && <span className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />}
                  </React.Fragment>
                );
              })}
            </div>

            <div className="p-6 sm:p-7">
              {error && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <AnimatePresence mode="wait">
                {/* === STEP 1: AMOUNT & NETWORK === */}
                {step === 'amount' && (
                  <motion.div
                    key="step-amount"
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 12 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-5"
                  >
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                        Select USDT Network
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        {(['TRC20', 'BEP20'] as const).map((netKey) => {
                          const net = USDT_NETWORKS[netKey];
                          const active = network === netKey;
                          return (
                            <button
                              key={netKey}
                              type="button"
                              onClick={() => setNetwork(netKey)}
                              className={`relative p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                                active
                                  ? 'border-[#0052FF] bg-[#EEF4FF] dark:bg-[#0052FF]/15 shadow-sm'
                                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                              }`}
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span className="font-display font-extrabold text-sm text-[#070B14] dark:text-white">
                                  USDT · {net.shortLabel}
                                </span>
                                {active && (
                                  <CheckCircle2 className="w-4 h-4 text-[#0052FF]" />
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {net.name}
                              </div>
                              <div className="text-[10px] text-slate-400 mt-1">
                                {net.networkFeeNote}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                        Deposit Amount (USD / USDT)
                      </label>
                      <div className="relative">
                        <span className="font-mono font-bold text-slate-400 text-xl absolute left-4 top-1/2 -translate-y-1/2">
                          $
                        </span>
                        <input
                          type="number"
                          min={USDT_MIN_DEPOSIT_USD}
                          max={50000}
                          step={10}
                          value={amountUsd}
                          onChange={(e) => setAmountUsd(Number(e.target.value))}
                          className="w-full pl-9 pr-16 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 font-mono text-2xl font-bold text-[#070B14] dark:text-white focus:bg-white focus:outline-none focus:border-[#0052FF] tabular-nums"
                        />
                        <span className="font-mono text-xs font-bold text-slate-400 absolute right-4 top-1/2 -translate-y-1/2">
                          USDT
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-2 mt-3">
                        {PRESETS_USD.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setAmountUsd(preset)}
                            className={`py-2 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer tabular-nums ${
                              amountUsd === preset
                                ? 'bg-[#070B14] text-white border-[#070B14] dark:bg-[#0052FF] dark:border-[#0052FF]'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                            }`}
                          >
                            ${preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#F4F7FC] dark:bg-slate-800/70 p-4 space-y-2 text-sm">
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>You send ({network})</span>
                        <span className="font-mono font-semibold tabular-nums">
                          {amountUsd.toFixed(2)} USDT
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>Gateway fee ({USDT_FEE_PERCENT}%)</span>
                        <span className="font-mono tabular-nums">-{feeUsd.toFixed(2)} USDT</span>
                      </div>
                      <div className="pt-2.5 border-t border-slate-200 dark:border-slate-700 flex justify-between font-bold text-[#070B14] dark:text-white">
                        <span>Wallet credit</span>
                        <span className="font-mono tabular-nums text-[#0052FF] dark:text-blue-400">
                          {formatUsd(netUsd)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleProceedToPay}
                      className="byox-btn-shine w-full py-3.5 rounded-2xl bg-[#0052FF] hover:bg-[#003ECC] text-white text-sm font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      Continue to {network} Payment Address
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Only USDT on TRC20 &amp; BEP20 is accepted · Min ${USDT_MIN_DEPOSIT_USD}
                    </div>
                  </motion.div>
                )}

                {/* === STEP 2: QR + ADDRESS + TXID SUBMIT === */}
                {step === 'pay' && (
                  <motion.form
                    key="step-pay"
                    onSubmit={handleSubmitTx}
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.22 }}
                    className="space-y-4"
                  >
                    {/* Countdown Session Bar */}
                    <div className="rounded-xl bg-[#070B14] text-white px-4 py-3 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 text-slate-300">
                          <Clock className="w-3.5 h-3.5 text-[#FF7A45]" />
                          Send exactly{' '}
                          <span className="font-mono font-bold text-white">
                            {amountUsd.toFixed(2)} USDT
                          </span>{' '}
                          ({network})
                        </span>
                        <span className="font-mono font-bold text-[#FF7A45] tabular-nums">
                          {mins}:{secs}
                        </span>
                      </div>
                      <div className="h-1 rounded-full bg-white/15 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#0052FF] to-[#FF7A45] transition-all duration-1000"
                          style={{ width: `${timerPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Scannable QR + Exact Wallet Address */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFF] dark:bg-slate-800/50 p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4 sm:gap-5">
                      <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100 shrink-0">
                        <QRCodeSVG
                          value={activeNet.address}
                          size={140}
                          level="H"
                          includeMargin={false}
                        />
                      </div>

                      <div className="min-w-0 flex-1 space-y-2.5 w-full">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#0052FF] dark:text-blue-400">
                            {activeNet.name} Address
                          </span>
                          <button
                            type="button"
                            onClick={() => setNetwork(network === 'TRC20' ? 'BEP20' : 'TRC20')}
                            className="text-[11px] font-semibold text-slate-500 hover:text-[#0052FF] cursor-pointer"
                          >
                            Switch to {network === 'TRC20' ? 'BEP20' : 'TRC20'}
                          </button>
                        </div>

                        <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-[11px] break-all text-[#070B14] dark:text-white leading-relaxed select-all">
                          {activeNet.address}
                        </div>

                        <button
                          type="button"
                          onClick={handleCopyAddress}
                          className={`w-full py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            copiedAddr
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#070B14] dark:bg-[#0052FF] text-white hover:bg-[#0052FF]'
                          }`}
                        >
                          {copiedAddr ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Address Copied!
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Copy {network} Address
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Warning note */}
                    <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900 px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      <span>
                        Send only <strong>USDT on {activeNet.name}</strong>. Sending other tokens or choosing the wrong network may result in permanent loss.
                      </span>
                    </div>

                    {/* TxID / Hash Input */}
                    <div>
                      <label className="block text-xs font-semibold text-[#070B14] dark:text-slate-200 mb-1.5">
                        Transaction ID / Hash (TxID)
                      </label>
                      <input
                        type="text"
                        required
                        value={txHash}
                        onChange={(e) => setTxHash(e.target.value)}
                        placeholder={
                          network === 'TRC20'
                            ? 'Paste Tron TxID (64 characters)...'
                            : 'Paste BSC TxHash (starts with 0x...)'
                        }
                        className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs text-[#070B14] dark:text-white focus:outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/15"
                      />
                      <p className="text-[11px] text-slate-400 mt-1">
                        Copy the transaction hash from Binance, Trust Wallet, OKX, or Bybit after sending.
                      </p>
                    </div>

                    <div className="flex items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setStep('amount')}
                        className="px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Back
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="byox-btn-shine flex-1 py-3 rounded-xl bg-[#0052FF] hover:bg-[#003ECC] text-white text-sm font-bold transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                      >
                        {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                        I Have Paid · Verify TxID
                      </button>
                    </div>
                  </motion.form>
                )}

                {/* === STEP 3: ANIMATED RECEIPT === */}
                {step === 'receipt' && receipt && (
                  <motion.div
                    key="step-receipt"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-5 text-center"
                  >
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 20, delay: 0.1 }}
                      className="w-16 h-16 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto shadow-[0_16px_40px_-10px_rgba(16,185,129,0.6)]"
                    >
                      <CheckCircle2 className="w-9 h-9" />
                    </motion.div>

                    <div>
                      <h3 className="font-display font-extrabold text-2xl text-[#070B14] dark:text-white">
                        Payment Submitted
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Your USDT {receipt.network} deposit is queued for verification. Wallet balance updates once confirmed.
                      </p>
                    </div>

                    {/* Crisp Receipt Card */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFF] dark:bg-slate-800/50 p-5 text-left space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Transaction Reference</span>
                        <button
                          type="button"
                          onClick={() => handleCopyRef(receipt.referenceId)}
                          className="font-mono font-bold text-[#0052FF] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {receipt.referenceId}
                          {copiedRef ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Status</span>
                        <span className="font-semibold text-amber-600 dark:text-amber-400">
                          Pending Verification
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Network</span>
                        <span className="font-mono font-bold">
                          USDT ({receipt.network})
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Amount Sent</span>
                        <span className="font-mono font-bold tabular-nums">
                          {receipt.sentUsd.toFixed(2)} USDT
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Gateway Fee ({USDT_FEE_PERCENT}%)</span>
                        <span className="font-mono tabular-nums">-{receipt.feeUsd.toFixed(2)} USDT</span>
                      </div>
                      <div className="pt-2.5 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-sm font-bold text-[#070B14] dark:text-white">
                        <span>Net Credit on Approval</span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                          +{formatUsd(receipt.netUsd)}
                        </span>
                      </div>
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                        <div className="text-[10px] text-slate-400 mb-1">Submitted TxID / Hash</div>
                        <div className="font-mono text-[10px] break-all text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200/70 dark:border-slate-700">
                          {receipt.txHash}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <a
                        href={`${USDT_NETWORKS[receipt.network].explorerBase}${encodeURIComponent(receipt.txHash)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:border-[#0052FF] hover:text-[#0052FF]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        View on {receipt.network === 'TRC20' ? 'TronScan' : 'BscScan'}
                      </a>
                      <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 py-3 rounded-xl bg-[#070B14] dark:bg-[#0052FF] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        Back to Dashboard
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
