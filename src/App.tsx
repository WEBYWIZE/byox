import React, { useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { auth, testConnection } from './lib/firebase';
import {
  DEFAULT_PAYMENT_CONFIG,
  ensureUserProfile,
  fetchWorkspaceData,
  savePaymentConfig,
  subscribePaymentConfig,
} from './lib/store';
import {
  ActivityLog,
  AgencyAdAccount,
  CatalogPackage,
  PaymentConfig,
  SupportTicket,
  UserProfile,
  WalletTransaction,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { Dashboard, DashboardSection } from './components/Dashboard';
import { AuthModal } from './components/AuthModal';
import { BuyAccountModal } from './components/BuyAccountModal';
import { TopUpModal } from './components/TopUpModal';
import { ByoxLogo } from './components/BrandMark';

function ByoxApp() {
  const [authReady, setAuthReady] = useState(false);
  const [view, setView] = useState<'landing' | 'dashboard'>('landing');
  const [dashboardSection, setDashboardSection] = useState<DashboardSection>('overview');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('byox_dark_mode') === '1';
    } catch {
      return false;
    }
  });

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [adAccounts, setAdAccounts] = useState<AgencyAdAccount[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig>(DEFAULT_PAYMENT_CONFIG);

  // Modals
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [buyOpen, setBuyOpen] = useState(false);
  const [pendingPkg, setPendingPkg] = useState<CatalogPackage | null>(null);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [topUpSuggested, setTopUpSuggested] = useState<number | undefined>(undefined);

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem('byox_dark_mode', darkMode ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    testConnection();
  }, []);

  useEffect(() => {
    if (!profile?.uid) {
      setPaymentConfig(DEFAULT_PAYMENT_CONFIG);
      return;
    }
    const unsub = subscribePaymentConfig((cfg) => {
      setPaymentConfig(cfg);
    });
    return unsub;
  }, [profile?.uid]);

  const loadWorkspace = useCallback(async (userProf: UserProfile) => {
    setWorkspaceLoading(true);
    try {
      const data = await fetchWorkspaceData(userProf);
      setAdAccounts(data.adAccounts);
      setTransactions(data.transactions);
      setActivityLogs(data.activityLogs);
      setSupportTickets(data.supportTickets);
      setUsers(data.users);
      const freshSelf = data.users.find((u) => u.uid === userProf.uid);
      if (freshSelf) {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                walletInr: freshSelf.walletInr,
                walletUsd: freshSelf.walletUsd,
                accountsIssued: freshSelf.accountsIssued,
                role: freshSelf.role,
                status: freshSelf.status,
              }
            : prev
        );
      }
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setProfile(null);
        setAdAccounts([]);
        setTransactions([]);
        setActivityLogs([]);
        setSupportTickets([]);
        setUsers([]);
        setView('landing');
        setAuthReady(true);
        return;
      }

      try {
        const userProf = await ensureUserProfile(fbUser);
        setProfile(userProf);
        await loadWorkspace(userProf);
      } catch (err) {
        console.error('Auth hydration failed:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [loadWorkspace]);

  const handleAuthenticated = async (newProfile: UserProfile) => {
    setProfile(newProfile);
    setDashboardSection('overview');
    setView('dashboard');
    await loadWorkspace(newProfile);
    if (pendingPkg) {
      setBuyOpen(true);
    } else {
      notify(`Welcome to BYOX, ${newProfile.displayName}!`);
    }
  };

  const handleOpenAuth = (mode: 'login' | 'signup') => {
    setAuthMode(mode);
    setAuthOpen(true);
  };

  const handleSelectPackage = (pkg: CatalogPackage) => {
    setPendingPkg(pkg);
    if (!profile) {
      setAuthMode('signup');
      setAuthOpen(true);
      return;
    }
    setView('dashboard');
    setDashboardSection('accounts');
    setBuyOpen(true);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setView('landing');
    notify('Signed out safely.');
  };

  const handleRefresh = async () => {
    if (!profile) return;
    await loadWorkspace(profile);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#070B14] flex flex-col items-center justify-center gap-4">
        <ByoxLogo autoDark />
        <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400 text-xs font-medium">
          <Loader2 className="w-4 h-4 animate-spin text-[#0052FF]" />
          Loading workspace...
        </div>
      </div>
    );
  }

  return (
    <>
      {view === 'dashboard' && profile ? (
        <Dashboard
          profile={profile}
          adAccounts={adAccounts}
          transactions={transactions}
          activityLogs={activityLogs}
          supportTickets={supportTickets}
          users={users}
          loading={workspaceLoading}
          darkMode={darkMode}
          activeSection={dashboardSection}
          onSectionChange={setDashboardSection}
          onToggleDark={() => setDarkMode((v) => !v)}
          onRefresh={handleRefresh}
          onOpenBuy={(pkg) => {
            setPendingPkg(pkg || null);
            setBuyOpen(true);
          }}
          onOpenTopUp={(suggested) => {
            setTopUpSuggested(suggested);
            setTopUpOpen(true);
          }}
          onBackHome={() => setView('landing')}
          onSignOut={handleSignOut}
          onNotify={notify}
          onProfileNameChange={(name) =>
            setProfile((p) => (p ? { ...p, displayName: name } : p))
          }
          paymentConfig={paymentConfig}
          onSavePaymentConfig={async (next) => {
            await savePaymentConfig(profile, next, paymentConfig);
            await loadWorkspace(profile);
            notify('USDT receiving addresses updated live.');
          }}
        />
      ) : (
        <LandingPage
          userProfile={profile}
          onOpenAuth={handleOpenAuth}
          onGoToDashboard={(sec) => {
            setDashboardSection((sec as DashboardSection) || 'overview');
            setView('dashboard');
          }}
          onSelectPackage={handleSelectPackage}
        />
      )}

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      {profile && (
        <>
          <BuyAccountModal
            open={buyOpen}
            initialPackage={pendingPkg}
            profile={profile}
            onClose={() => setBuyOpen(false)}
            onOpenTopUp={(suggested) => {
              setBuyOpen(false);
              setTopUpSuggested(suggested);
              setTopUpOpen(true);
            }}
            onSuccess={async (message, newWalletInr, newWalletUsd, accountsCount) => {
              const nextProfile = {
                ...profile,
                walletInr: newWalletInr,
                walletUsd: newWalletUsd,
                accountsIssued: accountsCount,
              };
              setProfile(nextProfile);
              await loadWorkspace(nextProfile);
              notify(message);
            }}
          />

          <TopUpModal
            open={topUpOpen}
            suggestedAmountUsd={topUpSuggested}
            profile={profile}
            paymentConfig={paymentConfig}
            onClose={() => setTopUpOpen(false)}
            onSubmitted={async (message) => {
              await loadWorkspace(profile);
              notify(message);
            }}
          />
        </>
      )}

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className="fixed bottom-6 right-6 z-[60] max-w-sm bg-[#0A0E17] text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-2.5 text-sm font-medium"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <ByoxApp />
      </ErrorBoundary>
    </MotionConfig>
  );
}
