import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { ensureUserProfile } from '../lib/store';
import { UserProfile } from '../types';
import { ByoxLogo } from './BrandMark';

const AUTH_BACKDROP = '/src/assets/images/byox_auth_backdrop_1797616560117.jpg';
const EASE_OUT = [0.16, 1, 0.3, 1] as const;

type AuthView = 'login' | 'signup' | 'reset';

function isStrictGmail(rawEmail: string): boolean {
  const normalized = rawEmail.trim().toLowerCase();
  if (!normalized.endsWith('@gmail.com')) return false;
  const local = normalized.slice(0, -'@gmail.com'.length);
  if (local.length < 3 || local.length > 30) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  return /^[a-z0-9.]+$/.test(local);
}

function getPasswordStrength(pw: string): {
  score: number;
  label: string;
  barColor: string;
  textColor: string;
} {
  if (!pw) {
    return { score: 0, label: '', barColor: 'bg-slate-200 dark:bg-slate-700', textColor: '' };
  }
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 8 && /[a-zA-Z]/.test(pw) && /\d/.test(pw)) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/[^a-zA-Z0-9]/.test(pw) && pw.length >= 10) score += 1;

  if (score <= 1) {
    return {
      score: 1,
      label: 'Weak',
      barColor: 'bg-red-500',
      textColor: 'text-red-600 dark:text-red-400',
    };
  }
  if (score === 2) {
    return {
      score: 2,
      label: 'Fair',
      barColor: 'bg-amber-500',
      textColor: 'text-amber-600 dark:text-amber-400',
    };
  }
  if (score === 3) {
    return {
      score: 3,
      label: 'Good',
      barColor: 'bg-[#0052FF]',
      textColor: 'text-[#0052FF] dark:text-blue-400',
    };
  }
  return {
    score: 4,
    label: 'Strong',
    barColor: 'bg-emerald-500',
    textColor: 'text-emerald-600 dark:text-emerald-400',
  };
}

function humanizeAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Incorrect email or password. Please double-check your details and try again.';
  }
  if (raw.includes('auth/user-not-found')) {
    return 'No BYOX account found for this email. Switch to Sign Up to create one.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'This Gmail address is already registered. Please log in instead.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password should be at least 6 characters long.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Too many attempts detected. Please wait a few minutes and try again.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email & Password sign-in is disabled in Firebase Console (Authentication → Sign-in method). Please enable it to continue.';
  }
  if (raw.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (raw.includes('auth/network-request-failed')) {
    return 'Network error detected. Please check your connection and try again.';
  }
  return 'Could not complete authentication. Please try again.';
}

