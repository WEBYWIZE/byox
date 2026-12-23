import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  X,
  Zap,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { ensureUserProfile } from '../lib/store';
import { UserProfile } from '../types';
import { ByoxLogo } from './BrandMark';

const AUTH_BACKDROP = '/src/assets/images/byox_auth_backdrop_1797616560117.jpg';

function isStrictGmail(rawEmail: string): boolean {
  const normalized = rawEmail.trim().toLowerCase();
  if (!normalized.endsWith('@gmail.com')) return false;
  const local = normalized.slice(0, -'@gmail.com'.length);
  if (local.length < 3 || local.length > 30) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  // Disallow '+' alias tricks and non-standard characters
  return /^[a-z0-9.]+$/.test(local);
}

function humanizeAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Incorrect email or password. Please check your credentials and try again.';
  }
  if (raw.includes('auth/user-not-found')) {
    return 'No BYOX account found for this email. Switch to Sign Up to create one.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'This Gmail is already registered. Please log in instead.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password should be at least 6 characters long.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Too many attempts detected. Please wait a few minutes and try again.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email & Password sign-in is disabled in Firebase Console (Authentication → Sign-in method). Enable it there or continue with Google right below.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Sign-in popup was closed before completing.';
  }
  if (raw.includes('auth/invalid-email')) {
    return 'Please enter a valid @gmail.com address.';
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
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setMode(initialMode);
    setError('');
    setConfirmPassword('');
  }, [initialMode, open]);

  const gmailValid = email.trim().length > 0 && isStrictGmail(email);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'signup') {
      if (name.trim().length < 3 || !/^[a-zA-Z\s.'-]+$/.test(name.trim())) {
        setError('Please enter your real full name (at least 3 letters, no numbers).');
        return;
      }
      if (!isStrictGmail(email)) {
        setError(
          'Only valid @gmail.com addresses are accepted for sign up (no other domains or + aliases).'
        );
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Confirm password does not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(
          auth,
          email.trim().toLowerCase(),
          password
        );
        await updateProfile(cred.user, { displayName: name.trim() });
        sendEmailVerification(cred.user).catch(() => {});
        const profile = await ensureUserProfile(cred.user, name.trim(), true);
        onAuthenticated(profile);
      } else {
        const cred = await signInWithEmailAndPassword(
          auth,
          email.trim().toLowerCase(),
          password
        );
        const profile = await ensureUserProfile(cred.user);
        onAuthenticated(profile);
      }
      setPassword('');
      setConfirmPassword('');
      onClose();
    } catch (err) {
      setError(humanizeAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const userEmail = cred.user.email || '';
      if (mode === 'signup' && !userEmail.toLowerCase().endsWith('@gmail.com')) {
        await signOut(auth);
        setError('Only @gmail.com Google accounts are accepted for sign up.');
        return;
      }
      const profile = await ensureUserProfile(cred.user);
      onAuthenticated(profile);
      onClose();
    } catch (err) {
      setError(humanizeAuthError(err));
    } finally {
      setGoogleLoading(false);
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
            className="fixed inset-0 bg-[#070B14]/70 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 28 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 20 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-[960px] max-h-[94dvh] overflow-y-auto overscroll-contain grid grid-cols-1 md:grid-cols-12 bg-white dark:bg-slate-900 text-[#070B14] dark:text-slate-100 rounded-t-[24px] sm:rounded-[28px] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.55)] border border-slate-200/80 dark:border-slate-800 pb-[env(safe-area-inset-bottom)]"
          >
            {/* Left Bespoke 3D Sapphire Glass Showcase */}
            <div className="hidden md:flex md:col-span-5 relative bg-[#070B14] text-white p-8 flex-col justify-between overflow-hidden">
              <img
                src={AUTH_BACKDROP}
                alt=""
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/45 to-[#070B14]/60" />

              <div className="relative">
                <ByoxLogo compact dark />
              </div>

              <div className="relative z-10 space-y-5">
                <h3 className="font-display font-extrabold text-2xl leading-tight">
                  Command every agency ad account from one desk.
                </h3>
                <div className="space-y-2.5 text-xs text-slate-200">
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/10">
                    <ShieldCheck className="w-4 h-4 text-[#60A5FA] shrink-0" />
                    <span>Gmail-only verified account access</span>
                  </div>
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/10">
                    <Zap className="w-4 h-4 text-[#FF7A45] shrink-0" />
                    <span>1 active account + 3 replacement credits included</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Clean Auth Form */}
            <div className="md:col-span-7 p-5 sm:p-9 pb-8 sm:pb-9 relative">
              <button
                onClick={onClose}
                aria-label="Close authentication dialog"
                className="absolute top-4 right-4 sm:top-5 sm:right-5 p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="md:hidden mb-4">
                <ByoxLogo compact autoDark />
              </div>

              <div className="mb-5 pr-8">
                <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#070B14] dark:text-white tracking-tight">
                  {mode === 'login' ? 'Sign in to BYOX' : 'Create your account'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {mode === 'login'
                    ? 'Manage your issued accounts, wallet, and live team logs.'
                    : 'Sign up with your @gmail.com address to get started.'}
                </p>
              </div>

              {/* Sliding Tab Switcher */}
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-5">
                {(['login', 'signup'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setMode(tab);
                      setError('');
                    }}
                    className={`relative py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      mode === tab
                        ? 'text-[#070B14] dark:text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {mode === tab && (
                      <motion.span
                        layoutId="authSplitTab"
                        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                        className="absolute inset-0 bg-white dark:bg-slate-700 rounded-lg shadow-sm"
                      />
                    )}
                    <span className="relative z-10">
                      {tab === 'login' ? 'Log In' : 'Sign Up'}
                    </span>
                  </button>
                ))}
              </div>

              {error && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 leading-relaxed">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your full name"
                        className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 text-sm text-[#070B14] dark:text-white focus:outline-none focus:bg-white focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/15 transition-all"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {mode === 'signup' ? 'Gmail Address (Only @gmail.com)' : 'Email Address'}
                    </label>
                    {mode === 'signup' && email.trim().length > 0 && (
                      <span
                        className={`text-[11px] font-semibold ${
                          gmailValid ? 'text-emerald-600' : 'text-red-500'
                        }`}
                      >
                        {gmailValid ? 'Valid Gmail' : '@gmail.com only'}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={mode === 'signup' ? 'yourname@gmail.com' : 'you@gmail.com'}
                      className={`w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border bg-slate-50/70 dark:bg-slate-800 text-sm text-[#070B14] dark:text-white focus:outline-none focus:bg-white transition-all ${
                        mode === 'signup' && email.trim().length > 0 && !gmailValid
                          ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-500/15'
                          : 'border-slate-200 dark:border-slate-700 focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/15'
                      }`}
                    />
                  </div>
                </div>

                <div className={mode === 'signup' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : ''}>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === 'signup' ? 'Create password' : 'Enter password'}
                        className="w-full pl-10 pr-9 py-2.5 sm:py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 text-sm text-[#070B14] dark:text-white focus:outline-none focus:bg-white focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/15 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {mode === 'signup' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Confirm Password
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className={`w-full px-3.5 py-2.5 sm:py-3 rounded-xl border bg-slate-50/70 dark:bg-slate-800 text-sm text-[#070B14] dark:text-white focus:outline-none focus:bg-white transition-all ${
                          confirmPassword.length > 0 && confirmPassword !== password
                            ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-500/15'
                            : 'border-slate-200 dark:border-slate-700 focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/15'
                        }`}
                      />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting || googleLoading}
                  className="byox-btn-shine w-full py-3.5 px-4 rounded-xl bg-[#0052FF] text-white text-sm font-semibold hover:bg-[#003ECC] transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {mode === 'login' ? 'Sign In to Dashboard' : 'Create BYOX Account'}
                </button>
              </form>

              <div className="relative my-4 flex items-center">
                <div className="flex-1 border-t border-slate-200 dark:border-slate-700" />
                <span className="px-3 text-xs text-slate-400">or</span>
                <div className="flex-1 border-t border-slate-200 dark:border-slate-700" />
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={submitting || googleLoading}
                className="w-full py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-[#070B14] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
              >
                {googleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                    <path fill="#EA4335" d="M12 5c1.8 0 3.4.6 4.7 1.7l3.1-3.1C17.8 1.8 15.1.7 12 .7 7.6.7 3.8 3.2 1.9 6.9l3.7 2.9C6.5 7 9 5 12 5z" />
                    <path fill="#4285F4" d="M23 12.2c0-.8-.1-1.5-.2-2.2H12v4.5h6.2c-.3 1.4-1.1 2.6-2.3 3.5l3.7 2.9c2.2-2 3.4-4.9 3.4-8.7z" />
                    <path fill="#FBBC05" d="M5.6 14.2c-.2-.7-.4-1.4-.4-2.2s.1-1.5.4-2.2L1.9 6.9C1 8.4.6 10.1.6 12s.5 3.6 1.3 5.1l3.7-2.9z" />
                    <path fill="#34A853" d="M12 23.3c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.7l-3.7 2.9c1.9 3.7 5.7 6.4 10.1 6.4z" />
                  </svg>
                )}
                Continue with Google
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