interface AuthModalProps {
  open: boolean;
  initialMode: 'login' | 'signup';
  onClose: () => void;
  onAuthenticated: (profile: UserProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode,
  onClose,
  onAuthenticated,
}) => {
  const [view, setView] = useState<AuthView>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errorKey, setErrorKey] = useState(0);
  const [resetSentTo, setResetSentTo] = useState('');
  const [successInfo, setSuccessInfo] = useState<{ title: string; subtitle: string } | null>(null);

  useEffect(() => {
    setView(initialMode);
    setError('');
    setConfirmPassword('');
    setResetSentTo('');
    setSuccessInfo(null);
    setShowPassword(false);
    setShowConfirm(false);
  }, [initialMode, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  const trimmedEmail = email.trim();
  const gmailValid = trimmedEmail.length > 0 && isStrictGmail(trimmedEmail);
  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const passwordsMatch = confirmPassword.length > 0 && confirmPassword === password;
  const nameValid = name.trim().length >= 3 && /^[a-zA-Z\s.'-]+$/.test(name.trim());

  const showError = (msg: string) => {
    setError(msg);
    setErrorKey((k) => k + 1);
  };

  const switchView = (next: AuthView) => {
    setView(next);
    setError('');
    setResetSentTo('');
    if (next === 'login') setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const normalizedEmail = email.trim().toLowerCase();

    if (view === 'reset') {
      if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        showError('Please enter the email address linked to your BYOX account.');
        return;
      }
      setSubmitting(true);
      try {
        await sendPasswordResetEmail(auth, normalizedEmail);
        setResetSentTo(normalizedEmail);
      } catch (err) {
        showError(humanizeAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (view === 'signup') {
      if (!nameValid) {
        showError('Please enter your real full name (at least 3 letters, no numbers).');
        return;
      }
      if (!isStrictGmail(normalizedEmail)) {
        showError(
          'Only valid @gmail.com addresses are accepted for sign up (no other domains or + aliases).'
        );
        return;
      }
      if (password.length < 6) {
        showError('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        showError('Confirm password does not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (view === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
        await updateProfile(cred.user, { displayName: name.trim() });
        sendEmailVerification(cred.user).catch(() => {});
        const profile = await ensureUserProfile(cred.user, name.trim(), true);
        setSuccessInfo({
          title: 'Account created',
          subtitle: `Welcome to BYOX, ${profile.displayName}. Opening your workspace...`,
        });
        setPassword('');
        setConfirmPassword('');
        window.setTimeout(() => {
          onAuthenticated(profile);
          onClose();
        }, 680);
      } else {
        const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
        const profile = await ensureUserProfile(cred.user);
        setSuccessInfo({
          title: 'Welcome back',
          subtitle: `Signed in as ${profile.displayName}. Loading your dashboard...`,
        });
        setPassword('');
        window.setTimeout(() => {
          onAuthenticated(profile);
          onClose();
        }, 560);
      }
    } catch (err) {
      showError(humanizeAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const inputBase =
    'w-full py-2.5 sm:py-3 rounded-xl border bg-slate-50/80 dark:bg-slate-900/85 text-sm text-[#070B14] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-[#0D1320] transition-all duration-150';

  const inputNormal =
    'border-slate-200 dark:border-slate-700/90 focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/15';

  const inputError =
    'border-red-400 dark:border-red-500/80 focus:border-red-500 focus:ring-2 focus:ring-red-500/15';

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => {
              if (!submitting) onClose();
            }}
            className="fixed inset-0 bg-[#050811]/75 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 16 }}
            transition={{ duration: 0.28, ease: EASE_OUT }}
            role="dialog"
            aria-modal="true"
            aria-label={
              view === 'signup'
                ? 'Create your BYOX account'
                : view === 'reset'
                  ? 'Reset your password'
                  : 'Sign in to BYOX'
            }
            className="relative z-10 w-full max-w-[960px] max-h-[94dvh] overflow-y-auto overscroll-contain grid grid-cols-1 md:grid-cols-12 bg-white dark:bg-[#0B101B] text-[#070B14] dark:text-slate-100 rounded-t-[24px] sm:rounded-[28px] shadow-[0_40px_110px_-24px_rgba(0,0,0,0.62)] border border-slate-200/80 dark:border-slate-800 pb-[env(safe-area-inset-bottom)]"
          >
            {/* Left Bespoke 3D Sapphire Glass Showcase */}
            <div className="hidden md:flex md:col-span-5 relative bg-[#070B14] text-white p-8 lg:p-9 flex-col justify-between overflow-hidden">
              <motion.img
                src={AUTH_BACKDROP}
                alt="BYOX sapphire glass showcase"
                referrerPolicy="no-referrer"
                initial={{ scale: 1.06 }}
                animate={{ scale: 1 }}
                transition={{ duration: 1.2, ease: EASE_OUT }}
                className="absolute inset-0 w-full h-full object-cover opacity-80"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/45 to-[#070B14]/70" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-[#0052FF]/25 blur-[90px]"
              />

              <div className="relative z-10">
                <ByoxLogo compact dark />
              </div>

              <div className="relative z-10 space-y-6">
                <div className="space-y-2.5">
                  <h3 className="font-display font-extrabold text-[26px] leading-[1.12] tracking-[-0.02em] text-balance">
                    Command every agency ad account from one desk.
                  </h3>
                  <p className="text-[13px] leading-relaxed text-slate-300/90 max-w-[300px]">
                    Secure email access to issued accounts, USDT wallet ledger, and live team delivery updates.
                  </p>
                </div>

                <div className="divide-y divide-white/10 border-t border-white/10 text-[12.5px] text-slate-200/95">
                  <div className="flex items-center justify-between py-2.5">
                    <span>Verified access</span>
                    <span className="font-mono text-[11.5px] text-slate-300">@gmail.com</span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span>Agency protection</span>
                    <span className="font-mono text-[11.5px] text-slate-300 tabular-nums">1 + 3 replacements</span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span>Wallet settlement</span>
                    <span className="font-mono text-[11.5px] text-slate-300">USDT · TRC20 / BEP20</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Animated Auth Form */}
            <div className="md:col-span-7 p-6 sm:p-9 lg:p-10 relative flex flex-col justify-center min-h-[480px]">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                aria-label="Close authentication dialog"
                className="absolute top-4 right-4 sm:top-5 sm:right-5 p-2 rounded-xl text-slate-400 hover:text-[#070B14] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="md:hidden mb-5">
                <ByoxLogo compact autoDark />
              </div>

              <AnimatePresence mode="wait">
                {successInfo ? (
                  <motion.div
                    key="auth-success"
                    initial={{ opacity: 0, scale: 0.96, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.25, ease: EASE_OUT }}
                    className="py-12 text-center flex flex-col items-center justify-center"
                  >
                    <motion.div
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                      className="w-16 h-16 rounded-2xl bg-emerald-500/12 dark:bg-emerald-500/18 border border-emerald-500/25 flex items-center justify-center mb-5"
                    >
                      <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
                    </motion.div>
                    <h2 className="font-display font-extrabold text-2xl text-[#070B14] dark:text-white tracking-tight">
                      {successInfo.title}
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-[320px]">
                      {successInfo.subtitle}
                    </p>
                  </motion.div>
                ) : (
                  <motion.div
                    key="auth-shell"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <div className="mb-6 pr-8">
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={view}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.18, ease: EASE_OUT }}
                        >
                          <h2 className="font-display font-extrabold text-2xl sm:text-[30px] text-[#070B14] dark:text-white tracking-[-0.025em] leading-tight text-balance">
                            {view === 'login'
                              ? 'Sign in to BYOX'
                              : view === 'signup'
                                ? 'Create your account'
                                : 'Reset your password'}
                          </h2>
                          <p className="text-[13px] sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                            {view === 'login'
                              ? 'Enter your email and password to open your dashboard.'
                              : view === 'signup'
                                ? 'Register with your verified @gmail.com address to get started.'
                                : 'We will send a secure password reset link straight to your inbox.'}
                          </p>
                        </motion.div>
                      </AnimatePresence>
                    </div>

                    {view !== 'reset' && (
                      <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 mb-5">
                        {(['login', 'signup'] as const).map((tab) => (
                          <button
                            key={tab}
                            type="button"
                            onClick={() => switchView(tab)}
                            className={`relative py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              view === tab
                                ? 'text-[#070B14] dark:text-white'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                            }`}
                          >
                            {view === tab && (
                              <motion.span
                                layoutId="authActiveTab"
                                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                                className="absolute inset-0 bg-white dark:bg-slate-700/95 rounded-lg shadow-xs"
                              />
                            )}
                            <span className="relative z-10">
                              {tab === 'login' ? 'Log In' : 'Sign Up'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    <AnimatePresence mode="wait">
                      {error && (
                        <motion.div
                          key={errorKey}
                          initial={{ opacity: 0, x: 0, y: -4 }}
                          animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0], y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.32 }}
                          role="alert"
                          className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/70 text-xs text-red-700 dark:text-red-300 leading-relaxed"
                        >
                          {error}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <AnimatePresence mode="wait">
                      {view === 'reset' && resetSentTo ? (
                        <motion.div
                          key="reset-sent"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ duration: 0.22, ease: EASE_OUT }}
                          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-6 text-center space-y-4"
                        >
                          <div className="w-12 h-12 rounded-xl bg-[#0052FF]/10 dark:bg-[#0052FF]/20 text-[#0052FF] dark:text-blue-400 flex items-center justify-center mx-auto">
                            <KeyRound className="w-6 h-6" />
                          </div>
                          <div className="space-y-1">
                            <h3 className="font-display font-bold text-lg text-[#070B14] dark:text-white">
                              Check your email
                            </h3>
                            <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                              A reset link has been sent to{' '}
                              <span className="font-mono font-semibold text-[#070B14] dark:text-white">
                                {resetSentTo}
                              </span>
                              . Open the email (including Spam) to set a new password.
                            </p>
                          </div>
                          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                            <button
                              type="button"
                              onClick={() => switchView('login')}
                              className="flex-1 py-2.5 px-4 rounded-xl bg-[#0052FF] hover:bg-[#003ECC] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Back to Sign In
                            </button>
                            <button
                              type="button"
                              onClick={() => setResetSentTo('')}
                              className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0052FF] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Send again
                            </button>
                          </div>
                        </motion.div>
                      ) : (
                        <motion.form
                          key={view}
                          initial={{ opacity: 0, x: view === 'signup' ? 14 : -14 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: view === 'signup' ? -14 : 14 }}
                          transition={{ duration: 0.22, ease: EASE_OUT }}
                          onSubmit={handleSubmit}
                          className="space-y-4"
                        >
                          {view === 'signup' && (
                            <div>
                              <div className="flex items-center justify-between mb-1.5">
                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                                  Full name
                                </label>
                                {name.trim().length > 0 && (
                                  <span
                                    className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                                      nameValid
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'text-slate-400'
                                    }`}
                                  >
                                    {nameValid && <Check className="w-3 h-3" />}
                                    {nameValid ? 'Looks good' : 'Min 3 letters'}
                                  </span>
                                )}
                              </div>
                              <div className="relative">
                                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                  type="text"
                                  required
                                  autoComplete="name"
                                  value={name}
                                  onChange={(e) => setName(e.target.value)}
                                  placeholder="Your full name"
                                  className={`${inputBase} ${inputNormal} pl-10 pr-4`}
                                />
                              </div>
                            </div>
                          )}

                          <div>
                            <div className="flex items-center justify-between mb-1.5">
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                                {view === 'signup' ? 'Gmail address' : 'Email address'}
                              </label>
                              {view === 'signup' && trimmedEmail.length > 0 && (
                                <span
                                  className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                                    gmailValid
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-red-500 dark:text-red-400'
                                  }`}
                                >
                                  {gmailValid && <Check className="w-3 h-3" />}
                                  {gmailValid ? 'Valid Gmail' : '@gmail.com only'}
                                </span>
                              )}
                            </div>
                            <div className="relative">
                              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                              <input
                                type="email"
                                required
                                autoComplete="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder={
                                  view === 'signup' ? 'yourname@gmail.com' : 'you@gmail.com'
                                }
                                className={`${inputBase} ${
                                  view === 'signup' && trimmedEmail.length > 0 && !gmailValid
                                    ? inputError
                                    : inputNormal
                                } pl-10 pr-4`}
                              />
                            </div>
                          </div>

                          {view !== 'reset' && (
                            <div
                              className={
                                view === 'signup' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3.5' : ''
                              }
                            >
                              <div>
                                <div className="flex items-center justify-between mb-1.5">
                                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                                    Password
                                  </label>
                                  {view === 'login' && (
                                    <button
                                      type="button"
                                      onClick={() => switchView('reset')}
                                      className="text-[11.5px] font-semibold text-[#0052FF] dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                                    >
                                      Forgot password?
                                    </button>
                                  )}
                                  {view === 'signup' && strength.label && (
                                    <span className={`text-[11px] font-medium ${strength.textColor}`}>
                                      {strength.label}
                                    </span>
                                  )}
                                </div>
                                <div className="relative">
                                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                  <input
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    autoComplete={
                                      view === 'signup' ? 'new-password' : 'current-password'
                                    }
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder={
                                      view === 'signup' ? 'Create password' : 'Enter password'
                                    }
                                    className={`${inputBase} ${inputNormal} pl-10 pr-10`}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowPassword((v) => !v)}
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#070B14] dark:hover:text-white transition-colors cursor-pointer"
                                  >
                                    {showPassword ? (
                                      <EyeOff className="w-4 h-4" />
                                    ) : (
                                      <Eye className="w-4 h-4" />
                                    )}
                                  </button>
                                </div>

                                {view === 'signup' && password.length > 0 && (
                                  <div className="grid grid-cols-4 gap-1.5 mt-2">
                                    {[1, 2, 3, 4].map((step) => (
                                      <motion.div
                                        key={step}
                                        initial={{ scaleX: 0.4, opacity: 0.5 }}
                                        animate={{
                                          scaleX: 1,
                                          opacity: strength.score >= step ? 1 : 0.35,
                                        }}
                                        transition={{ duration: 0.18 }}
                                        className={`h-1 rounded-full origin-left ${
                                          strength.score >= step
                                            ? strength.barColor
                                            : 'bg-slate-200 dark:bg-slate-700'
                                        }`}
                                      />
                                    ))}
                                  </div>
                                )}
                              </div>

                              {view === 'signup' && (
                                <div>
                                  <div className="flex items-center justify-between mb-1.5">
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                                      Confirm password
                                    </label>
                                    {confirmPassword.length > 0 && (
                                      <span
                                        className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                                          passwordsMatch
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : 'text-red-500 dark:text-red-400'
                                        }`}
                                      >
                                        {passwordsMatch && <Check className="w-3 h-3" />}
                                        {passwordsMatch ? 'Matched' : 'Mismatch'}
                                      </span>
                                    )}
                                  </div>
                                  <div className="relative">
                                    <input
                                      type={showConfirm ? 'text' : 'password'}
                                      required
                                      autoComplete="new-password"
                                      value={confirmPassword}
                                      onChange={(e) => setConfirmPassword(e.target.value)}
                                      placeholder="Re-enter password"
                                      className={`${inputBase} ${
                                        confirmPassword.length > 0 && !passwordsMatch
                                          ? inputError
                                          : inputNormal
                                      } pl-3.5 pr-10`}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setShowConfirm((v) => !v)}
                                      aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#070B14] dark:hover:text-white transition-colors cursor-pointer"
                                    >
                                      {showConfirm ? (
                                        <EyeOff className="w-4 h-4" />
                                      ) : (
                                        <Eye className="w-4 h-4" />
                                      )}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          <motion.button
                            type="submit"
                            disabled={submitting}
                            whileTap={{ scale: 0.99 }}
                            className="byox-btn-shine w-full mt-1 py-3.5 px-5 rounded-xl bg-[#0052FF] hover:bg-[#003ECC] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer shadow-[0_12px_28px_-10px_rgba(0,82,255,0.55)]"
                          >
                            {submitting ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : view === 'login' ? (
                              <>
                                <span>Sign In to Dashboard</span>
                                <ArrowRight className="w-4 h-4" />
                              </>
                            ) : view === 'signup' ? (
                              <>
                                <span>Create BYOX Account</span>
                                <ArrowRight className="w-4 h-4" />
                              </>
                            ) : (
                              <>
                                <span>Send Reset Link</span>
                                <ArrowRight className="w-4 h-4" />
                              </>
                            )}
                          </motion.button>

                          {view === 'reset' ? (
                            <button
                              type="button"
                              onClick={() => switchView('login')}
                              className="w-full pt-1 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0052FF] dark:hover:text-blue-400 transition-colors cursor-pointer"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" />
                              Back to Sign In
                            </button>
                          ) : (
                            <div className="pt-2 border-t border-slate-100 dark:border-slate-800/90 flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1.5">
                                <ShieldCheck className="w-3.5 h-3.5 text-[#0052FF] dark:text-blue-400 shrink-0" />
                                Protected email &amp; password sign-in
                              </span>
                              <button
                                type="button"
                                onClick={() => switchView(view === 'login' ? 'signup' : 'login')}
                                className="font-semibold text-[#0052FF] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                {view === 'login' ? 'Create account' : 'Have an account?'}
                              </button>
                            </div>
                          )}
                        </motion.form>
                      )}
                    </AnimatePresence>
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
