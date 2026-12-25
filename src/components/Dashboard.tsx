import React, { useEffect, useRef, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  HelpCircle,
  Inbox,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  List,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ActivityCategory,
  ActivityLog,
  AgencyAdAccount,
  CatalogPackage,
  PaymentConfig,
  SupportChat,
  SupportTicket,
  UserProfile,
  WalletTransaction,
} from '../types';
import {
  adminApproveDeposit,
  adminApproveWithdraw,
  adminDeleteUser,
  adminRejectDeposit,
  adminRejectWithdraw,
  adminResolveTicket,
  adminUpdateAdAccount,
  adminUpdateUser,
  requestAccountReplacement,
  submitUsdtWithdraw,
  subscribeClientSupportChat,
  subscribeSupportChatsForAdmin,
  updateUserDisplayName,
} from '../lib/store';
import { ADMIN_EMAIL } from '../lib/firebase';
import {
  CATALOG_PACKAGES,
  INR_PER_USD,
  USDT_FEE_PERCENT,
  USDT_MIN_DEPOSIT_USD,
  USDT_NETWORKS,
  formatRelativeTime,
  formatUsd,
} from '../data/catalog';
import { ByoxLogo, PlatformIcon } from './BrandMark';
import { AdminCommandCenter } from './AdminCommandCenter';
import { SupportInbox } from './SupportInbox';
import { AddAdFundModal } from './AddAdFundModal';

const AGENCY_VAULT_ART = '/src/assets/images/byox_agency_vault_card_1797621137215.jpg';
const FB_ACCOUNTS_ART = '/src/assets/images/desk_fb_accounts_hero_1797622905042.jpg';
const FB_PAGES_ART = '/src/assets/images/desk_fb_pages_hero_1797622905821.jpg';
const BMS_VAULT_ART = '/src/assets/images/desk_bms_vault_hero_1797622904397.jpg';
const OVERVIEW_HERO_ART = '/src/assets/images/overview_command_hero_1797622906990.jpg';
const WALLET_ART = '/src/assets/images/byox_wallet_graphic_1797621137735.jpg';
const EMPTY_DESK_ART = '/src/assets/images/byox_empty_desk_art_1797621138076.jpg';
const WELCOME_MEMOJI = '/assets/aistudio/images_e240c2ff.jpg';

const handleSpotlightMove = (e: React.MouseEvent<HTMLElement>) => {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
};

const AnimatedNumber: React.FC<{
  value: number;
  formatter?: (n: number) => string;
  duration?: number;
}> = ({ value, formatter, duration = 700 }) => {
  const [display, setDisplay] = React.useState(0);
  React.useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const from = 0;
    const tick = (now: number) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 4);
      setDisplay(from + (value - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{formatter ? formatter(display) : Math.round(display).toLocaleString('en-US')}</>;
};

export type ServiceSectionKey = 'accounts' | 'fb_accounts' | 'fb_pages' | 'bms';

export type DashboardSection =
  | 'overview'
  | 'accounts'
  | 'fb_accounts'
  | 'fb_pages'
  | 'bms'
  | 'wallet'
  | 'admin'
  | 'inbox'
  | 'users'
  | 'activity'
  | 'support';

function classifyOrderType(acc: AgencyAdAccount): ServiceSectionKey {
  const label = `${acc.planLabel || ''}`.toLowerCase();
  if (label.includes('fb page') || label === 'page') return 'fb_pages';
  if (label.includes('fb account') || label.includes('with mail')) return 'fb_accounts';
  if (
    label.includes('business manager') ||
    label.includes('(bm)') ||
    label.includes('limit bm') ||
    label.includes('verified bm') ||
    /\bbm\b/.test(label)
  ) {
    return 'bms';
  }
  return 'accounts';
}

function getAssetDetailRows(acc: AgencyAdAccount): { label: string; value: string }[] {
  const kind = classifyOrderType(acc);
  const rows: { label: string; value: string }[] = [];
  const rawWa = acc.niche?.startsWith('WA:') ? acc.niche.replace(/^WA:\s*/i, '').trim() : '';

  if (kind === 'fb_accounts') {
    acc.bmIds.forEach((val, idx) => {
      const label = val.includes('@')
        ? 'Contact Email'
        : /\d{6,}/.test(val)
          ? 'WhatsApp'
          : `Detail ${idx + 1}`;
      rows.push({ label, value: val });
    });
  } else if (kind === 'fb_pages') {
    const labels = ['FB Registered Email', 'FB Profile Link', 'Contact Email'];
    acc.bmIds.forEach((val, idx) => {
      rows.push({ label: labels[idx] || `Detail ${idx + 1}`, value: val });
    });
  } else if (kind === 'bms') {
    const labels = ['BM Registered Email', 'Contact Email', 'WhatsApp'];
    acc.bmIds.forEach((val, idx) => {
      rows.push({ label: labels[idx] || `Detail ${idx + 1}`, value: val });
    });
  } else {
    acc.bmIds.forEach((val, idx) => {
      rows.push({ label: `BM ID ${idx + 1}`, value: val });
    });
  }

  if (rawWa && !rows.some((r) => r.value.replace(/\s+/g, '') === rawWa.replace(/\s+/g, ''))) {
    rows.push({ label: 'WhatsApp', value: rawWa });
  }
  return rows;
}

function getDefaultUpdateNote(kind: ServiceSectionKey): string {
  if (kind === 'fb_pages') return 'Check your Business Manager';
  if (kind === 'bms') return 'Check your mail — invite link sent';
  if (kind === 'fb_accounts') return 'Credentials delivered below';
  return '';
}

function getAssetUpdatePresets(kind: ServiceSectionKey): string[] {
  if (kind === 'fb_accounts') {
    return [
      'Credentials delivered below',
      'Check your mail — invite link sent',
      'ID & Pass sent on WhatsApp',
    ];
  }
  if (kind === 'fb_pages') {
    return [
      'Check your Business Manager',
      'Page invite sent to your FB',
      'Page transfer completed',
    ];
  }
  return [
    'Check your mail — invite link sent',
    'BM ownership transfer ready',
    'Delivered — check email inbox',
  ];
}

function getDeliveryCredRows(
  acc: AgencyAdAccount
): { key: string; label: string; value: string; secret?: boolean }[] {
  const rows: { key: string; label: string; value: string; secret?: boolean }[] = [];
  if (acc.deliveryFbId?.trim()) {
    rows.push({ key: `${acc.id}-fbId`, label: 'FB ID', value: acc.deliveryFbId.trim() });
  }
  if (acc.deliveryFbPassword?.trim()) {
    rows.push({
      key: `${acc.id}-fbPass`,
      label: 'FB Password',
      value: acc.deliveryFbPassword.trim(),
      secret: true,
    });
  }
  if (acc.deliveryEmail?.trim()) {
    rows.push({ key: `${acc.id}-email`, label: 'Email ID', value: acc.deliveryEmail.trim() });
  }
  if (acc.deliveryEmailPassword?.trim()) {
    rows.push({
      key: `${acc.id}-emailPass`,
      label: 'Email Password',
      value: acc.deliveryEmailPassword.trim(),
      secret: true,
    });
  }
  return rows;
}

function getAssetClientHint(kind: ServiceSectionKey): string {
  if (kind === 'fb_accounts') {
    return 'Your FB & email login details will appear securely right here once issued.';
  }
  if (kind === 'fb_pages') {
    return 'Our team will transfer your page — check your Business Manager once updated.';
  }
  return 'Our team will send your BM invite link — check your mail once updated.';
}

interface DashboardProps {
  profile: UserProfile;
  adAccounts: AgencyAdAccount[];
  transactions: WalletTransaction[];
  activityLogs: ActivityLog[];
  supportTickets: SupportTicket[];
  users: UserProfile[];
  loading: boolean;
  darkMode: boolean;
  activeSection: DashboardSection;
  onSectionChange: (section: DashboardSection) => void;
  onToggleDark: () => void;
  onRefresh: () => Promise<void>;
  onOpenBuy: (pkg?: CatalogPackage | null) => void;
  onOpenTopUp: (suggested?: number) => void;
  onBackHome: () => void;
  onSignOut: () => void;
  onNotify: (msg: string) => void;
  onProfileNameChange: (name: string) => void;
  paymentConfig?: PaymentConfig;
  onSavePaymentConfig?: (next: {
    trc20Address: string;
    bep20Address: string;
    feePercent: number;
    minDepositUsd: number;
  }) => Promise<void>;
}

const SECTION_LABELS: Record<DashboardSection, string> = {
  overview: 'Overview',
  accounts: 'Agency ad accounts',
  fb_accounts: 'FB accounts',
  fb_pages: 'FB pages',
  bms: 'Business Managers',
  wallet: 'Wallet & ledger',
  admin: 'Admin Desk',
  inbox: 'Support Inbox',
  users: 'User management',
  activity: 'Activity tracker',
  support: 'Support chat',
};

const STATUS_STYLE: Record<AgencyAdAccount['status'], { label: string; cls: string }> = {
  active: {
    label: 'Active',
    cls: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 dark:ring-1 dark:ring-inset dark:ring-emerald-500/25',
  },
  pending: {
    label: 'Pending',
    cls: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 dark:ring-1 dark:ring-inset dark:ring-amber-500/25',
  },
  replacement_requested: {
    label: 'Replacement requested',
    cls: 'text-[#0052FF] dark:text-blue-300 bg-blue-50 dark:bg-[#0052FF]/20 dark:ring-1 dark:ring-inset dark:ring-blue-400/25',
  },
  replaced: {
    label: 'Replaced',
    cls: 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 dark:ring-1 dark:ring-inset dark:ring-slate-700',
  },
  suspended: {
    label: 'Suspended',
    cls: 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-500/15 dark:ring-1 dark:ring-inset dark:ring-red-500/25',
  },
};

export const Dashboard: React.FC<DashboardProps> = ({
  profile,
  adAccounts,
  transactions,
  activityLogs,
  supportTickets,
  users,
  loading,
  darkMode,
  activeSection,
  onSectionChange,
  onToggleDark,
  onRefresh,
  onOpenBuy,
  onOpenTopUp,
  onBackHome,
  onSignOut,
  onNotify,
  onProfileNameChange,
  paymentConfig,
  onSavePaymentConfig,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [accountTab, setAccountTab] = useState<'accounts' | 'history' | 'replacements'>('accounts');
  const [assetTab, setAssetTab] = useState<'orders' | 'history'>('orders');
  const [accountViewMode, setAccountViewMode] = useState<'table' | 'cards'>('cards');
  const [searchQuery, setSearchQuery] = useState('');
  const [activityFilter, setActivityFilter] = useState<'all' | ActivityCategory>('all');
  const [activityUserFilter, setActivityUserFilter] = useState('');
  const [selectedUserDrawer, setSelectedUserDrawer] = useState<UserProfile | null>(null);
  const [confirmDrawerDelete, setConfirmDrawerDelete] = useState(false);
  const [copiedId, setCopiedId] = useState('');
  const [busyId, setBusyId] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [bmDetailAccount, setBmDetailAccount] = useState<AgencyAdAccount | null>(null);
  const [fundModalAccount, setFundModalAccount] = useState<AgencyAdAccount | null>(null);
  const [fulfillAccount, setFulfillAccount] = useState<AgencyAdAccount | null>(null);
  const [fulfillNote, setFulfillNote] = useState('');
  const [fulfillCreds, setFulfillCreds] = useState({
    deliveryFbId: '',
    deliveryFbPassword: '',
    deliveryEmail: '',
    deliveryEmailPassword: '',
  });
  const [fulfillSaving, setFulfillSaving] = useState(false);
  const [revealedCredKeys, setRevealedCredKeys] = useState<Record<string, boolean>>({});
  const toggleRevealCred = (key: string) =>
    setRevealedCredKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [editName, setEditName] = useState(profile.displayName);

  // Live WhatsApp-style Support Inbox state
  const [supportChats, setSupportChats] = useState<SupportChat[]>([]);
  const [clientChat, setClientChat] = useState<SupportChat | null>(null);
  const [targetChatUid, setTargetChatUid] = useState<string | null>(null);

  // Wallet Deposit / Withdraw & Ledger state
  const [walletMode, setWalletMode] = useState<'deposit' | 'withdraw'>('deposit');
  const [walletNetwork, setWalletNetwork] = useState<'TRC20' | 'BEP20'>('TRC20');
  const [depositPreset, setDepositPreset] = useState<number>(250);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawAddress, setWithdrawAddress] = useState('');
  const [withdrawError, setWithdrawError] = useState('');
  const [withdrawSubmitting, setWithdrawSubmitting] = useState(false);
  const [ledgerFilter, setLedgerFilter] = useState<'all' | 'topup' | 'withdraw' | 'purchase' | 'pending'>('all');
  const [ledgerSearch, setLedgerSearch] = useState('');

  const isAdmin = profile.role === 'admin';

  // Real-time inbox listeners (admin receives every client thread; client listens to own doc)
  useEffect(() => {
    if (!profile.uid) return;
    if (isAdmin) {
      const unsub = subscribeSupportChatsForAdmin(
        (chats) => setSupportChats(chats),
        () => {}
      );
      return () => unsub();
    }
    const unsub = subscribeClientSupportChat(
      profile.uid,
      (chat) => setClientChat(chat),
      () => {}
    );
    return () => unsub();
  }, [profile.uid, isAdmin]);

  const unreadInboxCount = useMemo(
    () =>
      isAdmin
        ? supportChats.reduce((sum, c) => sum + (c.unreadForAdmin > 0 ? c.unreadForAdmin : 0), 0)
        : clientChat?.unreadForUser || 0,
    [isAdmin, supportChats, clientChat]
  );

  const openChatWithClient = (clientUid?: string) => {
    if (isAdmin) {
      if (clientUid) setTargetChatUid(clientUid);
      onSectionChange('inbox');
    } else {
      onSectionChange('support');
    }
  };

  const ordersBySection = useMemo(() => {
    const grouped: Record<ServiceSectionKey, AgencyAdAccount[]> = {
      accounts: [],
      fb_accounts: [],
      fb_pages: [],
      bms: [],
    };
    adAccounts.forEach((a) => {
      grouped[classifyOrderType(a)].push(a);
    });
    return grouped;
  }, [adAccounts]);

  const isPendingOrder = (a: AgencyAdAccount) =>
    a.status === 'pending' || a.status === 'replacement_requested';

  const pendingCountBySection = useMemo<Record<ServiceSectionKey, number>>(
    () => ({
      accounts: ordersBySection.accounts.filter(isPendingOrder).length,
      fb_accounts: ordersBySection.fb_accounts.filter(isPendingOrder).length,
      fb_pages: ordersBySection.fb_pages.filter(isPendingOrder).length,
      bms: ordersBySection.bms.filter(isPendingOrder).length,
    }),
    [ordersBySection]
  );

  const pendingAgencyAccounts = useMemo(
    () =>
      ordersBySection.accounts
        .filter(isPendingOrder)
        .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)),
    [ordersBySection.accounts]
  );

  const completedAgencyAccounts = useMemo(
    () =>
      ordersBySection.accounts
        .filter((a) => !isPendingOrder(a))
        .sort(
          (a, b) =>
            (b.updatedAt?.getTime() ?? b.createdAt?.getTime() ?? 0) -
            (a.updatedAt?.getTime() ?? a.createdAt?.getTime() ?? 0)
        ),
    [ordersBySection.accounts]
  );

  const agencyOnlyPackages = useMemo(
    () => CATALOG_PACKAGES.filter((p) => p.id === 'meta-blackhat-agency'),
    []
  );
  const fbAccountPackages = useMemo(
    () => CATALOG_PACKAGES.filter((p) => p.id === 'fb-account-mail'),
    []
  );
  const fbPagePackages = useMemo(
    () => CATALOG_PACKAGES.filter((p) => p.id === 'fb-page-ready'),
    []
  );
  const bmPackages = useMemo(
    () =>
      CATALOG_PACKAGES.filter((p) =>
        ['meta-bm-standard', 'meta-bm-250-limit', 'meta-bm-2k-verified'].includes(p.id)
      ),
    []
  );

  const agencyHistory = useMemo(
    () =>
      transactions.filter((tx) => {
        if (tx.type === 'topup') return false;
        const d = `${tx.description || ''}`.toLowerCase();
        if (d.includes('fb page') || d.includes('fb account')) return false;
        if (
          d.includes('business manager') ||
          d.includes('(bm)') ||
          d.includes('250 limit') ||
          d.includes('2k verified') ||
          /\bbm\b/.test(d)
        ) {
          return false;
        }
        return true;
      }),
    [transactions]
  );

  const replacementQueue = useMemo(
    () =>
      ordersBySection.accounts.filter(
        (a) => a.status === 'replacement_requested' || a.status === 'replaced'
      ),
    [ordersBySection.accounts]
  );

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const source = isAdmin ? pendingAgencyAccounts : ordersBySection.accounts;
    return source.filter((a) => {
      if (!q) return true;
      return (
        a.accountName.toLowerCase().includes(q) ||
        a.clientName.toLowerCase().includes(q) ||
        a.ownerEmail.toLowerCase().includes(q) ||
        a.platform.toLowerCase().includes(q) ||
        a.externalAccountId.toLowerCase().includes(q)
      );
    });
  }, [isAdmin, pendingAgencyAccounts, ordersBySection.accounts, searchQuery]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activityLogs.filter((l) => {
      if (activityFilter !== 'all' && l.category !== activityFilter) return false;
      if (activityUserFilter && l.actorEmail !== activityUserFilter) return false;
      if (!q) return true;
      return (
        l.action.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q) ||
        l.actorName.toLowerCase().includes(q) ||
        l.target.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q)
      );
    });
  }, [activityLogs, activityFilter, activityUserFilter, searchQuery]);

  const pendingDeposits = useMemo(
    () => transactions.filter((t) => t.type === 'topup' && t.status === 'pending'),
    [transactions]
  );

  const pendingWithdrawals = useMemo(
    () => transactions.filter((t) => t.type === 'withdraw' && t.status === 'pending'),
    [transactions]
  );

  const walletTotals = useMemo(() => {
    let deposited = 0;
    let withdrawn = 0;
    let spent = 0;
    let pendingCount = 0;
    transactions.forEach((t) => {
      if (t.status === 'pending') pendingCount += 1;
      if (t.status === 'completed') {
        if (t.type === 'topup' && t.amountUsd > 0) deposited += t.amountUsd;
        if (t.type === 'withdraw') withdrawn += Math.abs(t.amountUsd);
        if (t.type === 'purchase') spent += Math.abs(t.amountUsd);
      }
    });
    return {
      deposited: Number(deposited.toFixed(2)),
      withdrawn: Number(withdrawn.toFixed(2)),
      spent: Number(spent.toFixed(2)),
      pendingCount,
    };
  }, [transactions]);

  const filteredLedger = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return transactions.filter((t) => {
      if (ledgerFilter === 'pending' && t.status !== 'pending') return false;
      if (
        (ledgerFilter === 'topup' || ledgerFilter === 'withdraw' || ledgerFilter === 'purchase') &&
        t.type !== ledgerFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        t.referenceId.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.method.toLowerCase().includes(q) ||
        (t.toAddress || '').toLowerCase().includes(q) ||
        (t.txHash || '').toLowerCase().includes(q) ||
        t.ownerEmail.toLowerCase().includes(q)
      );
    });
  }, [transactions, ledgerFilter, ledgerSearch]);

  const txStatusBadge = (status: WalletTransaction['status']) => {
    if (status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
          <Clock className="w-3 h-3" />
          Pending
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-400">
          <X className="w-3 h-3" />
          Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
        <CheckCircle2 className="w-3 h-3" />
        Completed
      </span>
    );
  };

  const getExplorerUrl = (tx: WalletTransaction): string | null => {
    if (!tx.txHash) return null;
    const netKey = tx.network || (tx.method.includes('BEP20') ? 'BEP20' : 'TRC20');
    return `${USDT_NETWORKS[netKey].explorerBase}${encodeURIComponent(tx.txHash)}`;
  };

  const chartData = useMemo(() => {
    const days: { key: string; label: string; accounts: number; activity: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push({
        key: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        accounts: 0,
        activity: 0,
      });
    }
    const dayMap = new Map(days.map((d) => [d.key, d]));
    adAccounts.forEach((a) => {
      const k = a.createdAt?.toISOString().slice(0, 10);
      if (k && dayMap.has(k)) dayMap.get(k)!.accounts += 1;
    });
    activityLogs.forEach((l) => {
      const k = l.createdAt?.toISOString().slice(0, 10);
      if (k && dayMap.has(k)) dayMap.get(k)!.activity += 1;
    });
    return days;
  }, [adAccounts, activityLogs]);

  const statusBreakdown = useMemo(() => {
    const counts = {
      active: 0,
      pending: 0,
      replacement_requested: 0,
      replaced: 0,
      suspended: 0,
    };
    adAccounts.forEach((a) => {
      counts[a.status] = (counts[a.status] || 0) + 1;
    });
    return [
      { name: 'Active', value: counts.active, color: '#16A34A' },
      { name: 'Pending', value: counts.pending, color: '#D97706' },
      { name: 'Repl. Req.', value: counts.replacement_requested, color: '#0052FF' },
      { name: 'Replaced', value: counts.replaced, color: '#6366F1' },
      { name: 'Suspended', value: counts.suspended, color: '#DC2626' },
    ].filter((item) => item.value > 0);
  }, [adAccounts]);

  const totalWeeklyActivity = useMemo(
    () => chartData.reduce((sum, d) => sum + d.activity, 0),
    [chartData]
  );
  const totalWeeklyAccounts = useMemo(
    () => chartData.reduce((sum, d) => sum + d.accounts, 0),
    [chartData]
  );

  const handleCopy = (val: string, key?: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedId(key || val);
    setTimeout(() => setCopiedId(''), 1500);
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
    onNotify('Workspace synced.');
  };

  const handleExportCsv = () => {
    const header = ['Timestamp', 'User', 'Email', 'Category', 'Action', 'Target', 'Details'];
    const rows = filteredLogs.map((l) => [
      l.createdAt ? l.createdAt.toISOString() : '',
      l.actorName,
      l.actorEmail,
      l.category,
      l.action,
      l.target,
      l.details.replace(/,/g, ';'),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `byox-activity-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Activity log exported to CSV.');
  };

  const handleRequestReplacement = async (account: AgencyAdAccount) => {
    setBusyId(account.id);
    try {
      await requestAccountReplacement(profile, account);
      await onRefresh();
      onNotify(`Replacement requested for ${account.accountName}.`);
    } finally {
      setBusyId('');
    }
  };

  const handleAdminAccountAction = async (
    account: AgencyAdAccount,
    action: 'activate' | 'replace' | 'suspend' | 'update',
    customNote?: string
  ) => {
    setBusyId(account.id);
    try {
      await adminUpdateAdAccount(profile, account, action, customNote);
      await onRefresh();
      onNotify(
        action === 'activate'
          ? `${account.accountName} approved & updated.`
          : action === 'update'
            ? `Update sent to ${account.clientName}.`
            : action === 'replace'
              ? `Replacement issued for ${account.accountName}.`
              : `${account.accountName} suspended.`
      );
    } finally {
      setBusyId('');
    }
  };

  const openFulfillModal = (account: AgencyAdAccount) => {
    const kind = classifyOrderType(account);
    setFulfillAccount(account);
    setFulfillNote(account.externalAccountId || getDefaultUpdateNote(kind));
    setFulfillCreds({
      deliveryFbId: account.deliveryFbId || '',
      deliveryFbPassword: account.deliveryFbPassword || '',
      deliveryEmail: account.deliveryEmail || '',
      deliveryEmailPassword: account.deliveryEmailPassword || '',
    });
  };

  const handleSaveFulfillment = async (approve: boolean) => {
    if (!fulfillAccount) return;
    setFulfillSaving(true);
    try {
      const kind = classifyOrderType(fulfillAccount);
      await adminUpdateAdAccount(
        profile,
        fulfillAccount,
        approve ? 'activate' : 'update',
        fulfillNote,
        kind === 'fb_accounts' ? fulfillCreds : undefined
      );
      await onRefresh();
      onNotify(
        approve
          ? `Issued & sent update for ${fulfillAccount.accountName}.`
          : `Delivery update saved for ${fulfillAccount.accountName}.`
      );
      setFulfillAccount(null);
      setFulfillNote('');
      setFulfillCreds({
        deliveryFbId: '',
        deliveryFbPassword: '',
        deliveryEmail: '',
        deliveryEmailPassword: '',
      });
    } finally {
      setFulfillSaving(false);
    }
  };

  const handleApproveDeposit = async (tx: WalletTransaction) => {
    setBusyId(tx.id);
    try {
      const targetUser = users.find((u) => u.uid === tx.ownerId);
      await adminApproveDeposit(profile, tx, targetUser);
      await onRefresh();
      onNotify(`Approved ${tx.referenceId} · Credited ${formatUsd(tx.amountUsd)} USDT.`);
    } finally {
      setBusyId('');
    }
  };

  const handleRejectDeposit = async (tx: WalletTransaction) => {
    setBusyId(tx.id);
    try {
      await adminRejectDeposit(profile, tx);
      await onRefresh();
      onNotify(`Rejected deposit ${tx.referenceId}.`);
    } finally {
      setBusyId('');
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawError('');
    const num = Number(withdrawAmount);
    if (!Number.isFinite(num) || num < 10) {
      setWithdrawError('Minimum withdrawal is $10 USDT.');
      return;
    }
    if (num > profile.walletUsd) {
      setWithdrawError(`Exceeds available balance (${formatUsd(profile.walletUsd)}).`);
      return;
    }
    if (withdrawAddress.trim().length < 18) {
      setWithdrawError(`Enter a valid ${walletNetwork} wallet address.`);
      return;
    }
    setWithdrawSubmitting(true);
    try {
      const res = await submitUsdtWithdraw({
        profile,
        amountUsd: num,
        network: walletNetwork,
        toAddress: withdrawAddress.trim(),
      });
      setWithdrawAmount('');
      setWithdrawAddress('');
      await onRefresh();
      onNotify(`Withdrawal ${res.referenceId} submitted for payout.`);
    } catch (err) {
      setWithdrawError(err instanceof Error ? err.message : 'Unable to submit withdrawal.');
    } finally {
      setWithdrawSubmitting(false);
    }
  };

  const handleApproveWithdraw = async (tx: WalletTransaction) => {
    setBusyId(tx.id);
    try {
      await adminApproveWithdraw(profile, tx);
      await onRefresh();
      onNotify(`Marked withdrawal ${tx.referenceId} as paid.`);
    } finally {
      setBusyId('');
    }
  };

  const handleRejectWithdraw = async (tx: WalletTransaction) => {
    setBusyId(tx.id);
    try {
      const targetUser = users.find((u) => u.uid === tx.ownerId);
      await adminRejectWithdraw(profile, tx, targetUser);
      await onRefresh();
      onNotify(`Rejected ${tx.referenceId} · Refunded ${formatUsd(Math.abs(tx.amountUsd))}.`);
    } finally {
      setBusyId('');
    }
  };

  const handleAdminUserUpdate = async (
    target: UserProfile,
    updates: {
      status?: UserProfile['status'];
      role?: UserProfile['role'];
      addWalletInr?: number;
    }
  ) => {
    setBusyId(target.uid);
    try {
      await adminUpdateUser(profile, target, updates);
      await onRefresh();
      const deltaUsd = updates.addWalletInr
        ? Number((updates.addWalletInr / INR_PER_USD).toFixed(2))
        : 0;
      if (selectedUserDrawer?.uid === target.uid) {
        const nextInr = Math.max(0, selectedUserDrawer.walletInr + (updates.addWalletInr || 0));
        setSelectedUserDrawer({
          ...selectedUserDrawer,
          status: updates.status || selectedUserDrawer.status,
          role: updates.role || selectedUserDrawer.role,
          walletInr: nextInr,
          walletUsd: Number((nextInr / INR_PER_USD).toFixed(2)),
        });
      }
      if (updates.addWalletInr) {
        onNotify(
          `${deltaUsd > 0 ? 'Credited' : 'Deducted'} ${formatUsd(Math.abs(deltaUsd))} USDT ${deltaUsd > 0 ? 'to' : 'from'} ${target.displayName}.`
        );
      } else if (updates.role) {
        onNotify(
          `${target.displayName} is now ${updates.role === 'admin' ? 'an Admin' : 'a standard User'}.`
        );
      } else if (updates.status) {
        onNotify(`Updated ${target.displayName}'s status to ${updates.status}.`);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update user.');
    } finally {
      setBusyId('');
    }
  };

  const handleAdminUserDelete = async (target: UserProfile) => {
    setBusyId(target.uid);
    try {
      await adminDeleteUser(profile, target);
      if (selectedUserDrawer?.uid === target.uid) {
        setSelectedUserDrawer(null);
      }
      setConfirmDrawerDelete(false);
      await onRefresh();
      onNotify(`Deleted ${target.displayName} (${target.email}) from BYOX.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete user.');
    } finally {
      setBusyId('');
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    await updateUserDisplayName(profile, editName.trim());
    onProfileNameChange(editName.trim());
    setShowProfileEdit(false);
    onNotify('Display name updated.');
  };

  const pendingAdminCount = isAdmin
    ? transactions.filter(
        (t) =>
          t.status === 'pending' &&
          (t.type === 'topup' || t.type === 'withdraw')
      ).length +
      adAccounts.filter(
        (a) => a.status === 'pending' || a.status === 'replacement_requested'
      ).length +
      supportTickets.filter((t) => t.status === 'open').length
    : 0;

  const navItems: {
    id: DashboardSection;
    label: string;
    icon: React.ElementType;
    count?: number;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    ...(isAdmin
      ? [
          {
            id: 'admin' as DashboardSection,
            label: 'Admin Desk',
            icon: ShieldCheck,
            count: pendingAdminCount > 0 ? pendingAdminCount : undefined,
          },
          {
            id: 'inbox' as DashboardSection,
            label: 'Inbox',
            icon: Inbox,
            count: unreadInboxCount > 0 ? unreadInboxCount : undefined,
          },
        ]
      : []),
    {
      id: 'accounts',
      label: 'Agency ad accounts',
      icon: ShoppingBag,
      count: pendingCountBySection.accounts > 0 ? pendingCountBySection.accounts : undefined,
    },
    {
      id: 'fb_accounts',
      label: 'FB accounts',
      icon: UserCheck,
      count: pendingCountBySection.fb_accounts > 0 ? pendingCountBySection.fb_accounts : undefined,
    },
    {
      id: 'fb_pages',
      label: 'FB pages',
      icon: Flag,
      count: pendingCountBySection.fb_pages > 0 ? pendingCountBySection.fb_pages : undefined,
    },
    {
      id: 'bms',
      label: 'Business Managers',
      icon: Building2,
      count: pendingCountBySection.bms > 0 ? pendingCountBySection.bms : undefined,
    },
    { id: 'wallet', label: 'Wallet & ledger', icon: Wallet },
    { id: 'users', label: 'User management', icon: Users, count: isAdmin ? users.length : undefined },
    { id: 'activity', label: 'Activity tracker', icon: Activity, count: activityLogs.length },
    ...(!isAdmin
      ? [
          {
            id: 'support' as DashboardSection,
            label: 'Support chat',
            icon: HelpCircle,
            count: unreadInboxCount > 0 ? unreadInboxCount : undefined,
          },
        ]
      : []),
  ];

  const activeAccountCount = adAccounts.filter((a) => a.status === 'active').length;
  const totalReplacementsPool = adAccounts.reduce((acc, a) => acc + a.replacementsRemaining, 0);

  return (
    <div className="byox-dashboard min-h-screen bg-[#F5F7FB] dark:bg-[#060911] text-[#070B14] dark:text-slate-100 flex">
      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 lg:z-20 h-[100dvh] lg:h-screen w-[min(82vw,280px)] lg:w-[264px] shrink-0 bg-white dark:bg-[#0B101B] border-r border-slate-200/80 dark:border-slate-800/80 flex flex-col pb-[env(safe-area-inset-bottom)] lg:pb-0 transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-[68px] px-5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80">
          <button onClick={onBackHome} className="cursor-pointer" aria-label="Back to BYOX Home">
            <ByoxLogo compact dark={darkMode} />
          </button>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-slate-500"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = activeSection === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSectionChange(item.id);
                  setSearchQuery('');
                  setAssetTab('orders');
                  setSidebarOpen(false);
                }}
                className={`relative w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#070B14] dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidebarActiveGlow"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className="absolute inset-0 bg-[#0052FF] rounded-xl shadow-[0_8px_20px_-8px_rgba(0,82,255,0.65)]"
                  />
                )}
                <span className="relative z-10 flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`relative z-10 font-mono text-[11px] tabular-nums ${
                      (item.id === 'inbox' || item.id === 'support') && item.count > 0 && !active
                        ? 'px-1.5 py-0.5 rounded-full bg-[#26A17B] text-white text-[10px] font-bold leading-none'
                        : active
                        ? 'text-blue-100'
                        : 'text-slate-400'
                    }`}
                  >
                    {item.count > 99 ? '99+' : item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom wallet card + profile + utility actions */}
        <div className="p-3 border-t border-slate-200/75 dark:border-white/[0.06] space-y-2">
          {/* Executive USDT Wallet Card */}
          <motion.div
            whileHover={{ y: -1 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative overflow-hidden rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#101624] p-3.5 shadow-[0_2px_12px_-6px_rgba(7,11,20,0.08)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full bg-[#1DA179]/[0.09] dark:bg-[#26A17B]/[0.16] blur-2xl"
            />

            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-5 h-5 rounded-md bg-[#1DA179]/15 dark:bg-[#26A17B]/20 text-[#178765] dark:text-[#34D399] flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5" aria-hidden="true">
                    <path
                      d="M5.75 6.5h12.5v2.35h-4.95v1.62c2.92.15 5.12.78 5.12 1.54 0 .77-2.2 1.4-5.12 1.55v4.94h-2.6v-4.94c-2.92-.15-5.12-.78-5.12-1.55 0-.76 2.2-1.39 5.12-1.54V8.85H5.75V6.5Zm6.25 6.23c2.42 0 4.38-.36 4.38-.8 0-.44-1.96-.8-4.38-.8-2.42 0-4.38.36-4.38.8 0 .44 1.96.8 4.38.8Z"
                      fill="currentColor"
                    />
                  </svg>
                </span>
                <span className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  USDT Wallet
                </span>
              </div>

              <button
                type="button"
                onClick={() => onSectionChange('wallet')}
                className="text-[11px] font-medium text-slate-400 hover:text-[#0052FF] dark:hover:text-blue-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                Ledger
              </button>
            </div>

            <button
              type="button"
              onClick={() => onSectionChange('wallet')}
              className="relative z-10 mt-2.5 flex items-baseline gap-1.5 text-left w-full cursor-pointer group"
              title="Open Wallet & Ledger"
            >
              <span className="text-[24px] font-bold tracking-[-0.03em] leading-none text-[#0A0F1C] dark:text-white tabular-nums group-hover:text-[#0052FF] dark:group-hover:text-blue-400 transition-colors">
                <AnimatedNumber value={profile.walletUsd} formatter={formatUsd} duration={550} />
              </span>
              <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                USDT
              </span>
            </button>

            <motion.button
              type="button"
              whileHover={{ y: -0.5 }}
              whileTap={{ scale: 0.975 }}
              transition={{ duration: 0.14 }}
              onClick={() => onOpenTopUp(250)}
              className="group relative z-10 mt-3 w-full h-9 rounded-xl bg-[#1DA179] hover:bg-[#178B68] text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-[0_6px_16px_-6px_rgba(29,161,121,0.55)]"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5] transition-transform duration-150 group-hover:rotate-90" />
              Add funds
            </motion.button>
          </motion.div>

          {/* Account Identity Tile */}
          <button
            type="button"
            onClick={() => {
              setEditName(profile.displayName);
              setShowProfileEdit(true);
            }}
            className="group w-full flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200/70 dark:border-white/[0.06] bg-slate-50/70 dark:bg-white/[0.025] hover:bg-slate-100/90 dark:hover:bg-white/[0.055] transition-colors text-left cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-white ring-1 ring-slate-200 dark:ring-white/15 overflow-hidden shrink-0">
              <img
                src={WELCOME_MEMOJI}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top scale-105"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[13px] font-semibold text-[#0A0F1C] dark:text-white truncate leading-tight">
                  {profile.displayName}
                </span>
                <span
                  className={`text-[10.5px] font-medium shrink-0 ${
                    profile.role === 'admin'
                      ? 'text-[#0052FF] dark:text-blue-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {profile.role === 'admin' ? 'Admin' : 'Member'}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 leading-tight">
                {profile.email}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-slate-500 dark:group-hover:text-slate-300 group-hover:translate-x-0.5 transition-all shrink-0" />
          </button>

          {/* Compact Utility Actions */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onBackHome}
              className="h-8 rounded-lg border border-slate-200/80 dark:border-white/[0.07] bg-white/80 dark:bg-white/[0.02] hover:bg-slate-100 dark:hover:bg-white/[0.07] text-[12px] font-medium text-slate-600 dark:text-slate-300 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Site
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="h-8 rounded-lg border border-slate-200/80 dark:border-white/[0.07] bg-white/80 dark:bg-white/[0.02] hover:bg-red-50 hover:border-red-200/80 hover:text-red-600 dark:hover:bg-red-500/12 dark:hover:border-red-500/25 dark:hover:text-red-400 text-[12px] font-medium text-slate-500 dark:text-slate-400 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Log out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-[60px] sm:h-[68px] bg-white/95 dark:bg-[#0B101B]/95 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80 px-3.5 sm:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs sm:text-sm text-slate-400 truncate">
              <span className="hidden sm:inline">Workspace</span>
              <span className="hidden sm:inline mx-2">/</span>
              <span className="font-bold sm:font-semibold text-[#070B14] dark:text-white text-sm">
                {SECTION_LABELS[activeSection]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              onClick={handleManualRefresh}
              title="Sync workspace"
              aria-label="Refresh workspace"
              className="w-8.5 h-8.5 sm:w-9 sm:h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#0052FF] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={onToggleDark}
              title={darkMode ? 'Light mode' : 'Dark mode'}
              aria-label="Toggle color theme"
              className="w-8.5 h-8.5 sm:w-9 sm:h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#0052FF] transition-colors cursor-pointer overflow-hidden"
            >
              <AnimatePresence mode="wait" initial={false}>
                {darkMode ? (
                  <motion.span
                    key="sun"
                    initial={{ opacity: 0, rotate: -60, scale: 0.7 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, rotate: 60, scale: 0.7 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="flex"
                  >
                    <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="moon"
                    initial={{ opacity: 0, rotate: 60, scale: 0.7 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, rotate: -60, scale: 0.7 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="flex"
                  >
                    <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
            <button
              onClick={() => onOpenBuy(null)}
              className="byox-btn-shine inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-[#FF5B22] hover:bg-[#E64D17] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Issue account</span>
              <span className="sm:hidden">Buy</span>
            </button>
          </div>
        </header>

        <main className="relative z-0 isolate flex-1 p-3.5 sm:p-8 pb-[max(6rem,env(safe-area-inset-bottom))] lg:pb-10 max-w-[1360px] w-full mx-auto">
          {/* Architectural canvas grid + drifting atmospheric ambient aura */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[480px] overflow-hidden -z-10"
          >
            <div className="byox-canvas-grid absolute inset-0 opacity-90" />
            <div className="animate-byox-ambient absolute left-[6%] -top-28 w-[460px] h-[300px] rounded-full bg-[#0052FF]/12 dark:bg-[#0052FF]/18 blur-[110px]" />
            <div className="animate-byox-ambient-alt absolute right-[4%] -top-16 w-[420px] h-[280px] rounded-full bg-[#26A17B]/10 dark:bg-[#26A17B]/14 blur-[105px]" />
            <div className="animate-byox-ambient absolute left-[42%] top-6 w-[280px] h-[200px] rounded-full bg-[#FF5B22]/7 dark:bg-[#FF5B22]/10 blur-[100px]" />
          </div>
          <div className="relative z-0">
          {loading ? (
            <div className="space-y-4">
              <div className="h-32 rounded-3xl byox-shimmer" />
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-24 rounded-2xl byox-shimmer" />
                ))}
              </div>
              <div className="h-72 rounded-2xl byox-shimmer" />
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSection}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              >
                {/* ================= AGENCY AD ACCOUNTS ================= */}
                {activeSection === 'accounts' && (
                  <div className="space-y-6">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <motion.div
                          initial={{ opacity: 0, scale: 0.85 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                          whileHover={{ scale: 1.07, rotate: -3 }}
                          className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white ring-1 ring-slate-200/80 dark:ring-white/15 shadow-[0_12px_28px_-12px_rgba(7,11,20,0.28)] overflow-hidden shrink-0"
                        >
                          <img
                            src={WELCOME_MEMOJI}
                            alt="Welcome"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top scale-105"
                          />
                        </motion.div>
                        <div>
                          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
                            Agency ad accounts
                          </h1>
                          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                            Welcome, {profile.displayName.split(' ')[0]} · Meta Black Hat Agency 1 + 3 repl.{' '}
                            <span className="font-bold text-[#FF5B22]">$20 USDT</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
                        <div className="flex items-center justify-between sm:block sm:text-right sm:pr-2 px-3.5 py-2 sm:p-0 rounded-xl bg-white dark:bg-slate-900 sm:bg-transparent border border-slate-200/80 dark:border-slate-800 sm:border-0">
                          <div className="text-[11px] text-slate-500">USDT balance</div>
                          <div className="font-mono font-bold text-base sm:text-lg leading-none tabular-nums">
                            {formatUsd(profile.walletUsd)}
                          </div>
                        </div>
                        <div className="grid grid-cols-3 sm:flex items-center gap-2 sm:gap-3">
                          <button
                            onClick={() => onOpenBuy(agencyOnlyPackages[0] || null)}
                            className="byox-btn-shine px-3 sm:px-5 py-2.5 rounded-xl bg-[#FF5B22] hover:bg-[#E64D17] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer shadow-sm"
                          >
                            Buy
                            <span className="hidden sm:inline"> account</span>
                          </button>
                          <button
                            onClick={() => onOpenTopUp(250)}
                            className="px-3 sm:px-5 py-2.5 rounded-xl bg-[#26A17B] hover:bg-[#1E8A68] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                          >
                            + USDT
                          </button>
                          <button
                            onClick={() => onSectionChange('support')}
                            className="px-3 sm:px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-semibold hover:border-[#0052FF] transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Help
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Bespoke Luxury 3D Obsidian Showcase Banner */}
                    <motion.div
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                      className="byox-hero-sheen relative rounded-3xl overflow-hidden bg-[#070B14] text-white shadow-[0_32px_80px_-28px_rgba(7,11,20,0.78)] border border-white/12"
                    >
                      <motion.img
                        src={AGENCY_VAULT_ART}
                        alt=""
                        referrerPolicy="no-referrer"
                        initial={{ scale: 1.02 }}
                        animate={{ scale: 1.08 }}
                        transition={{ duration: 16, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
                        className="absolute inset-0 w-full h-full object-cover opacity-85"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-[#070B14]/94 via-[#070B14]/70 to-[#070B14]/30" />
                      <div className="absolute -bottom-24 left-12 w-72 h-48 rounded-full bg-[#0052FF]/30 blur-[80px] pointer-events-none" />

                      <div className="relative z-10 p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                        <div className="flex items-center gap-5">
                          {/* Mini Animated Studio Graphic Card */}
                          <motion.div
                            whileHover={{ y: -3, rotate: -1 }}
                            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                            className="hidden sm:flex w-[142px] h-[88px] rounded-2xl bg-white/95 backdrop-blur p-3.5 flex-col justify-between shrink-0 shadow-[0_18px_40px_-14px_rgba(0,82,255,0.45)]"
                          >
                            <div className="flex items-center justify-between text-[10px] font-bold text-[#0052FF]">
                              <span>BYOX Line</span>
                              <span className="text-emerald-700 font-semibold">Verified</span>
                            </div>
                            <div className="flex items-end justify-between">
                              <div>
                                <div className="text-[8px] text-slate-400">1 + 3 repl.</div>
                                <div className="font-mono text-sm font-extrabold text-[#070B14] leading-none tabular-nums">
                                  $20 USDT
                                </div>
                              </div>
                              <div className="flex items-end gap-[4px] h-7">
                                {[
                                  { h: '40%', cls: 'bg-blue-200', delay: 0 },
                                  { h: '60%', cls: 'bg-blue-400', delay: 0.08 },
                                  { h: '80%', cls: 'bg-[#0052FF]', delay: 0.16 },
                                  { h: '100%', cls: 'bg-[#FF5B22]', delay: 0.24 },
                                ].map((bar, i) => (
                                  <motion.span
                                    key={i}
                                    initial={{ scaleY: 0.2 }}
                                    animate={{ scaleY: 1 }}
                                    transition={{
                                      duration: 0.55,
                                      delay: 0.15 + bar.delay,
                                      ease: [0.16, 1, 0.3, 1],
                                    }}
                                    style={{ height: bar.h, transformOrigin: 'bottom' }}
                                    className={`w-1.5 rounded-sm ${bar.cls}`}
                                  />
                                ))}
                              </div>
                            </div>
                          </motion.div>

                          <div>
                            <div className="text-[11px] font-semibold tracking-wide text-[#60A5FA] mb-1">
                              Meta Agency Line · TRC20 &amp; BEP20
                            </div>
                            <h2 className="font-display font-bold text-lg sm:text-2xl leading-snug tracking-tight">
                              Meta Black Hat Agency Account · $20 USDT
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-[540px] leading-relaxed">
                              Dedicated desk for Meta Black Hat Agency ad accounts only. Built for Trading, Stock market, Forex, Games &amp; Health with 1 active account + 3 replacements included.
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0">
                          <motion.div
                            whileHover={{ y: -2 }}
                            className="rounded-2xl bg-white/10 backdrop-blur-xl border border-white/15 px-3 py-3 sm:px-5 sm:py-3.5 text-center"
                          >
                            <div className="font-mono font-bold text-lg sm:text-2xl text-[#FF7A45] tabular-nums">
                              $20
                            </div>
                            <div className="text-[10px] sm:text-[11px] font-semibold mt-0.5">4 accounts</div>
                            <div className="text-[9px] sm:text-[10px] text-slate-300">1 + 3 repl.</div>
                          </motion.div>
                          <motion.div
                            whileHover={{ y: -2 }}
                            className="rounded-2xl bg-white/10 backdrop-blur-xl border border-white/15 px-3 py-3 sm:px-5 sm:py-3.5 text-center"
                          >
                            <div className="font-mono font-bold text-lg sm:text-2xl text-white tabular-nums">
                              {USDT_FEE_PERCENT}%
                            </div>
                            <div className="text-[10px] sm:text-[11px] font-semibold mt-0.5">USDT fee</div>
                            <div className="text-[9px] sm:text-[10px] text-slate-300">min ${USDT_MIN_DEPOSIT_USD}</div>
                          </motion.div>
                          <motion.div
                            whileHover={{ y: -2 }}
                            className="rounded-2xl bg-white/10 backdrop-blur-xl border border-white/15 px-3 py-3 sm:px-5 sm:py-3.5 text-center"
                          >
                            <div className="font-mono font-bold text-sm sm:text-xl text-emerald-300">
                              TRC/BEP
                            </div>
                            <div className="text-[10px] sm:text-[11px] font-semibold mt-0.5">USDT only</div>
                            <div className="text-[9px] sm:text-[10px] text-slate-300">TxID verified</div>
                          </motion.div>
                        </div>
                      </div>
                    </motion.div>

                    {/* Tabs & View Controls */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-5 sm:gap-6 overflow-x-auto no-scrollbar -mx-1 px-1">
                        {(
                          [
                            {
                              id: 'accounts',
                              label: 'Accounts',
                              count: isAdmin
                                ? pendingAgencyAccounts.length
                                : ordersBySection.accounts.length,
                            },
                            {
                              id: 'history',
                              label: 'History',
                              count: isAdmin
                                ? completedAgencyAccounts.length + agencyHistory.length
                                : agencyHistory.length,
                            },
                            { id: 'replacements', label: 'Replacements', count: replacementQueue.length },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            onClick={() => setAccountTab(tab.id)}
                            className={`relative pb-3 text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              accountTab === tab.id
                                ? 'text-[#070B14] dark:text-white'
                                : 'text-slate-500 hover:text-[#070B14] dark:hover:text-white'
                            }`}
                          >
                            <span>{tab.label}</span>
                            <span className="font-mono text-xs text-slate-400 tabular-nums">
                              {tab.count}
                            </span>
                            {accountTab === tab.id && (
                              <motion.span
                                layoutId="dashAccountTabBar"
                                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#0052FF]"
                              />
                            )}
                          </button>
                        ))}
                      </div>

                      {accountTab === 'accounts' &&
                        (isAdmin ? pendingAgencyAccounts.length : ordersBySection.accounts.length) >
                          0 && (
                        <div className="flex items-center gap-2 pb-2 sm:pb-2.5 w-full sm:w-auto">
                          <div className="relative flex-1 sm:flex-none">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              placeholder="Search account or client..."
                              className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:border-[#0052FF] w-full sm:w-48"
                            />
                          </div>
                          <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                            <button
                              onClick={() => setAccountViewMode('cards')}
                              aria-label="Cards view"
                              className={`p-1.5 rounded-md cursor-pointer ${
                                accountViewMode === 'cards'
                                  ? 'bg-white dark:bg-slate-700 shadow-xs text-[#0052FF] dark:text-blue-300'
                                  : 'text-slate-500'
                              }`}
                            >
                              <LayoutGrid className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setAccountViewMode('table')}
                              aria-label="Table view"
                              className={`p-1.5 rounded-md cursor-pointer ${
                                accountViewMode === 'table'
                                  ? 'bg-white dark:bg-slate-700 shadow-xs text-[#0052FF] dark:text-blue-300'
                                  : 'text-slate-500'
                              }`}
                            >
                              <List className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {accountTab === 'accounts' &&
                      (filteredAccounts.length === 0 ? (
                        <motion.div
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.35 }}
                          className="relative overflow-hidden bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 sm:p-10"
                        >
                          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
                            <div className="md:col-span-5 flex justify-center">
                              <div className="relative w-full max-w-[300px] aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-900 shadow-[0_24px_50px_-24px_rgba(7,11,20,0.35)]">
                                <motion.img
                                  src={EMPTY_DESK_ART}
                                  alt="Floating agency ad account cards"
                                  referrerPolicy="no-referrer"
                                  animate={{ y: [0, -6, 0] }}
                                  transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
                                  className="w-full h-full object-cover scale-105"
                                />
                              </div>
                            </div>
                            <div className="md:col-span-7 text-center md:text-left">
                              {isAdmin && completedAgencyAccounts.length > 0 && !searchQuery.trim() ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setAccountTab('history')}
                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-200/80 dark:ring-emerald-500/25 text-[11.5px] font-semibold mb-3 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 transition-colors cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    {completedAgencyAccounts.length} approved account
                                    {completedAgencyAccounts.length > 1 ? 's' : ''} in History
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                  <h3 className="font-display font-extrabold text-2xl sm:text-3xl text-[#070B14] dark:text-white tracking-tight text-balance">
                                    All caught up — no pending approvals
                                  </h3>
                                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 max-w-[460px] mx-auto md:mx-0 leading-relaxed">
                                    Every approved agency ad account has moved to the History tab along with its Account ID, BM IDs, balance, and payment receipts.
                                  </p>
                                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center md:justify-start gap-3 mt-6">
                                    <button
                                      type="button"
                                      onClick={() => setAccountTab('history')}
                                      className="byox-btn-shine inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0052FF] text-white text-sm font-semibold hover:bg-[#003ECC] transition-colors cursor-pointer shadow-[0_14px_28px_-12px_rgba(0,82,255,0.55)]"
                                    >
                                      <CheckCircle2 className="w-4 h-4" />
                                      View History ({completedAgencyAccounts.length})
                                    </button>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="text-xs font-semibold text-[#0052FF] dark:text-blue-400 mb-2">
                                    Ready to launch
                                  </div>
                                  <h3 className="font-display font-extrabold text-2xl sm:text-3xl text-[#070B14] dark:text-white tracking-tight text-balance">
                                    Issue your first agency ad account
                                  </h3>
                                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 max-w-[460px] mx-auto md:mx-0 leading-relaxed">
                                    Start with a $20 Meta Black Hat Agency line (1 active + 3 replacements = 4 accounts total). FB accounts, pages, and Business Managers are tracked in their own dedicated tabs.
                                  </p>
                                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center md:justify-start gap-3 mt-6">
                                    <button
                                      onClick={() => onOpenBuy(agencyOnlyPackages[0] || null)}
                                      className="byox-btn-shine inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0052FF] text-white text-sm font-semibold hover:bg-[#003ECC] transition-colors cursor-pointer shadow-[0_14px_28px_-12px_rgba(0,82,255,0.55)]"
                                    >
                                      <Plus className="w-4 h-4" />
                                      Buy your first account
                                    </button>
                                    <button
                                      onClick={() => onOpenTopUp(250)}
                                      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#070B14] dark:text-white text-sm font-semibold transition-colors cursor-pointer"
                                    >
                                      <Wallet className="w-4 h-4 text-[#26A17B]" />
                                      Deposit USDT
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      ) : accountViewMode === 'cards' ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {filteredAccounts.map((acc) => {
                            const st = STATUS_STYLE[acc.status];
                            return (
                              <motion.div
                                key={acc.id}
                                onMouseMove={handleSpotlightMove}
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                whileHover={{ y: -4 }}
                                transition={{ duration: 0.2 }}
                                className="byox-spotlight bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 hover:border-[#0052FF]/45 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-xs hover:shadow-[0_22px_48px_-24px_rgba(0,82,255,0.28)] transition-all"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-xl bg-[#F4F7FC] dark:bg-slate-800 flex items-center justify-center shrink-0">
                                      <PlatformIcon platform={acc.platform} className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="font-display font-bold text-base truncate">
                                        {acc.accountName}
                                      </div>
                                      <div className="text-xs text-slate-500 truncate">
                                        {acc.clientName} · {acc.niche}
                                      </div>
                                    </div>
                                  </div>
                                  <span
                                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold shrink-0 ${st.cls}`}
                                  >
                                    {st.label}
                                  </span>
                                </div>

                                <div className="grid grid-cols-2 gap-2.5 text-xs">
                                  <div className="rounded-xl bg-[#F4F7FC] dark:bg-slate-800/70 p-2.5">
                                    <div className="text-slate-400 text-[10px]">Account ID</div>
                                    <button
                                      onClick={() =>
                                        acc.externalAccountId && handleCopy(acc.externalAccountId)
                                      }
                                      className="font-mono font-semibold text-[#070B14] dark:text-white mt-0.5 inline-flex items-center gap-1 cursor-pointer truncate max-w-full"
                                    >
                                      <span className="truncate">
                                        {acc.externalAccountId || 'Pending'}
                                      </span>
                                      {acc.externalAccountId &&
                                        (copiedId === acc.externalAccountId ? (
                                          <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                                        ) : (
                                          <Copy className="w-3 h-3 text-slate-400 shrink-0" />
                                        ))}
                                    </button>
                                  </div>
                                  <div className="rounded-xl bg-[#F4F7FC] dark:bg-slate-800/70 p-2.5">
                                    <div className="flex items-center justify-between text-[10px]">
                                      <span className="text-slate-400">Replacements</span>
                                      <span className="font-mono font-bold text-[#0052FF] dark:text-blue-400 tabular-nums">
                                        {acc.replacementsRemaining} left
                                      </span>
                                    </div>
                                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden">
                                      <motion.div
                                        initial={{ scaleX: 0 }}
                                        animate={{ scaleX: Math.min(1, acc.replacementsRemaining / 3) }}
                                        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                                        style={{ transformOrigin: 'left' }}
                                        className="h-full rounded-full bg-gradient-to-r from-[#0052FF] to-[#26A17B]"
                                      />
                                    </div>
                                  </div>
                                </div>

                                {/* Remaining Ad Account Balance & Animated Add Fund */}
                                <div className="rounded-xl bg-[#070B14] dark:bg-slate-950 ring-1 ring-slate-800/90 p-3 flex items-center justify-between gap-3 text-white">
                                  <div className="min-w-0">
                                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                      Remaining Ad Balance
                                    </div>
                                    <div className="font-mono font-extrabold text-base text-emerald-400 tabular-nums mt-0.5 flex items-baseline gap-1">
                                      <AnimatedNumber
                                        value={Number(acc.adBalanceUsd ?? 0)}
                                        formatter={(n) => formatUsd(n)}
                                        duration={500}
                                      />
                                      <span className="text-[10px] font-semibold text-slate-400">
                                        USDT
                                      </span>
                                    </div>
                                  </div>
                                  {acc.status === 'active' && acc.ownerId === profile.uid ? (
                                    <motion.button
                                      type="button"
                                      whileHover={{ scale: 1.04 }}
                                      whileTap={{ scale: 0.96 }}
                                      onClick={() => setFundModalAccount(acc)}
                                      className="byox-btn-shine px-3 py-2 rounded-xl bg-gradient-to-r from-[#26A17B] to-[#0052FF] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-[0_10px_24px_-10px_rgba(38,161,123,0.7)] cursor-pointer shrink-0 whitespace-nowrap"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      Add Fund
                                    </motion.button>
                                  ) : acc.status === 'pending' ? (
                                    <span className="text-[10.5px] font-medium text-amber-300/90 text-right shrink-0">
                                      Fund after
                                      <br />
                                      approval
                                    </span>
                                  ) : (
                                    <span className="text-[10.5px] font-semibold text-slate-400 shrink-0">
                                      Min $100
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                                  <button
                                    onClick={() => setBmDetailAccount(acc)}
                                    className="font-mono text-[#0052FF] dark:text-blue-400 hover:underline cursor-pointer"
                                  >
                                    {acc.bmIds.length} BM ID{acc.bmIds.length > 1 ? 's' : ''}
                                  </button>
                                  <div className="flex items-center gap-2">
                                    {isAdmin && acc.status === 'pending' && (
                                      <button
                                        disabled={busyId === acc.id}
                                        onClick={() => handleAdminAccountAction(acc, 'activate')}
                                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                                      >
                                        Approve
                                      </button>
                                    )}
                                    {isAdmin && acc.status === 'replacement_requested' && (
                                      <button
                                        disabled={busyId === acc.id}
                                        onClick={() => handleAdminAccountAction(acc, 'replace')}
                                        className="px-2.5 py-1.5 rounded-lg bg-[#0052FF] text-white font-semibold cursor-pointer"
                                      >
                                        Issue Repl.
                                      </button>
                                    )}
                                    {acc.status === 'active' && acc.replacementsRemaining > 0 && (
                                      <button
                                        disabled={busyId === acc.id}
                                        onClick={() => handleRequestReplacement(acc)}
                                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:border-[#0052FF] hover:text-[#0052FF] cursor-pointer"
                                      >
                                        Replace
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </motion.div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 border-b border-slate-100 dark:border-slate-800">
                                <tr>
                                  <th className="py-3 px-4 font-semibold">Account / Client</th>
                                  <th className="py-3 px-4 font-semibold">Platform · Niche</th>
                                  <th className="py-3 px-4 font-semibold">BM IDs</th>
                                  <th className="py-3 px-4 font-semibold">Status</th>
                                  <th className="py-3 px-4 font-semibold text-right">Ad Balance</th>
                                  <th className="py-3 px-4 font-semibold text-right">Repl. Left</th>
                                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filteredAccounts.map((acc) => {
                                  const st = STATUS_STYLE[acc.status];
                                  return (
                                    <tr key={acc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                      <td className="py-3.5 px-4">
                                        <div className="font-semibold">{acc.accountName}</div>
                                        <div className="text-xs text-slate-500">
                                          {acc.clientName} {acc.externalAccountId ? `· ${acc.externalAccountId}` : ''}
                                        </div>
                                      </td>
                                      <td className="py-3.5 px-4">
                                        <div className="flex items-center gap-2">
                                          <PlatformIcon platform={acc.platform} className="w-4 h-4" />
                                          <span className="font-medium">{acc.platform}</span>
                                        </div>
                                        <div className="text-xs text-slate-500">{acc.niche}</div>
                                      </td>
                                      <td className="py-3.5 px-4">
                                        <button
                                          onClick={() => setBmDetailAccount(acc)}
                                          className="font-mono text-xs text-[#0052FF] dark:text-blue-400 hover:underline cursor-pointer"
                                        >
                                          {acc.bmIds[0]} {acc.bmIds.length > 1 ? `(+${acc.bmIds.length - 1})` : ''}
                                        </button>
                                      </td>
                                      <td className="py-3.5 px-4">
                                        <span className={`px-2.5 py-1 rounded-md text-xs font-semibold ${st.cls}`}>
                                          {st.label}
                                        </span>
                                      </td>
                                      <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums">
                                        <span
                                          className={
                                            Number(acc.adBalanceUsd ?? 0) > 0
                                              ? 'text-emerald-600 dark:text-emerald-400'
                                              : 'text-slate-400'
                                          }
                                        >
                                          {formatUsd(Number(acc.adBalanceUsd ?? 0))}
                                        </span>
                                      </td>
                                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">
                                        {acc.replacementsRemaining}
                                      </td>
                                      <td className="py-3.5 px-4 text-right">
                                        <div className="inline-flex items-center justify-end gap-1.5">
                                          {acc.status === 'active' && acc.ownerId === profile.uid && (
                                            <motion.button
                                              type="button"
                                              whileHover={{ scale: 1.04 }}
                                              whileTap={{ scale: 0.96 }}
                                              onClick={() => setFundModalAccount(acc)}
                                              className="px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-[#26A17B] to-[#0052FF] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                            >
                                              <Plus className="w-3 h-3" />
                                              Add Fund
                                            </motion.button>
                                          )}
                                          {acc.status === 'active' && acc.replacementsRemaining > 0 && (
                                            <button
                                              onClick={() => handleRequestReplacement(acc)}
                                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#0052FF] cursor-pointer"
                                            >
                                              Replace
                                            </button>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ))}

                    {accountTab === 'history' && (
                      <div className="space-y-5">
                        {isAdmin && (
                          <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
                            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                              <div>
                                <h3 className="font-display font-bold text-sm text-[#070B14] dark:text-white">
                                  Approved &amp; Completed Agency Accounts
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                  All agency ad accounts approved, replaced, or closed by Admin.
                                </p>
                              </div>
                              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 tabular-nums">
                                {completedAgencyAccounts.length}
                              </span>
                            </div>
                            {completedAgencyAccounts.length === 0 ? (
                              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                                No approved agency ad accounts in history yet.
                              </div>
                            ) : (
                              <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-400">
                                    <tr>
                                      <th className="py-3 px-4 font-semibold">Account</th>
                                      <th className="py-3 px-4 font-semibold">Client</th>
                                      <th className="py-3 px-4 font-semibold">Status</th>
                                      <th className="py-3 px-4 font-semibold">External ID</th>
                                      <th className="py-3 px-4 font-semibold">BM IDs</th>
                                      <th className="py-3 px-4 font-semibold text-right">Ad Balance</th>
                                      <th className="py-3 px-4 font-semibold text-right">Paid</th>
                                      <th className="py-3 px-4 font-semibold text-right">Updated</th>
                                      <th className="py-3 px-4 font-semibold text-right">Action</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {completedAgencyAccounts.map((acc) => {
                                      const st = STATUS_STYLE[acc.status];
                                      return (
                                        <tr
                                          key={acc.id}
                                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors"
                                        >
                                          <td className="py-3 px-4">
                                            <div className="flex items-center gap-2.5 min-w-[160px]">
                                              <div className="w-8 h-8 rounded-lg bg-[#F4F7FC] dark:bg-slate-800 flex items-center justify-center shrink-0">
                                                <PlatformIcon platform={acc.platform} className="w-4 h-4" />
                                              </div>
                                              <div className="min-w-0">
                                                <div className="font-semibold text-[#070B14] dark:text-white truncate">
                                                  {acc.accountName}
                                                </div>
                                                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                                  {acc.replacementsRemaining} repl. left
                                                </div>
                                              </div>
                                            </div>
                                          </td>
                                          <td className="py-3 px-4">
                                            <div className="font-medium text-[#070B14] dark:text-slate-200 whitespace-nowrap">
                                              {acc.clientName}
                                            </div>
                                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                              {acc.ownerEmail}
                                            </div>
                                          </td>
                                          <td className="py-3 px-4">
                                            <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap ${st.cls}`}>
                                              {st.label}
                                            </span>
                                          </td>
                                          <td className="py-3 px-4 font-mono text-xs">
                                            {acc.externalAccountId ? (
                                              <button
                                                onClick={() => handleCopy(acc.externalAccountId)}
                                                className="inline-flex items-center gap-1 text-[#070B14] dark:text-slate-200 hover:text-[#0052FF] dark:hover:text-blue-400 cursor-pointer"
                                              >
                                                <span>{acc.externalAccountId}</span>
                                                {copiedId === acc.externalAccountId ? (
                                                  <Check className="w-3 h-3 text-emerald-600" />
                                                ) : (
                                                  <Copy className="w-3 h-3 text-slate-400" />
                                                )}
                                              </button>
                                            ) : (
                                              <span className="text-slate-400">—</span>
                                            )}
                                          </td>
                                          <td className="py-3 px-4">
                                            <button
                                              onClick={() => setBmDetailAccount(acc)}
                                              className="font-mono text-xs text-[#0052FF] dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                                            >
                                              {acc.bmIds.length} BM{acc.bmIds.length === 1 ? '' : 's'}
                                            </button>
                                          </td>
                                          <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                                            {formatUsd(Number(acc.adBalanceUsd ?? 0))}
                                          </td>
                                          <td className="py-3 px-4 text-right font-mono font-semibold text-[#070B14] dark:text-slate-200 tabular-nums whitespace-nowrap">
                                            {formatUsd(acc.priceInr / INR_PER_USD)}
                                          </td>
                                          <td className="py-3 px-4 text-right text-xs text-slate-400 whitespace-nowrap">
                                            {formatRelativeTime(acc.updatedAt ?? acc.createdAt)}
                                          </td>
                                          <td className="py-3 px-4 text-right">
                                            <div className="inline-flex items-center gap-1.5">
                                              {acc.status === 'active' && acc.ownerId === profile.uid && (
                                                <button
                                                  onClick={() => setFundModalAccount(acc)}
                                                  className="px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-[#26A17B] to-[#0052FF] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                                >
                                                  <Plus className="w-3 h-3" />
                                                  Add Fund
                                                </button>
                                              )}
                                              {acc.status === 'active' && acc.replacementsRemaining > 0 && (
                                                <button
                                                  disabled={busyId === acc.id}
                                                  onClick={() => handleRequestReplacement(acc)}
                                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[#070B14] dark:text-slate-200 text-xs font-semibold hover:border-[#0052FF] cursor-pointer whitespace-nowrap"
                                                >
                                                  Replace
                                                </button>
                                              )}
                                            </div>
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
                          {isAdmin && (
                            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                              <h3 className="font-display font-bold text-sm text-[#070B14] dark:text-white">
                                Payment Receipts &amp; Ledger
                              </h3>
                              <span className="font-mono text-xs text-slate-400 tabular-nums">
                                {agencyHistory.length}
                              </span>
                            </div>
                          )}
                          {agencyHistory.length === 0 ? (
                            <div className="p-12 text-center text-sm text-slate-500">
                              No agency account transactions recorded yet.
                            </div>
                          ) : (
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-sm">
                                <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500">
                                  <tr>
                                    <th className="py-3 px-4 font-semibold">Reference</th>
                                    <th className="py-3 px-4 font-semibold">Description</th>
                                    <th className="py-3 px-4 font-semibold">Method</th>
                                    <th className="py-3 px-4 font-semibold">Status</th>
                                    <th className="py-3 px-4 font-semibold">TxID</th>
                                    <th className="py-3 px-4 font-semibold text-right">Amount</th>
                                    <th className="py-3 px-4 font-semibold text-right">Time</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                  {agencyHistory.map((tx) => {
                                    const explorer = getExplorerUrl(tx);
                                    return (
                                      <tr key={tx.id}>
                                        <td className="py-3 px-4 font-mono text-xs text-slate-500">
                                          {tx.referenceId}
                                        </td>
                                        <td className="py-3 px-4">{tx.description}</td>
                                        <td className="py-3 px-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
                                          {tx.method}
                                        </td>
                                        <td className="py-3 px-4">{txStatusBadge(tx.status)}</td>
                                        <td className="py-3 px-4">
                                          {explorer && tx.txHash ? (
                                            <a
                                              href={explorer}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="inline-flex items-center gap-1 font-mono text-[11px] text-[#0052FF] dark:text-blue-400 hover:underline"
                                            >
                                              {tx.txHash.slice(0, 10)}…
                                              <ExternalLink className="w-3 h-3" />
                                            </a>
                                          ) : (
                                            <span className="text-xs text-slate-400">—</span>
                                          )}
                                        </td>
                                        <td
                                          className={`py-3 px-4 text-right font-mono font-bold tabular-nums ${
                                            tx.amountUsd >= 0
                                              ? 'text-emerald-600 dark:text-emerald-400'
                                              : ''
                                          }`}
                                        >
                                          {tx.amountUsd >= 0 ? '+' : ''}
                                          {formatUsd(tx.amountUsd)}
                                        </td>
                                        <td className="py-3 px-4 text-right text-xs text-slate-400">
                                          {formatRelativeTime(tx.createdAt)}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {accountTab === 'replacements' && (
                      <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6">
                        {replacementQueue.length === 0 ? (
                          <div className="py-10 text-center text-sm text-slate-500">
                            No replacement requests right now.
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {replacementQueue.map((acc) => (
                              <div
                                key={acc.id}
                                className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800"
                              >
                                <div>
                                  <div className="font-semibold">
                                    {acc.accountName} · {acc.platform}
                                  </div>
                                  <div className="text-xs text-slate-500">
                                    {acc.ownerEmail} · {acc.replacementsRemaining} credits left
                                  </div>
                                </div>
                                {isAdmin && acc.status === 'replacement_requested' ? (
                                  <button
                                    onClick={() => handleAdminAccountAction(acc, 'replace')}
                                    className="px-4 py-2 rounded-lg bg-[#0052FF] text-white text-xs font-semibold cursor-pointer"
                                  >
                                    Issue Replacement Now
                                  </button>
                                ) : (
                                  <span className="text-xs font-semibold text-[#0052FF] dark:text-blue-400">
                                    {STATUS_STYLE[acc.status].label}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* ================= DEDICATED DESKS: FB ACCOUNTS / FB PAGES / BUSINESS MANAGERS ================= */}
                {(activeSection === 'fb_accounts' ||
                  activeSection === 'fb_pages' ||
                  activeSection === 'bms') &&
                  (() => {
                    const deskMeta = {
                      fb_accounts: {
                        title: 'FB accounts',
                        subtitle: 'Verified Facebook profile with full mail access',
                        kicker: 'FB Profile + Mail Desk · USDT Only',
                        bannerTitle: 'FB Account with Mail Access · $10 USDT',
                        bannerDesc:
                          'Fresh verified Facebook profiles delivered with original email login and 2FA recovery details. Isolated orders and tracking just for FB accounts.',
                        heroArt: FB_ACCOUNTS_ART,
                        glowCls: 'bg-[#0052FF]/28',
                        badgeTop: 'Profile + Mail',
                        badgeBottom: '$10 USDT',
                        stat1Val: '$10',
                        stat1Label: 'Per profile',
                        stat1Sub: 'With mail access',
                        stat2Val: 'Instant',
                        stat2Label: 'Dispatch',
                        stat2Sub: 'Up to 15 min',
                        packages: fbAccountPackages,
                        emptyTitle: 'Order your first FB Account with Mail',
                        emptyDesc:
                          'Clean verified Facebook profiles with original email login ready for BM setup and ad launching.',
                        ctaLabel: 'Buy FB account',
                        orders: ordersBySection.fb_accounts,
                      },
                      fb_pages: {
                        title: 'FB pages',
                        subtitle: 'Clean ready-to-launch Facebook Pages',
                        kicker: 'FB Page Desk · USDT Only',
                        bannerTitle: 'Ready-to-Launch FB Page · $10 USDT',
                        bannerDesc:
                          'Zero-strike Facebook Pages transferred directly to your Business Manager or profile for lead gen, conversion, and creative testing.',
                        heroArt: FB_PAGES_ART,
                        glowCls: 'bg-sky-400/22',
                        badgeTop: 'Clean Page',
                        badgeBottom: '$10 USDT',
                        stat1Val: '$10',
                        stat1Label: 'Per page',
                        stat1Sub: 'Clean status',
                        stat2Val: '< 15m',
                        stat2Label: 'Delivery',
                        stat2Sub: 'Direct transfer',
                        packages: fbPagePackages,
                        emptyTitle: 'Order your first FB Page',
                        emptyDesc:
                          'Ready-to-use Facebook Pages with clean policy history prepared for immediate campaigns.',
                        ctaLabel: 'Buy FB page',
                        orders: ordersBySection.fb_pages,
                      },
                      bms: {
                        title: 'Business Managers',
                        subtitle: 'Standard BM ($10) · 250 Limit BM ($20) · 2K Verified BM ($50)',
                        kicker: 'Verified Business Manager Desk · USDT Only',
                        bannerTitle: 'Standard, 250 Limit & 2K Verified BMs',
                        bannerDesc:
                          'Dedicated Business Manager issuance desk with three separate daily-limit tiers. Manage invites, admin links, and spend capacity cleanly.',
                        heroArt: BMS_VAULT_ART,
                        glowCls: 'bg-emerald-500/20',
                        badgeTop: '3 BM Tiers',
                        badgeBottom: '$10–$50',
                        stat1Val: '$10–$50',
                        stat1Label: '3 BM tiers',
                        stat1Sub: 'Std / 250 / 2K',
                        stat2Val: '$2,000',
                        stat2Label: 'Top daily cap',
                        stat2Sub: 'Verified BM',
                        packages: bmPackages,
                        emptyTitle: 'Order your first Business Manager',
                        emptyDesc:
                          'Choose from Standard BM ($10), 250 Limit BM ($20), or fully business-verified 2K Limit BM ($50).',
                        ctaLabel: 'Buy Business Manager',
                        orders: ordersBySection.bms,
                      },
                    }[activeSection];

                    const defaultPkg = deskMeta.packages[0] || null;
                    const q = searchQuery.trim().toLowerCase();
                    const matchesDeskSearch = (a: AgencyAdAccount) => {
                      if (!q) return true;
                      return (
                        a.accountName.toLowerCase().includes(q) ||
                        a.clientName.toLowerCase().includes(q) ||
                        a.ownerEmail.toLowerCase().includes(q) ||
                        a.planLabel.toLowerCase().includes(q) ||
                        a.externalAccountId.toLowerCase().includes(q) ||
                        a.bmIds.some((id) => id.toLowerCase().includes(q))
                      );
                    };

                    const completedDeskOrders = deskMeta.orders
                      .filter(
                        (a) =>
                          a.status === 'active' ||
                          a.status === 'replaced' ||
                          a.status === 'suspended'
                      )
                      .sort(
                        (a, b) =>
                          (b.updatedAt?.getTime() ?? b.createdAt?.getTime() ?? 0) -
                          (a.updatedAt?.getTime() ?? a.createdAt?.getTime() ?? 0)
                      );

                    const pendingDeskOrders = deskMeta.orders
                      .filter(
                        (a) =>
                          a.status === 'pending' || a.status === 'replacement_requested'
                      )
                      .sort(
                        (a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)
                      );

                    // Only pending/in-progress orders appear on the main tab; approved/completed orders move to History
                    const mainDeskOrders = pendingDeskOrders;
                    const filteredDeskOrders = mainDeskOrders.filter(matchesDeskSearch);
                    const filteredCompletedOrders = completedDeskOrders.filter(matchesDeskSearch);

                    const completedSpendUsd = completedDeskOrders.reduce(
                      (sum, a) => sum + a.priceInr / INR_PER_USD,
                      0
                    );

                    const deskHistory = transactions.filter((tx) => {
                      if (tx.type === 'topup') return false;
                      const d = `${tx.description || ''}`.toLowerCase();
                      if (activeSection === 'fb_pages') return d.includes('fb page');
                      if (activeSection === 'fb_accounts') return d.includes('fb account');
                      return (
                        d.includes('bm') ||
                        d.includes('business manager') ||
                        d.includes('250 limit') ||
                        d.includes('2k verified')
                      );
                    });

                    return (
                      <div className="space-y-6">
                        {/* Header */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="flex items-center gap-3.5">
                            <motion.div
                              initial={{ opacity: 0, scale: 0.85 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                              whileHover={{ scale: 1.07, rotate: -3 }}
                              className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white ring-1 ring-slate-200/80 dark:ring-white/15 shadow-[0_12px_28px_-12px_rgba(7,11,20,0.28)] overflow-hidden shrink-0"
                            >
                              <img
                                src={WELCOME_MEMOJI}
                                alt="Welcome"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover object-top scale-105"
                              />
                            </motion.div>
                            <div>
                              <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
                                {deskMeta.title}
                              </h1>
                              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                                {deskMeta.subtitle}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
                            <div className="flex items-center justify-between sm:block sm:text-right sm:pr-2 px-3.5 py-2 sm:p-0 rounded-xl bg-white dark:bg-slate-900 sm:bg-transparent border border-slate-200/80 dark:border-slate-800 sm:border-0">
                              <div className="text-[11px] text-slate-500">USDT balance</div>
                              <div className="font-mono font-bold text-base sm:text-lg leading-none tabular-nums">
                                {formatUsd(profile.walletUsd)}
                              </div>
                            </div>
                            <div className="grid grid-cols-3 sm:flex items-center gap-2 sm:gap-3">
                              <button
                                onClick={() => onOpenBuy(defaultPkg)}
                                className="byox-btn-shine px-3 sm:px-5 py-2.5 rounded-xl bg-[#FF5B22] hover:bg-[#E64D17] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer shadow-sm"
                              >
                                Order
                              </button>
                              <button
                                onClick={() => onOpenTopUp(250)}
                                className="px-3 sm:px-5 py-2.5 rounded-xl bg-[#26A17B] hover:bg-[#1E8A68] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                              >
                                + USDT
                              </button>
                              <button
                                onClick={() => onSectionChange('support')}
                                className="px-3 sm:px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-semibold hover:border-[#0052FF] transition-colors whitespace-nowrap cursor-pointer"
                              >
                                Help
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Dedicated Obsidian Hero Banner */}
                        <motion.div
                          initial={{ opacity: 0, y: 16 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                          className="byox-hero-sheen relative rounded-3xl overflow-hidden bg-[#070B14] text-white shadow-[0_32px_80px_-28px_rgba(7,11,20,0.78)] border border-white/12"
                        >
                          <motion.img
                            src={deskMeta.heroArt}
                            alt=""
                            referrerPolicy="no-referrer"
                            initial={{ scale: 1.02 }}
                            animate={{ scale: 1.08 }}
                            transition={{
                              duration: 18,
                              repeat: Infinity,
                              repeatType: 'reverse',
                              ease: 'easeInOut',
                            }}
                            className="absolute inset-0 w-full h-full object-cover opacity-90"
                          />
                          <div className="absolute inset-0 bg-gradient-to-r from-[#070B14]/94 via-[#070B14]/68 to-[#070B14]/20" />
                          <div
                            aria-hidden="true"
                            className={`absolute -bottom-24 left-12 w-72 h-48 rounded-full blur-[80px] pointer-events-none ${deskMeta.glowCls}`}
                          />

                          <div className="relative z-10 p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                            <div className="flex items-center gap-5">
                              <motion.div
                                whileHover={{ y: -3, rotate: -1 }}
                                transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                                className="hidden sm:flex w-[142px] h-[88px] rounded-2xl bg-white/95 backdrop-blur p-3.5 flex-col justify-between shrink-0 shadow-[0_18px_40px_-14px_rgba(0,82,255,0.42)]"
                              >
                                <div className="flex items-center justify-between text-[10px] font-bold text-[#0052FF]">
                                  <span>BYOX</span>
                                  <span className="text-emerald-700 font-semibold">Ready</span>
                                </div>
                                <div>
                                  <div className="text-[9px] text-slate-400">{deskMeta.badgeTop}</div>
                                  <div className="font-mono text-sm font-extrabold text-[#070B14] leading-none tabular-nums mt-0.5">
                                    {deskMeta.badgeBottom}
                                  </div>
                                </div>
                              </motion.div>

                              <div>
                                <div className="text-[11px] font-semibold tracking-wide text-[#60A5FA] mb-1">
                                  {deskMeta.kicker}
                                </div>
                                <h2 className="font-display font-bold text-lg sm:text-2xl leading-snug tracking-tight text-balance">
                                  {deskMeta.bannerTitle}
                                </h2>
                                <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-[540px] leading-relaxed">
                                  {deskMeta.bannerDesc}
                                </p>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0">
                              <motion.div
                                whileHover={{ y: -2 }}
                                className="rounded-2xl bg-white/10 backdrop-blur-xl border border-white/15 px-3 py-3 sm:px-5 sm:py-3.5 text-center"
                              >
                                <div className="font-mono font-bold text-lg sm:text-2xl text-[#FF7A45] tabular-nums">
                                  {deskMeta.stat1Val}
                                </div>
                                <div className="text-[10px] sm:text-[11px] font-semibold mt-0.5">
                                  {deskMeta.stat1Label}
                                </div>
                                <div className="text-[9px] sm:text-[10px] text-slate-300">
                                  {deskMeta.stat1Sub}
                                </div>
                              </motion.div>
                              <motion.div
                                whileHover={{ y: -2 }}
                                className="rounded-2xl bg-white/10 backdrop-blur-xl border border-white/15 px-3 py-3 sm:px-5 sm:py-3.5 text-center"
                              >
                                <div className="font-mono font-bold text-lg sm:text-2xl text-white tabular-nums">
                                  {deskMeta.stat2Val}
                                </div>
                                <div className="text-[10px] sm:text-[11px] font-semibold mt-0.5">
                                  {deskMeta.stat2Label}
                                </div>
                                <div className="text-[9px] sm:text-[10px] text-slate-300">
                                  {deskMeta.stat2Sub}
                                </div>
                              </motion.div>
                              <motion.div
                                whileHover={{ y: -2 }}
                                className="rounded-2xl bg-white/10 backdrop-blur-xl border border-white/15 px-3 py-3 sm:px-5 sm:py-3.5 text-center"
                              >
                                <div className="font-mono font-bold text-sm sm:text-xl text-emerald-300">
                                  TRC/BEP
                                </div>
                                <div className="text-[10px] sm:text-[11px] font-semibold mt-0.5">
                                  USDT only
                                </div>
                                <div className="text-[9px] sm:text-[10px] text-slate-300">
                                  TxID verified
                                </div>
                              </motion.div>
                            </div>
                          </div>
                        </motion.div>

                        {/* Tabs & Search */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-slate-200 dark:border-slate-800">
                          <div className="flex items-center gap-6">
                            {(
                              [
                                { id: 'orders', label: 'Orders', count: mainDeskOrders.length },
                                {
                                  id: 'history',
                                  label: 'History',
                                  count: completedDeskOrders.length,
                                },
                              ] as const
                            ).map((tab) => (
                              <button
                                key={tab.id}
                                onClick={() => setAssetTab(tab.id)}
                                className={`relative pb-3 text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                                  assetTab === tab.id
                                    ? 'text-[#070B14] dark:text-white'
                                    : 'text-slate-500 hover:text-[#070B14] dark:hover:text-white'
                                }`}
                              >
                                <span>{tab.label}</span>
                                <span
                                  className={`font-mono text-xs tabular-nums ${
                                    tab.id === 'history' && completedDeskOrders.length > 0
                                      ? 'px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 font-bold'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {tab.count}
                                </span>
                                {assetTab === tab.id && (
                                  <motion.span
                                    layoutId={`deskTab-${activeSection}`}
                                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#0052FF]"
                                  />
                                )}
                              </button>
                            ))}
                          </div>

                          {((assetTab === 'orders' && mainDeskOrders.length > 0) ||
                            (assetTab === 'history' && completedDeskOrders.length > 0)) && (
                            <div className="relative pb-2 sm:pb-2.5 w-full sm:w-auto">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-[calc(50%+4px)] sm:-translate-y-[calc(50%+5px)]" />
                              <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder={
                                  assetTab === 'history'
                                    ? `Search completed ${deskMeta.title.toLowerCase()}...`
                                    : `Search ${deskMeta.title.toLowerCase()}...`
                                }
                                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:border-[#0052FF] w-full sm:w-56"
                              />
                            </div>
                          )}
                        </div>

                        {assetTab === 'orders' ? (
                          filteredDeskOrders.length === 0 ? (
                            <motion.div
                              initial={{ opacity: 0, y: 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 sm:p-10"
                            >
                              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
                                <div className="md:col-span-5 flex justify-center">
                                  <div className="relative w-full max-w-[280px] aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-900 shadow-[0_24px_50px_-24px_rgba(7,11,20,0.35)]">
                                    <motion.img
                                      src={EMPTY_DESK_ART}
                                      alt={deskMeta.title}
                                      referrerPolicy="no-referrer"
                                      animate={{ y: [0, -6, 0] }}
                                      transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
                                      className="w-full h-full object-cover scale-105"
                                    />
                                  </div>
                                </div>
                                <div className="md:col-span-7 text-center md:text-left">
                                  {completedDeskOrders.length > 0 && !q ? (
                                    <button
                                      type="button"
                                      onClick={() => setAssetTab('history')}
                                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-200/80 dark:ring-emerald-500/25 text-[11.5px] font-semibold mb-3 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 transition-colors cursor-pointer"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      {completedDeskOrders.length} completed order
                                      {completedDeskOrders.length > 1 ? 's' : ''} in History
                                      <ChevronRight className="w-3.5 h-3.5" />
                                    </button>
                                  ) : (
                                    <div className="text-xs font-semibold text-[#0052FF] dark:text-blue-400 mb-2">
                                      Dedicated desk
                                    </div>
                                  )}
                                  <h3 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-balance">
                                    {completedDeskOrders.length > 0 && !q
                                      ? isAdmin
                                        ? 'All caught up — no pending orders'
                                        : `Issue a new ${deskMeta.title === 'Business Managers' ? 'Business Manager' : deskMeta.title.slice(0, -1)}`
                                      : q
                                        ? 'No matching orders found'
                                        : deskMeta.emptyTitle}
                                  </h3>
                                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 max-w-[440px] mx-auto md:mx-0 leading-relaxed">
                                    {completedDeskOrders.length > 0 && !q
                                      ? isAdmin
                                        ? 'All approved and completed orders have been moved to History with full delivery notes, credentials, and payment receipts.'
                                        : 'Your delivered orders have been moved to History with all details, updates, and credentials ready to view anytime.'
                                      : q
                                        ? 'Try clearing your search or checking the History tab for completed orders.'
                                        : deskMeta.emptyDesc}
                                  </p>
                                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center md:justify-start gap-3 mt-6">
                                    <button
                                      onClick={() => onOpenBuy(defaultPkg)}
                                      className="byox-btn-shine inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0052FF] text-white text-sm font-semibold hover:bg-[#003ECC] transition-colors cursor-pointer"
                                    >
                                      <Plus className="w-4 h-4" />
                                      {!isAdmin && completedDeskOrders.length > 0
                                        ? `New ${deskMeta.ctaLabel.replace(/^Buy\s+/i, '')}`
                                        : deskMeta.ctaLabel}
                                    </button>
                                    {!isAdmin && completedDeskOrders.length > 0 ? (
                                      <button
                                        onClick={() => setAssetTab('history')}
                                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-200/75 dark:ring-emerald-500/25 text-sm font-semibold transition-colors cursor-pointer"
                                      >
                                        <CheckCircle2 className="w-4 h-4" />
                                        View Completed History
                                      </button>
                                    ) : (
                                      <button
                                        onClick={() => onOpenTopUp(250)}
                                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-semibold transition-colors cursor-pointer"
                                      >
                                        <Wallet className="w-4 h-4 text-[#26A17B]" />
                                        Deposit USDT
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </motion.div>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                              {filteredDeskOrders.map((acc, cardIdx) => {
                                const st = STATUS_STYLE[acc.status];
                                const kind = classifyOrderType(acc);
                                const detailRows = getAssetDetailRows(acc);
                                const credRows = getDeliveryCredRows(acc);
                                const hasCreds = credRows.length > 0;
                                const hasUpdate = Boolean(acc.externalAccountId?.trim());
                                const isAssetCard =
                                  kind === 'fb_accounts' || kind === 'fb_pages' || kind === 'bms';

                                const badgeLabel =
                                  isAssetCard && !isAdmin && acc.status !== 'suspended'
                                    ? hasCreds
                                      ? 'Delivered'
                                      : hasUpdate && acc.status === 'active'
                                        ? 'Updated'
                                        : 'Ready'
                                    : st.label;
                                const badgeCls =
                                  isAssetCard && !isAdmin && acc.status !== 'suspended'
                                    ? hasCreds || (hasUpdate && acc.status === 'active')
                                      ? 'bg-[#EEF4FF] text-[#0052FF] dark:bg-[#0052FF]/20 dark:text-blue-300'
                                      : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                    : st.cls;

                                return (
                                  <motion.div
                                    key={acc.id}
                                    onMouseMove={handleSpotlightMove}
                                    initial={{ opacity: 0, y: 16, scale: 0.98 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    whileHover={{ y: -4 }}
                                    transition={{
                                      duration: 0.34,
                                      delay: Math.min(cardIdx * 0.05, 0.25),
                                      ease: [0.16, 1, 0.3, 1],
                                    }}
                                    className="byox-spotlight bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 hover:border-[#0052FF]/45 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-xs hover:shadow-[0_24px_52px_-24px_rgba(0,82,255,0.26)] transition-all"
                                  >
                                    {/* Top Header */}
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="min-w-0">
                                        <div className="font-display font-bold text-base text-[#070B14] dark:text-white truncate">
                                          {acc.accountName}
                                        </div>
                                        <div className="text-xs text-slate-500 truncate mt-0.5">
                                          {acc.planLabel} · {acc.clientName}
                                        </div>
                                      </div>
                                      <span
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold shrink-0 ${badgeCls}`}
                                      >
                                        {acc.status === 'pending' && isAdmin && (
                                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                        )}
                                        {!isAdmin && isAssetCard && acc.status !== 'suspended' && (
                                          <span className="relative flex h-1.5 w-1.5">
                                            <span
                                              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                                                hasUpdate && acc.status === 'active'
                                                  ? 'bg-[#0052FF]'
                                                  : 'bg-emerald-500'
                                              }`}
                                            />
                                            <span
                                              className={`relative inline-flex rounded-full h-1.5 w-1.5 ${
                                                hasUpdate && acc.status === 'active'
                                                  ? 'bg-[#0052FF]'
                                                  : 'bg-emerald-500'
                                              }`}
                                            />
                                          </span>
                                        )}
                                        {badgeLabel}
                                      </span>
                                    </div>

                                    {/* Center Content: Client Trust Panel OR Admin Submitted Details Console */}
                                    {isAssetCard && !isAdmin ? (
                                      <div className="space-y-2.5">
                                        <div className="rounded-xl bg-emerald-50/75 dark:bg-emerald-950/30 ring-1 ring-emerald-200/75 dark:ring-emerald-500/25 p-3.5 flex items-start gap-3">
                                          <motion.div
                                            initial={{ scale: 0.85 }}
                                            animate={{ scale: 1 }}
                                            transition={{ type: 'spring', stiffness: 380, damping: 22 }}
                                            className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 mt-0.5"
                                          >
                                            <CheckCircle2 className="w-4.5 h-4.5" />
                                          </motion.div>
                                          <div className="min-w-0">
                                            <div className="text-[13px] font-bold text-[#070B14] dark:text-white leading-snug">
                                              Thank you for trusting BYOX
                                            </div>
                                            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 mt-0.5">
                                              Your order is ready to be shown here.
                                            </div>
                                            <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed mt-1">
                                              {getAssetClientHint(kind)}
                                            </p>
                                          </div>
                                        </div>

                                          {hasUpdate && (
                                            <motion.div
                                              initial={{ opacity: 0, y: 6 }}
                                              animate={{ opacity: 1, y: 0 }}
                                              className="rounded-xl bg-[#EEF4FF] dark:bg-[#0052FF]/15 ring-1 ring-[#0052FF]/25 px-3 py-2.5 flex items-center justify-between gap-2"
                                            >
                                              <div className="min-w-0">
                                                <div className="text-[10px] font-bold uppercase tracking-wider text-[#0052FF] dark:text-blue-300">
                                                  Update from BYOX
                                                </div>
                                                <div className="text-xs font-semibold text-[#070B14] dark:text-white truncate mt-0.5">
                                                  {acc.externalAccountId}
                                                </div>
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() => handleCopy(acc.externalAccountId)}
                                                className="p-1.5 rounded-lg bg-white/80 dark:bg-slate-900/80 text-[#0052FF] dark:text-blue-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer shrink-0 transition-colors"
                                                title="Copy update"
                                              >
                                                {copiedId === acc.externalAccountId ? (
                                                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                                ) : (
                                                  <Copy className="w-3.5 h-3.5" />
                                                )}
                                              </button>
                                            </motion.div>
                                          )}

                                          {kind === 'fb_accounts' && hasCreds && (
                                            <motion.div
                                              initial={{ opacity: 0, y: 8 }}
                                              animate={{ opacity: 1, y: 0 }}
                                              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                                              className="rounded-xl bg-[#070B14] dark:bg-slate-950 ring-1 ring-slate-800 p-3 space-y-2 text-white"
                                            >
                                              <div className="flex items-center justify-between gap-2">
                                                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                                                  <KeyRound className="w-3.5 h-3.5" />
                                                  Account Credentials
                                                </span>
                                                <span className="text-[10px] text-slate-400 tabular-nums">
                                                  {credRows.length}/4 ready
                                                </span>
                                              </div>
                                              <div className="space-y-1.5">
                                                {credRows.map((row) => {
                                                  const isRevealed = Boolean(revealedCredKeys[row.key]);
                                                  const shownVal =
                                                    row.secret && !isRevealed ? '••••••••' : row.value;
                                                  return (
                                                    <div
                                                      key={row.key}
                                                      className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-1.5"
                                                    >
                                                      <div className="min-w-0">
                                                        <div className="text-[9.5px] font-semibold uppercase tracking-wide text-slate-400">
                                                          {row.label}
                                                        </div>
                                                        <div className="font-mono text-[11.5px] font-medium text-white truncate">
                                                          {shownVal}
                                                        </div>
                                                      </div>
                                                      <div className="flex items-center gap-1 shrink-0">
                                                        {row.secret && (
                                                          <button
                                                            type="button"
                                                            onClick={() => toggleRevealCred(row.key)}
                                                            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                                                            title={isRevealed ? 'Hide' : 'Show'}
                                                          >
                                                            {isRevealed ? (
                                                              <EyeOff className="w-3.5 h-3.5" />
                                                            ) : (
                                                              <Eye className="w-3.5 h-3.5" />
                                                            )}
                                                          </button>
                                                        )}
                                                        <button
                                                          type="button"
                                                          onClick={() => handleCopy(row.value)}
                                                          className="p-1 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                                                          title={`Copy ${row.label}`}
                                                        >
                                                          {copiedId === row.value ? (
                                                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                                                          ) : (
                                                            <Copy className="w-3.5 h-3.5" />
                                                          )}
                                                        </button>
                                                      </div>
                                                    </div>
                                                  );
                                                })}
                                              </div>
                                              <p className="text-[10.5px] text-amber-300/90 leading-snug pt-0.5">
                                                Change both passwords after login.
                                              </p>
                                            </motion.div>
                                          )}
                                        </div>
                                      ) : isAssetCard && isAdmin ? (
                                        <div className="space-y-2.5">
                                          <div className="rounded-xl bg-[#F4F7FC] dark:bg-slate-800/70 ring-1 ring-slate-200/75 dark:ring-slate-700/70 p-3 space-y-1.5">
                                            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                              <span>Submitted Client Details</span>
                                              <span className="text-[#FF5B22] font-extrabold text-[11px] tabular-nums">
                                                {formatUsd(acc.priceInr / INR_PER_USD).replace('.00', '')}
                                              </span>
                                            </div>
                                            {detailRows.slice(0, 3).map((row) => (
                                              <div
                                                key={`${row.label}-${row.value}`}
                                                className="flex items-center justify-between gap-2 text-xs"
                                              >
                                                <span className="text-slate-500 shrink-0 text-[11px]">
                                                  {row.label}
                                                </span>
                                                <button
                                                  type="button"
                                                  onClick={() => handleCopy(row.value)}
                                                  className="font-medium text-[#070B14] dark:text-white hover:text-[#0052FF] inline-flex items-center gap-1 min-w-0 cursor-pointer"
                                                  title={`Copy ${row.label}`}
                                                >
                                                  <span className="truncate max-w-[160px] text-[11.5px]">
                                                    {row.value}
                                                  </span>
                                                  {copiedId === row.value ? (
                                                    <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                                                  ) : (
                                                    <Copy className="w-3 h-3 text-slate-400 shrink-0" />
                                                  )}
                                                </button>
                                              </div>
                                            ))}
                                            <div className="pt-1 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2 text-[11px]">
                                              <span className="text-slate-400">Account</span>
                                              <span className="text-slate-600 dark:text-slate-300 truncate max-w-[180px]">
                                                {acc.ownerEmail}
                                              </span>
                                            </div>
                                          </div>

                                          {kind === 'fb_accounts' && hasCreds && (
                                            <div className="rounded-lg bg-[#EEF4FF] dark:bg-[#0052FF]/15 ring-1 ring-[#0052FF]/25 px-3 py-1.5 flex items-center justify-between gap-2 text-[11.5px]">
                                              <span className="inline-flex items-center gap-1.5 text-[#0052FF] dark:text-blue-300 font-semibold truncate">
                                                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                                                {credRows.length}/4 credentials sent
                                              </span>
                                              <Check className="w-3.5 h-3.5 text-[#0052FF] dark:text-blue-300 shrink-0" />
                                            </div>
                                          )}

                                          {hasUpdate && (
                                            <div className="rounded-lg bg-emerald-50/80 dark:bg-emerald-950/30 ring-1 ring-emerald-200/75 dark:ring-emerald-500/25 px-3 py-1.5 flex items-center justify-between gap-2 text-[11.5px]">
                                              <span className="text-emerald-800 dark:text-emerald-300 font-semibold truncate">
                                                Update: {acc.externalAccountId}
                                              </span>
                                              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                            </div>
                                          )}
                                        </div>
                                    ) : (
                                      <div className="rounded-xl bg-[#F4F7FC] dark:bg-slate-800/70 p-3 flex items-center justify-between gap-2 text-xs">
                                        <div className="min-w-0">
                                          <div className="text-slate-400 text-[10px]">Order ID</div>
                                          <button
                                            onClick={() =>
                                              acc.externalAccountId && handleCopy(acc.externalAccountId)
                                            }
                                            className="font-mono font-semibold text-[#070B14] dark:text-white mt-0.5 inline-flex items-center gap-1 cursor-pointer truncate max-w-full"
                                          >
                                            <span className="truncate">
                                              {acc.externalAccountId || 'Pending'}
                                            </span>
                                            {acc.externalAccountId &&
                                              (copiedId === acc.externalAccountId ? (
                                                <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                                              ) : (
                                                <Copy className="w-3 h-3 text-slate-400 shrink-0" />
                                              ))}
                                          </button>
                                        </div>
                                        <div className="text-right shrink-0">
                                          <div className="text-slate-400 text-[10px]">Price</div>
                                          <div className="font-mono font-bold text-[#FF5B22] tabular-nums">
                                            {formatUsd(acc.priceInr / INR_PER_USD).replace('.00', '')}
                                          </div>
                                        </div>
                                      </div>
                                    )}

                                    {/* Footer Row */}
                                    <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs">
                                      {isAssetCard ? (
                                        <div className="flex items-center gap-2.5 min-w-0">
                                          {!isAdmin && (
                                            <span className="font-bold text-sm text-[#FF5B22] tabular-nums">
                                              {formatUsd(acc.priceInr / INR_PER_USD).replace('.00', '')}
                                            </span>
                                          )}
                                          {isAdmin && (
                                            <button
                                              type="button"
                                              onClick={() => setBmDetailAccount(acc)}
                                              className="font-semibold text-[#0052FF] dark:text-blue-400 hover:underline cursor-pointer truncate"
                                            >
                                              All details
                                            </button>
                                          )}
                                        </div>
                                      ) : (
                                        <button
                                          onClick={() => setBmDetailAccount(acc)}
                                          className="font-mono text-[#0052FF] dark:text-blue-400 hover:underline cursor-pointer"
                                        >
                                          {acc.bmIds.length} BM ID{acc.bmIds.length > 1 ? 's' : ''}
                                        </button>
                                      )}

                                      <div className="flex items-center gap-2 shrink-0">
                                        {isAssetCard && !isAdmin && (
                                          <motion.button
                                            type="button"
                                            whileHover={{ scale: 1.03 }}
                                            whileTap={{ scale: 0.97 }}
                                            onClick={() => {
                                              onSectionChange('support');
                                              onNotify(
                                                `Share "${acc.accountName}" in Support to get your order update.`
                                              );
                                            }}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0052FF] hover:bg-[#003ECC] text-white font-semibold transition-colors cursor-pointer"
                                          >
                                            <MessageSquare className="w-3.5 h-3.5" />
                                            {kind === 'fb_accounts' ? 'Claim ID & Pass' : 'Get Update'}
                                          </motion.button>
                                        )}

                                        {isAssetCard && isAdmin && (
                                          <>
                                            <motion.button
                                              type="button"
                                              whileHover={{ scale: 1.03 }}
                                              whileTap={{ scale: 0.97 }}
                                              disabled={busyId === acc.id}
                                              onClick={() => openFulfillModal(acc)}
                                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                                                acc.status === 'pending'
                                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                                  : 'bg-[#0052FF] hover:bg-[#003ECC] text-white'
                                              }`}
                                            >
                                              <Send className="w-3.5 h-3.5" />
                                              {acc.status === 'pending' ? 'Issue & Update' : 'Update'}
                                            </motion.button>
                                            {acc.status === 'active' && (
                                              <button
                                                disabled={busyId === acc.id}
                                                onClick={() => handleAdminAccountAction(acc, 'suspend')}
                                                className="px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-300 font-semibold cursor-pointer"
                                              >
                                                Pause
                                              </button>
                                            )}
                                          </>
                                        )}

                                        {!isAssetCard && isAdmin && acc.status === 'pending' && (
                                          <button
                                            disabled={busyId === acc.id}
                                            onClick={() => handleAdminAccountAction(acc, 'activate')}
                                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors cursor-pointer"
                                          >
                                            Approve
                                          </button>
                                        )}
                                        {!isAssetCard && isAdmin && acc.status === 'active' && (
                                          <button
                                            disabled={busyId === acc.id}
                                            onClick={() => handleAdminAccountAction(acc, 'suspend')}
                                            className="px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-500/15 hover:bg-red-100 dark:hover:bg-red-500/25 text-red-600 dark:text-red-300 font-semibold transition-colors cursor-pointer"
                                          >
                                            Pause
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  </motion.div>
                                );
                              })}
                            </div>
                          )
                        ) : (
                          <div className="space-y-5">
                            {/* Summary KPI Strip */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="rounded-2xl bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 p-4 flex items-center gap-3.5"
                              >
                                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                                  <CheckCircle2 className="w-5 h-5" />
                                </div>
                                <div>
                                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                    Completed Orders
                                  </div>
                                  <div className="font-mono font-extrabold text-xl text-[#070B14] dark:text-white tabular-nums mt-0.5">
                                    {completedDeskOrders.length}
                                  </div>
                                </div>
                              </motion.div>

                              <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.05 }}
                                className="rounded-2xl bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 p-4 flex items-center gap-3.5"
                              >
                                <div className="w-10 h-10 rounded-xl bg-[#EEF4FF] dark:bg-[#0052FF]/15 text-[#0052FF] dark:text-blue-300 flex items-center justify-center shrink-0">
                                  <Wallet className="w-5 h-5" />
                                </div>
                                <div>
                                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                    Total Completed Value
                                  </div>
                                  <div className="font-mono font-extrabold text-xl text-[#070B14] dark:text-white tabular-nums mt-0.5">
                                    {formatUsd(completedSpendUsd)}
                                  </div>
                                </div>
                              </motion.div>

                              <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.1 }}
                                className="rounded-2xl bg-[#070B14] dark:bg-slate-950 border border-slate-800 p-4 flex items-center justify-between gap-3 text-white"
                              >
                                <div>
                                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                    Order Archive
                                  </div>
                                  <div className="text-sm font-bold text-emerald-400 flex items-center gap-1.5 mt-1">
                                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                    All Details Saved
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onOpenBuy(defaultPkg)}
                                  className="px-3 py-2 rounded-xl bg-[#0052FF] hover:bg-[#003ECC] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  New
                                </button>
                              </motion.div>
                            </div>

                            {/* Completed Orders Cards */}
                            {filteredCompletedOrders.length === 0 ? (
                              <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-2xl py-14 px-6 text-center space-y-3"
                              >
                                <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
                                  <Clock className="w-6 h-6" />
                                </div>
                                <div className="font-display font-bold text-lg text-[#070B14] dark:text-white">
                                  {q ? 'No matching completed orders' : 'No completed orders yet'}
                                </div>
                                <p className="text-sm text-slate-500 max-w-md mx-auto">
                                  Once our team issues or updates your {deskMeta.title}, your completed order with all details and credentials will appear here permanently.
                                </p>
                              </motion.div>
                            ) : (
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                {filteredCompletedOrders.map((acc, idx) => {
                                  const kind = classifyOrderType(acc);
                                  const detailRows = getAssetDetailRows(acc);
                                  const credRows = getDeliveryCredRows(acc);
                                  const hasCreds = credRows.length > 0;
                                  const hasUpdate = Boolean(acc.externalAccountId?.trim());
                                  const isDone = acc.status === 'active';
                                  const orderRef = `#${acc.id.slice(0, 8).toUpperCase()}`;

                                  const statusLabel = isDone
                                    ? 'Order Complete · Done'
                                    : acc.status === 'replaced'
                                      ? 'Replaced'
                                      : 'Paused';
                                  const statusCls = isDone
                                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30'
                                    : acc.status === 'replaced'
                                      ? 'bg-blue-50 text-[#0052FF] ring-1 ring-blue-200/80 dark:bg-[#0052FF]/15 dark:text-blue-300 dark:ring-[#0052FF]/30'
                                      : 'bg-red-50 text-red-600 ring-1 ring-red-200/80 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/30';

                                  return (
                                    <motion.div
                                      key={acc.id}
                                      initial={{ opacity: 0, y: 14 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      transition={{
                                        duration: 0.3,
                                        delay: Math.min(idx * 0.05, 0.25),
                                        ease: [0.16, 1, 0.3, 1],
                                      }}
                                      className="bg-white dark:bg-[#0B101B] border border-slate-200/85 dark:border-slate-800 hover:border-emerald-400/50 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-xs transition-all"
                                    >
                                      <div className="space-y-3.5">
                                        {/* Header */}
                                        <div className="flex items-start justify-between gap-3">
                                          <div className="flex items-start gap-3 min-w-0">
                                            <div
                                              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                                isDone
                                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                                                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300'
                                              }`}
                                            >
                                              <CheckCircle2 className="w-5 h-5" />
                                            </div>
                                            <div className="min-w-0">
                                              <div className="font-display font-bold text-base text-[#070B14] dark:text-white truncate">
                                                {acc.accountName}
                                              </div>
                                              <div className="text-xs text-slate-500 truncate mt-0.5">
                                                {acc.planLabel} · {acc.clientName}
                                              </div>
                                            </div>
                                          </div>
                                          <span
                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${statusCls}`}
                                          >
                                            {isDone && (
                                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                            )}
                                            {statusLabel}
                                          </span>
                                        </div>

                                        {/* Metadata Strip */}
                                        <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F4F7FC] dark:bg-slate-800/60 ring-1 ring-slate-200/70 dark:ring-slate-700/60 p-3 text-xs">
                                          <div className="min-w-0">
                                            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                              Order Ref
                                            </div>
                                            <button
                                              type="button"
                                              onClick={() => handleCopy(acc.id)}
                                              className="font-mono font-bold text-[#070B14] dark:text-white hover:text-[#0052FF] inline-flex items-center gap-1 mt-0.5 cursor-pointer truncate max-w-full"
                                              title="Copy full order ID"
                                            >
                                              <span className="truncate">{orderRef}</span>
                                              {copiedId === acc.id ? (
                                                <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                                              ) : (
                                                <Copy className="w-3 h-3 text-slate-400 shrink-0" />
                                              )}
                                            </button>
                                          </div>
                                          <div className="min-w-0">
                                            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                              Paid
                                            </div>
                                            <div className="font-mono font-extrabold text-[#FF5B22] tabular-nums mt-0.5">
                                              {formatUsd(acc.priceInr / INR_PER_USD).replace('.00', '')} USDT
                                            </div>
                                          </div>
                                          <div className="min-w-0 text-right">
                                            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                              Completed
                                            </div>
                                            <div className="font-semibold text-slate-700 dark:text-slate-200 mt-0.5 truncate">
                                              {formatRelativeTime(acc.updatedAt || acc.createdAt)}
                                            </div>
                                          </div>
                                        </div>

                                        {/* Delivery Update Callout */}
                                        {hasUpdate && (
                                          <div className="rounded-xl bg-[#EEF4FF] dark:bg-[#0052FF]/15 ring-1 ring-[#0052FF]/25 px-3.5 py-2.5 flex items-center justify-between gap-2">
                                            <div className="min-w-0">
                                              <div className="text-[10px] font-bold uppercase tracking-wider text-[#0052FF] dark:text-blue-300">
                                                Delivery Update from BYOX
                                              </div>
                                              <div className="text-xs font-bold text-[#070B14] dark:text-white mt-0.5 break-words">
                                                {acc.externalAccountId}
                                              </div>
                                            </div>
                                            <button
                                              type="button"
                                              onClick={() => handleCopy(acc.externalAccountId)}
                                              className="p-1.5 rounded-lg bg-white/85 dark:bg-slate-900/80 text-[#0052FF] dark:text-blue-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer shrink-0 transition-colors"
                                              title="Copy update"
                                            >
                                              {copiedId === acc.externalAccountId ? (
                                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                              ) : (
                                                <Copy className="w-3.5 h-3.5" />
                                              )}
                                            </button>
                                          </div>
                                        )}

                                        {/* 4-Field Credentials Vault (FB Accounts) */}
                                        {kind === 'fb_accounts' && hasCreds && (
                                          <div className="rounded-xl bg-[#070B14] dark:bg-slate-950 ring-1 ring-slate-800 p-3.5 space-y-2 text-white">
                                            <div className="flex items-center justify-between gap-2">
                                              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                                                <KeyRound className="w-3.5 h-3.5" />
                                                Delivered Account Credentials
                                              </span>
                                              <span className="text-[10px] text-slate-400 tabular-nums">
                                                {credRows.length}/4 saved
                                              </span>
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                              {credRows.map((row) => {
                                                const histKey = `hist-${row.key}`;
                                                const isRevealed = Boolean(revealedCredKeys[histKey]);
                                                const shownVal =
                                                  row.secret && !isRevealed ? '••••••••' : row.value;
                                                return (
                                                  <div
                                                    key={histKey}
                                                    className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-2"
                                                  >
                                                    <div className="min-w-0">
                                                      <div className="text-[9.5px] font-semibold uppercase tracking-wide text-slate-400">
                                                        {row.label}
                                                      </div>
                                                      <div className="font-mono text-[11.5px] font-medium text-white truncate">
                                                        {shownVal}
                                                      </div>
                                                    </div>
                                                    <div className="flex items-center gap-0.5 shrink-0">
                                                      {row.secret && (
                                                        <button
                                                          type="button"
                                                          onClick={() => toggleRevealCred(histKey)}
                                                          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                                                          title={isRevealed ? 'Hide' : 'Show'}
                                                        >
                                                          {isRevealed ? (
                                                            <EyeOff className="w-3.5 h-3.5" />
                                                          ) : (
                                                            <Eye className="w-3.5 h-3.5" />
                                                          )}
                                                        </button>
                                                      )}
                                                      <button
                                                        type="button"
                                                        onClick={() => handleCopy(row.value)}
                                                        className="p-1 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                                                        title={`Copy ${row.label}`}
                                                      >
                                                        {copiedId === row.value ? (
                                                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                                                        ) : (
                                                          <Copy className="w-3.5 h-3.5" />
                                                        )}
                                                      </button>
                                                    </div>
                                                  </div>
                                                );
                                              })}
                                            </div>
                                            <p className="text-[10.5px] text-amber-300/90">
                                              Change both passwords after login.
                                            </p>
                                          </div>
                                        )}

                                        {/* Submitted Order Details */}
                                        {detailRows.length > 0 && (
                                          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-3 space-y-1.5">
                                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                              Order Details Submitted
                                            </div>
                                            {detailRows.map((row) => (
                                              <div
                                                key={`${acc.id}-${row.label}-${row.value}`}
                                                className="flex items-center justify-between gap-2 text-xs"
                                              >
                                                <span className="text-slate-500 shrink-0 text-[11px]">
                                                  {row.label}
                                                </span>
                                                <button
                                                  type="button"
                                                  onClick={() => handleCopy(row.value)}
                                                  className="font-medium text-[#070B14] dark:text-white hover:text-[#0052FF] inline-flex items-center gap-1 min-w-0 cursor-pointer"
                                                  title={`Copy ${row.label}`}
                                                >
                                                  <span className="truncate max-w-[200px] text-[11.5px]">
                                                    {row.value}
                                                  </span>
                                                  {copiedId === row.value ? (
                                                    <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                                                  ) : (
                                                    <Copy className="w-3 h-3 text-slate-400 shrink-0" />
                                                  )}
                                                </button>
                                              </div>
                                            ))}
                                            {isAdmin && (
                                              <div className="pt-1 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                                                <span className="text-slate-400">Client Account</span>
                                                <span className="text-slate-600 dark:text-slate-300 truncate max-w-[200px]">
                                                  {acc.ownerEmail}
                                                </span>
                                              </div>
                                            )}
                                          </div>
                                        )}
                                      </div>

                                      {/* Footer */}
                                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                                        <button
                                          type="button"
                                          onClick={() => setBmDetailAccount(acc)}
                                          className="font-semibold text-[#0052FF] dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                                        >
                                          Full Details
                                          <ChevronRight className="w-3.5 h-3.5" />
                                        </button>
                                        <div className="flex items-center gap-2">
                                          {isAdmin ? (
                                            <button
                                              type="button"
                                              onClick={() => openFulfillModal(acc)}
                                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0052FF] hover:bg-[#003ECC] text-white font-semibold cursor-pointer transition-colors"
                                            >
                                              <Send className="w-3.5 h-3.5" />
                                              Update
                                            </button>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                onSectionChange('support');
                                                onNotify(
                                                  `Opened Support for completed order "${acc.accountName}".`
                                                );
                                              }}
                                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#070B14] dark:text-white font-semibold cursor-pointer transition-colors"
                                            >
                                              <MessageSquare className="w-3.5 h-3.5" />
                                              Support
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    </motion.div>
                                  );
                                })}
                              </div>
                            )}

                            {/* Payment Receipts Ledger */}
                            {deskHistory.length > 0 && (
                              <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
                                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Payment Receipts
                                  </span>
                                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                                    {deskHistory.length} entries
                                  </span>
                                </div>
                                <div className="overflow-x-auto">
                                  <table className="w-full text-sm">
                                    <thead>
                                      <tr className="text-left text-xs text-slate-500 border-b border-slate-100 dark:border-slate-800">
                                        <th className="py-3 px-4">Reference</th>
                                        <th className="py-3 px-4">Description</th>
                                        <th className="py-3 px-4 text-right">Amount</th>
                                        <th className="py-3 px-4 text-right">Time</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                                      {deskHistory.map((tx) => (
                                        <tr key={tx.id}>
                                          <td className="py-3 px-4 font-mono text-xs">{tx.referenceId}</td>
                                          <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                                            {tx.description}
                                          </td>
                                          <td className="py-3 px-4 text-right font-mono font-semibold text-xs tabular-nums">
                                            {formatUsd(tx.amountUsd)}
                                          </td>
                                          <td className="py-3 px-4 text-right text-xs text-slate-400">
                                            {formatRelativeTime(tx.createdAt)}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                {/* ================= OVERVIEW ================= */}
                {activeSection === 'overview' && (
                  <div className="space-y-6">
                    {/* Top Asymmetric Command Hero + USDT Treasury Card */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                      <motion.div
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                        className="byox-hero-sheen lg:col-span-7 relative rounded-3xl overflow-hidden bg-[#070B14] text-white p-6 sm:p-8 flex flex-col justify-between gap-6 border border-white/12 shadow-[0_32px_80px_-28px_rgba(7,11,20,0.78)]"
                      >
                        <motion.img
                          src={OVERVIEW_HERO_ART}
                          alt=""
                          referrerPolicy="no-referrer"
                          initial={{ scale: 1.02 }}
                          animate={{ scale: 1.08 }}
                          transition={{ duration: 18, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
                          className="absolute inset-0 w-full h-full object-cover opacity-90"
                        />
                        <div className="absolute inset-0 bg-gradient-to-br from-[#070B14]/94 via-[#070B14]/62 to-[#070B14]/25" />

                        <div className="relative z-10 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-5">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold tracking-wide text-[#60A5FA] mb-2">
                              BYOX Agency Workspace
                            </div>
                            <h1 className="font-display font-extrabold text-2xl sm:text-4xl tracking-tight leading-tight text-balance">
                              Welcome back, {profile.displayName.split(' ')[0]}
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-300 mt-2 max-w-[420px] leading-relaxed">
                              Issue verified Meta agency lines, track replacements, verify USDT settlements, and jump cleanly between your four dedicated desks.
                            </p>
                          </div>

                          <motion.div
                            initial={{ opacity: 0, scale: 0.82, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: [0, -7, 0] }}
                            transition={{
                              opacity: { duration: 0.45 },
                              scale: { type: 'spring', stiffness: 260, damping: 20 },
                              y: { duration: 4.5, repeat: Infinity, ease: 'easeInOut' },
                            }}
                            whileHover={{ scale: 1.07, rotate: 2 }}
                            className="w-24 h-24 sm:w-32 sm:h-32 rounded-[28px] bg-white p-1.5 shadow-[0_28px_68px_-14px_rgba(0,82,255,0.62)] ring-4 ring-white/15 overflow-hidden shrink-0 self-start sm:self-center"
                          >
                            <img
                              src={WELCOME_MEMOJI}
                              alt={`Welcome back, ${profile.displayName.split(' ')[0]}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover object-top rounded-[22px]"
                            />
                          </motion.div>
                        </div>

                        <div className="relative z-10 flex flex-wrap items-center gap-3">
                          <button
                            onClick={() => onOpenBuy(agencyOnlyPackages[0] || null)}
                            className="byox-btn-shine inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0052FF] hover:bg-[#1B6BFF] text-white text-sm font-semibold transition-colors cursor-pointer shadow-[0_14px_32px_-10px_rgba(0,82,255,0.68)]"
                          >
                            <Plus className="w-4 h-4" />
                            Issue account
                          </button>
                          <button
                            onClick={() => onSectionChange('support')}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-white text-sm font-semibold transition-colors cursor-pointer"
                          >
                            <HelpCircle className="w-4 h-4" />
                            Support
                          </button>
                        </div>
                      </motion.div>

                      {/* Luxury USDT Treasury Card */}
                      <motion.div
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.42, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                        className="byox-hero-sheen lg:col-span-5 relative rounded-3xl overflow-hidden bg-[#070B14] text-white p-6 sm:p-8 flex flex-col justify-between gap-6 border border-white/12 shadow-[0_32px_80px_-28px_rgba(38,161,123,0.48)]"
                      >
                        <motion.img
                          src={WALLET_ART}
                          alt=""
                          referrerPolicy="no-referrer"
                          initial={{ scale: 1.01 }}
                          animate={{ scale: 1.06 }}
                          transition={{ duration: 15, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
                          className="absolute inset-0 w-full h-full object-cover opacity-90"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#070B14]/92 via-[#070B14]/55 to-[#070B14]/45" />

                        <div className="relative z-10 flex items-center justify-between">
                          <div>
                            <div className="text-xs font-semibold text-emerald-300">
                              USDT Treasury Wallet
                            </div>
                            <div className="text-[11px] text-slate-300 mt-0.5">
                              TRC20 &amp; BEP20 Settlement
                            </div>
                          </div>
                          <div className="w-10 h-10 rounded-xl bg-white/12 backdrop-blur border border-white/15 flex items-center justify-center">
                            <Wallet className="w-5 h-5 text-emerald-300" />
                          </div>
                        </div>

                        <div className="relative z-10">
                          <div className="font-mono font-extrabold text-3xl sm:text-4xl tracking-tight tabular-nums">
                            <AnimatedNumber value={profile.walletUsd} formatter={formatUsd} />
                          </div>
                          <div className="flex items-center gap-3 mt-4">
                            <button
                              onClick={() => onOpenTopUp(250)}
                              className="byox-btn-shine flex-1 py-2.5 px-4 rounded-xl bg-[#26A17B] hover:bg-[#1E8A68] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                            >
                              + Deposit USDT
                            </button>
                            <button
                              onClick={() => onSectionChange('wallet')}
                              className="py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Ledger →
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    </div>

                    {isAdmin && pendingDeposits.length > 0 && (
                      <motion.button
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        onClick={() => onSectionChange('wallet')}
                        className="w-full p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-4 text-left hover:border-amber-400 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <Clock className="w-5 h-5 text-amber-600 shrink-0" />
                          <div>
                            <div className="text-sm font-bold text-amber-900 dark:text-amber-200">
                              {pendingDeposits.length} pending USDT deposit
                              {pendingDeposits.length > 1 ? 's' : ''} awaiting verification
                            </div>
                            <div className="text-xs text-amber-700 dark:text-amber-400">
                              Inspect TxID on TronScan / BscScan and approve to credit wallets.
                            </div>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-amber-800 dark:text-amber-300 whitespace-nowrap">
                          Review →
                        </span>
                      </motion.button>
                    )}

                    {/* 4 Animated KPI Cards with Data-Driven Mini Bars */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {[
                        {
                          label: 'Issued Accounts',
                          num: adAccounts.length,
                          sub: `${activeAccountCount} active lines`,
                          accent: '#0052FF',
                          icon: ShoppingBag,
                          sparkKey: 'accounts' as const,
                        },
                        {
                          label: 'Replacement Pool',
                          num: totalReplacementsPool,
                          sub: 'Available credits',
                          accent: '#FF5B22',
                          icon: RefreshCw,
                          sparkKey: 'accounts' as const,
                        },
                        {
                          label: '7-Day Activity',
                          num: totalWeeklyActivity,
                          sub: 'Recorded workspace events',
                          accent: '#26A17B',
                          icon: Activity,
                          sparkKey: 'activity' as const,
                        },
                        {
                          label: isAdmin ? 'Registered Users' : 'Total Transactions',
                          num: isAdmin ? users.length : transactions.length,
                          sub: isAdmin ? 'Platform accounts' : 'Ledger entries',
                          accent: '#6366F1',
                          icon: isAdmin ? Users : Wallet,
                          sparkKey: 'activity' as const,
                        },
                      ].map((kpi, idx) => {
                        const Icon = kpi.icon;
                        return (
                          <motion.div
                            key={kpi.label}
                            onMouseMove={handleSpotlightMove}
                            initial={{ opacity: 0, y: 14 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.35, delay: idx * 0.05 }}
                            whileHover={{ y: -4 }}
                            style={{ ['--spot-color' as string]: `${kpi.accent}18` }}
                            className="byox-spotlight bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-5 flex flex-col justify-between gap-3 hover:shadow-[0_22px_46px_-24px_rgba(7,11,20,0.28)] transition-all"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
                                <div className="font-mono font-extrabold text-3xl mt-1.5 tabular-nums text-[#070B14] dark:text-white">
                                  <AnimatedNumber value={kpi.num} />
                                </div>
                              </div>
                              <div
                                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                                style={{ backgroundColor: `${kpi.accent}14`, color: kpi.accent }}
                              >
                                <Icon className="w-5 h-5" />
                              </div>
                            </div>

                            <div className="flex items-end justify-between gap-3 pt-1">
                              <span className="text-xs text-slate-400">{kpi.sub}</span>
                              <div className="w-20 h-7 shrink-0">
                                <ResponsiveContainer width="100%" height="100%">
                                  <BarChart data={chartData}>
                                    <Bar
                                      dataKey={kpi.sparkKey}
                                      fill={kpi.accent}
                                      radius={[3, 3, 3, 3]}
                                      isAnimationActive
                                    />
                                  </BarChart>
                                </ResponsiveContainer>
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>

                    {/* Dual Real-Data Charts Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      <div className="lg:col-span-8 bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                          <div>
                            <h2 className="font-display font-bold text-lg text-[#070B14] dark:text-white">
                              7-day issuance &amp; activity
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Synced with your live Firestore records
                            </p>
                          </div>
                          <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
                            <span className="text-slate-600 dark:text-slate-300">
                              <span className="inline-block w-2 h-2 rounded-sm bg-[#0052FF] mr-1.5" />
                              {totalWeeklyActivity} events
                            </span>
                            <span className="text-slate-600 dark:text-slate-300">
                              <span className="inline-block w-2 h-2 rounded-sm bg-[#FF5B22] mr-1.5" />
                              {totalWeeklyAccounts} issued
                            </span>
                          </div>
                        </div>

                        <div className="h-[270px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                              <defs>
                                <linearGradient id="byoxBlueArea" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="#0052FF" stopOpacity={0.34} />
                                  <stop offset="95%" stopColor="#0052FF" stopOpacity={0.01} />
                                </linearGradient>
                                <linearGradient id="byoxOrangeArea" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="#FF5B22" stopOpacity={0.26} />
                                  <stop offset="95%" stopColor="#FF5B22" stopOpacity={0.01} />
                                </linearGradient>
                              </defs>
                              <CartesianGrid
                                strokeDasharray="3 3"
                                stroke={darkMode ? 'rgba(148,163,184,0.12)' : 'rgba(148,163,184,0.18)'}
                                vertical={false}
                              />
                              <XAxis
                                dataKey="label"
                                tick={{ fontSize: 12, fill: darkMode ? '#94a3b8' : '#64748b' }}
                                axisLine={false}
                                tickLine={false}
                              />
                              <YAxis
                                allowDecimals={false}
                                tick={{ fontSize: 12, fill: darkMode ? '#94a3b8' : '#64748b' }}
                                axisLine={false}
                                tickLine={false}
                              />
                              <Tooltip
                                contentStyle={{
                                  borderRadius: 14,
                                  border: darkMode
                                    ? '1px solid rgba(148,163,184,0.22)'
                                    : '1px solid rgba(255,255,255,0.12)',
                                  backgroundColor: darkMode ? '#0F172A' : '#070B14',
                                  color: '#FFFFFF',
                                  fontSize: 12,
                                  boxShadow: '0 20px 40px -15px rgba(7,11,20,0.6)',
                                }}
                                itemStyle={{ color: '#E2E8F0' }}
                                labelStyle={{ color: '#94A3B8', fontWeight: 600 }}
                              />
                              <Area
                                type="monotone"
                                dataKey="activity"
                                name="Activity Events"
                                stroke="#0052FF"
                                strokeWidth={2.5}
                                fillOpacity={1}
                                fill="url(#byoxBlueArea)"
                                activeDot={{ r: 5, fill: '#0052FF', stroke: '#fff', strokeWidth: 2 }}
                              />
                              <Area
                                type="monotone"
                                dataKey="accounts"
                                name="Accounts Issued"
                                stroke="#FF5B22"
                                strokeWidth={2.5}
                                fillOpacity={1}
                                fill="url(#byoxOrangeArea)"
                                activeDot={{ r: 5, fill: '#FF5B22', stroke: '#fff', strokeWidth: 2 }}
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      {/* Real Account Status Breakdown Donut */}
                      <div className="lg:col-span-4 bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 flex flex-col justify-between">
                        <div>
                          <h2 className="font-display font-bold text-lg text-[#070B14] dark:text-white">
                            Account status mix
                          </h2>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Live distribution across issued lines
                          </p>
                        </div>

                        {statusBreakdown.length === 0 ? (
                          <div className="flex-1 flex flex-col items-center justify-center py-6 text-center">
                            <div className="w-28 h-28 rounded-full border-[10px] border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center">
                              <span className="font-mono font-bold text-xl text-slate-400">0</span>
                              <span className="text-[10px] text-slate-400">accounts</span>
                            </div>
                            <p className="text-xs text-slate-500 mt-4 max-w-[200px]">
                              Order your first agency account to visualize live status ratios.
                            </p>
                          </div>
                        ) : (
                          <>
                            <div className="relative h-[180px] w-full my-2">
                              <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                  <Pie
                                    data={statusBreakdown}
                                    dataKey="value"
                                    nameKey="name"
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={56}
                                    outerRadius={78}
                                    paddingAngle={3}
                                    stroke="none"
                                  >
                                    {statusBreakdown.map((entry) => (
                                      <Cell key={entry.name} fill={entry.color} />
                                    ))}
                                  </Pie>
                                  <Tooltip
                                    contentStyle={{
                                      borderRadius: 12,
                                      border: darkMode ? '1px solid rgba(148,163,184,0.22)' : 'none',
                                      backgroundColor: darkMode ? '#0F172A' : '#070B14',
                                      color: '#fff',
                                      fontSize: 12,
                                    }}
                                    itemStyle={{ color: '#E2E8F0' }}
                                  />
                                </PieChart>
                              </ResponsiveContainer>
                              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                                <span className="font-mono font-extrabold text-2xl tabular-nums text-[#070B14] dark:text-white">
                                  {adAccounts.length}
                                </span>
                                <span className="text-[10px] text-slate-400">total</span>
                              </div>
                            </div>

                            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                              {statusBreakdown.map((s) => (
                                <div key={s.name} className="flex items-center justify-between text-xs">
                                  <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                                    <span
                                      className="w-2 h-2 rounded-[2px] shrink-0"
                                      style={{ backgroundColor: s.color }}
                                    />
                                    {s.name}
                                  </span>
                                  <span className="font-mono font-semibold tabular-nums text-[#070B14] dark:text-white">
                                    {s.value}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Bottom Row: Activity Feed + Featured Quick Launch */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      <div className="lg:col-span-7 bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6">
                        <div className="flex items-center justify-between mb-4">
                          <h2 className="font-display font-bold text-lg">Recent activity</h2>
                          <button
                            onClick={() => onSectionChange('activity')}
                            className="text-xs font-semibold text-[#0052FF] dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            View all →
                          </button>
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[270px] overflow-y-auto">
                          {activityLogs.slice(0, 6).map((log, i) => (
                            <motion.div
                              key={log.id}
                              initial={{ opacity: 0, x: -6 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: i * 0.04 }}
                              className="py-3 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#070B14] dark:text-white truncate">
                                  {log.action}
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                                  {log.actorName} · {log.target}
                                </div>
                              </div>
                              <span className="text-[10px] text-slate-400 font-mono whitespace-nowrap shrink-0">
                                {formatRelativeTime(log.createdAt)}
                              </span>
                            </motion.div>
                          ))}
                          {activityLogs.length === 0 && (
                            <p className="text-xs text-slate-400 py-8 text-center">
                              No activity recorded yet.
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="lg:col-span-5 bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 flex flex-col justify-between gap-4">
                        <div className="flex items-center justify-between">
                          <h2 className="font-display font-bold text-lg">Popular packages</h2>
                          <button
                            onClick={() => onSectionChange('accounts')}
                            className="text-xs font-semibold text-[#0052FF] dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            All 6 →
                          </button>
                        </div>
                        <div className="space-y-2.5">
                          {[
                            CATALOG_PACKAGES.find((p) => p.id === 'meta-blackhat-agency'),
                            CATALOG_PACKAGES.find((p) => p.id === 'fb-account-mail'),
                            CATALOG_PACKAGES.find((p) => p.id === 'meta-bm-2k-verified'),
                          ]
                            .filter((p): p is CatalogPackage => Boolean(p))
                            .map((pkg) => (
                              <motion.button
                                key={pkg.id}
                                onMouseMove={handleSpotlightMove}
                                whileHover={{ y: -2 }}
                                whileTap={{ scale: 0.99 }}
                                onClick={() => onOpenBuy(pkg)}
                                className="byox-spotlight w-full text-left p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-[#0052FF]/60 hover:shadow-[0_14px_30px_-20px_rgba(0,82,255,0.35)] transition-all flex items-center justify-between gap-3 cursor-pointer"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-10 h-10 rounded-xl bg-[#F4F7FC] dark:bg-slate-800 flex items-center justify-center shrink-0">
                                    <PlatformIcon platform={pkg.platform} className="w-5 h-5" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-sm font-bold truncate">{pkg.title}</div>
                                    <div className="text-[11px] text-slate-500 truncate">
                                      {pkg.replacements > 0
                                        ? `1 + ${pkg.replacements} replacements`
                                        : pkg.spendTier}
                                    </div>
                                  </div>
                                </div>
                                <div className="font-mono font-bold text-base text-[#FF5B22] shrink-0 tabular-nums">
                                  {formatUsd(pkg.priceUsd).replace('.00', '')}
                                </div>
                              </motion.button>
                            ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ================= WALLET & LEDGER ================= */}
                {activeSection === 'wallet' && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
                          Wallet &amp; ledger
                        </h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                          Manage USDT deposits, withdrawals, and your live settlement history.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setWalletMode('deposit');
                            onOpenTopUp(depositPreset || 250);
                          }}
                          className="byox-btn-shine inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#26A17B] hover:bg-[#1E8A68] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap"
                        >
                          <ArrowDownLeft className="w-4 h-4" />
                          Deposit USDT
                        </button>
                        <button
                          onClick={() => setWalletMode('withdraw')}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B101B] hover:border-[#0052FF] text-xs sm:text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap"
                        >
                          <ArrowUpRight className="w-4 h-4 text-[#FF5B22]" />
                          Withdraw
                        </button>
                      </div>
                    </div>

                    {/* Asymmetric Treasury Vault + Animated Deposit/Withdraw Desk */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                      {/* Left: Obsidian Vault Balance Hero */}
                      <motion.div
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                        className="byox-hero-sheen lg:col-span-7 relative rounded-3xl overflow-hidden bg-[#070B14] text-white p-6 sm:p-8 flex flex-col justify-between gap-8 border border-white/12 shadow-[0_32px_80px_-28px_rgba(38,161,123,0.45)]"
                      >
                        <motion.img
                          src={WALLET_ART}
                          alt=""
                          referrerPolicy="no-referrer"
                          initial={{ scale: 1.02 }}
                          animate={{ scale: 1.08 }}
                          transition={{ duration: 16, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
                          className="absolute inset-0 w-full h-full object-cover opacity-90"
                        />
                        <div className="absolute inset-0 bg-gradient-to-br from-[#070B14]/94 via-[#070B14]/65 to-[#070B14]/28" />

                        <div className="relative z-10 flex items-start justify-between gap-3 sm:gap-4">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-emerald-300">
                              Available USDT Balance
                            </div>
                            <div className="font-mono font-extrabold text-3xl sm:text-5xl tracking-tight tabular-nums mt-2 truncate">
                              <AnimatedNumber value={profile.walletUsd} formatter={formatUsd} />
                            </div>
                            <p className="text-[11px] sm:text-xs text-slate-300 mt-2">
                              TRC20 &amp; BEP20 settlement · {USDT_FEE_PERCENT}% deposit fee · Min ${USDT_MIN_DEPOSIT_USD}
                            </p>
                          </div>
                          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-white/10 backdrop-blur border border-white/15 flex items-center justify-center shrink-0">
                            <Wallet className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-300" />
                          </div>
                        </div>

                        <div className="relative z-10 grid grid-cols-3 gap-2 sm:gap-3 pt-4 sm:pt-5 border-t border-white/12">
                          <div className="min-w-0">
                            <div className="text-[10.5px] sm:text-[11px] text-slate-400">Deposited</div>
                            <div className="font-mono font-bold text-sm sm:text-lg text-emerald-300 tabular-nums mt-0.5 truncate">
                              {formatUsd(walletTotals.deposited)}
                            </div>
                          </div>
                          <div className="min-w-0">
                            <div className="text-[10.5px] sm:text-[11px] text-slate-400">Withdrawn</div>
                            <div className="font-mono font-bold text-sm sm:text-lg text-white tabular-nums mt-0.5 truncate">
                              {formatUsd(walletTotals.withdrawn)}
                            </div>
                          </div>
                          <div className="min-w-0">
                            <div className="text-[10.5px] sm:text-[11px] text-slate-400">Orders spent</div>
                            <div className="font-mono font-bold text-sm sm:text-lg text-blue-300 tabular-nums mt-0.5 truncate">
                              {formatUsd(walletTotals.spent)}
                            </div>
                          </div>
                        </div>
                      </motion.div>

                      {/* Right: Animated Deposit / Withdraw Control Card */}
                      <motion.div
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
                        className="lg:col-span-5 bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-xs"
                      >
                        {/* Segmented Switch */}
                        <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                          {(['deposit', 'withdraw'] as const).map((mode) => {
                            const active = walletMode === mode;
                            return (
                              <button
                                key={mode}
                                type="button"
                                onClick={() => {
                                  setWalletMode(mode);
                                  setWithdrawError('');
                                }}
                                className={`relative py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                  active
                                    ? 'text-[#070B14] dark:text-white'
                                    : 'text-slate-500 hover:text-[#070B14] dark:hover:text-white'
                                }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="walletActionToggle"
                                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                                    className="absolute inset-0 rounded-lg bg-white dark:bg-[#0B101B] shadow-xs"
                                  />
                                )}
                                <span className="relative z-10 inline-flex items-center gap-1.5 capitalize">
                                  {mode === 'deposit' ? (
                                    <ArrowDownLeft className="w-3.5 h-3.5 text-[#26A17B]" />
                                  ) : (
                                    <ArrowUpRight className="w-3.5 h-3.5 text-[#FF5B22]" />
                                  )}
                                  {mode}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Network Selector */}
                        <div className="flex items-center gap-2">
                          {(['TRC20', 'BEP20'] as const).map((net) => {
                            const selected = walletNetwork === net;
                            return (
                              <button
                                key={net}
                                type="button"
                                onClick={() => {
                                  setWalletNetwork(net);
                                  setWithdrawError('');
                                }}
                                className={`flex-1 py-2 px-3 rounded-xl text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                                  selected
                                    ? 'border-[#0052FF] bg-[#EEF4FF] text-[#0052FF] dark:bg-[#0052FF]/15 dark:text-blue-300'
                                    : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-[#070B14] dark:hover:text-white'
                                }`}
                              >
                                USDT · {net}
                              </button>
                            );
                          })}
                        </div>

                        <AnimatePresence mode="wait">
                          {walletMode === 'deposit' ? (
                            <motion.div
                              key="deposit-pane"
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: 10 }}
                              transition={{ duration: 0.18 }}
                              className="space-y-4 flex-1 flex flex-col justify-between"
                            >
                              <div className="space-y-3">
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                                    Deposit amount (USDT)
                                  </label>
                                  <input
                                    type="number"
                                    min={USDT_MIN_DEPOSIT_USD}
                                    value={depositPreset}
                                    onChange={(e) => setDepositPreset(Math.max(0, Number(e.target.value)))}
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 font-mono font-bold text-base focus:outline-none focus:border-[#26A17B] tabular-nums"
                                  />
                                </div>
                                <div className="grid grid-cols-4 gap-2">
                                  {[50, 100, 250, 500].map((amt) => (
                                    <button
                                      key={amt}
                                      type="button"
                                      onClick={() => setDepositPreset(amt)}
                                      className={`py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer tabular-nums ${
                                        depositPreset === amt
                                          ? 'bg-[#070B14] dark:bg-white text-white dark:text-[#070B14]'
                                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                      }`}
                                    >
                                      ${amt}
                                    </button>
                                  ))}
                                </div>
                                <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                                  <span>Net credit ({USDT_FEE_PERCENT}% fee)</span>
                                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                    {formatUsd(
                                      Math.max(0, depositPreset - (depositPreset * USDT_FEE_PERCENT) / 100)
                                    )}
                                  </span>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => onOpenTopUp(Math.max(USDT_MIN_DEPOSIT_USD, depositPreset || 100))}
                                className="byox-btn-shine w-full py-3 rounded-xl bg-[#26A17B] hover:bg-[#1E8A68] text-white text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                              >
                                <ArrowDownLeft className="w-4 h-4" />
                                Proceed to {walletNetwork} deposit
                              </button>
                            </motion.div>
                          ) : (
                            <motion.form
                              key="withdraw-pane"
                              onSubmit={handleWithdrawSubmit}
                              initial={{ opacity: 0, x: 10 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: -10 }}
                              transition={{ duration: 0.18 }}
                              className="space-y-3 flex-1 flex flex-col justify-between"
                            >
                              <div className="space-y-2.5">
                                <div>
                                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 mb-1">
                                    <span>Amount (USDT · min $10)</span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setWithdrawAmount(profile.walletUsd.toFixed(2))
                                      }
                                      className="text-[#0052FF] dark:text-blue-400 hover:underline cursor-pointer"
                                    >
                                      Max {formatUsd(profile.walletUsd)}
                                    </button>
                                  </div>
                                  <input
                                    type="number"
                                    step="0.01"
                                    min={10}
                                    value={withdrawAmount}
                                    onChange={(e) => {
                                      setWithdrawAmount(e.target.value);
                                      setWithdrawError('');
                                    }}
                                    placeholder="0.00"
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 font-mono font-bold text-base focus:outline-none focus:border-[#FF5B22] tabular-nums"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                                    Destination {walletNetwork} address
                                  </label>
                                  <input
                                    type="text"
                                    value={withdrawAddress}
                                    onChange={(e) => {
                                      setWithdrawAddress(e.target.value);
                                      setWithdrawError('');
                                    }}
                                    placeholder={
                                      walletNetwork === 'TRC20' ? 'T...' : '0x...'
                                    }
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 font-mono text-xs focus:outline-none focus:border-[#FF5B22]"
                                  />
                                </div>
                                {withdrawError && (
                                  <p className="text-xs font-medium text-red-600 dark:text-red-400">
                                    {withdrawError}
                                  </p>
                                )}
                              </div>

                              <button
                                type="submit"
                                disabled={withdrawSubmitting}
                                className="byox-btn-shine w-full py-3 rounded-xl bg-[#FF5B22] hover:bg-[#E64D17] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                              >
                                {withdrawSubmitting ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <ArrowUpRight className="w-4 h-4" />
                                )}
                                Request {walletNetwork} withdrawal
                              </button>
                            </motion.form>
                          )}
                        </AnimatePresence>
                      </motion.div>
                    </div>

                    {/* 3 Animated Cashflow Summary Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {[
                        {
                          label: 'Total deposited',
                          value: walletTotals.deposited,
                          fmt: formatUsd,
                          sub: 'Completed USDT credits',
                          accent: '#26A17B',
                          icon: ArrowDownLeft,
                        },
                        {
                          label: 'Total withdrawn',
                          value: walletTotals.withdrawn,
                          fmt: formatUsd,
                          sub: 'Completed USDT payouts',
                          accent: '#FF5B22',
                          icon: ArrowUpRight,
                        },
                        {
                          label: 'Pending settlements',
                          value: walletTotals.pendingCount,
                          fmt: (n: number) => `${Math.round(n)}`,
                          sub: `${pendingDeposits.length} deposit · ${pendingWithdrawals.length} withdraw`,
                          accent: '#D97706',
                          icon: Clock,
                        },
                      ].map((card, i) => {
                        const Icon = card.icon;
                        return (
                          <motion.div
                            key={card.label}
                            onMouseMove={handleSpotlightMove}
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.05 }}
                            whileHover={{ y: -3 }}
                            style={{ ['--spot-color' as string]: `${card.accent}18` }}
                            className="byox-spotlight rounded-2xl bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 p-5 flex items-center justify-between gap-4 hover:shadow-[0_18px_40px_-24px_rgba(7,11,20,0.22)] transition-all"
                          >
                            <div>
                              <div className="text-xs font-medium text-slate-500">{card.label}</div>
                              <div className="font-bold text-[26px] leading-tight tracking-[-0.025em] mt-1 tabular-nums text-[#070B14] dark:text-white">
                                <AnimatedNumber value={card.value} formatter={card.fmt} />
                              </div>
                              <div className="text-[11px] text-slate-400 mt-1">{card.sub}</div>
                            </div>
                            <div
                              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                              style={{ backgroundColor: `${card.accent}14`, color: card.accent }}
                            >
                              <Icon className="w-5 h-5" />
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>

                    {/* Admin Pending Deposits & Withdrawals Verification Panel */}
                    {isAdmin && (pendingDeposits.length > 0 || pendingWithdrawals.length > 0) && (
                      <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                          <div>
                            <h2 className="font-display font-bold text-sm flex items-center gap-2">
                              <Shield className="w-4 h-4 text-[#0052FF] dark:text-blue-400" />
                              Pending verifications ({pendingDeposits.length + pendingWithdrawals.length})
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Approve deposits after TxID verification, or mark withdrawals paid / reject to refund automatically.
                            </p>
                          </div>
                        </div>

                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                          {[...pendingDeposits, ...pendingWithdrawals].map((tx) => {
                            const isWithdraw = tx.type === 'withdraw';
                            const explorer = isWithdraw ? null : getExplorerUrl(tx);
                            return (
                              <div
                                key={tx.id}
                                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                              >
                                <div className="space-y-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2 text-xs">
                                    <span
                                      className={`font-semibold ${
                                        isWithdraw
                                          ? 'text-[#FF5B22]'
                                          : 'text-emerald-600 dark:text-emerald-400'
                                      }`}
                                    >
                                      {isWithdraw ? 'Withdrawal' : 'Deposit'}
                                    </span>
                                    <span className="text-slate-300 dark:text-slate-700">·</span>
                                    <span className="font-mono font-bold text-[#070B14] dark:text-white">
                                      {tx.referenceId}
                                    </span>
                                    <span className="text-slate-300 dark:text-slate-700">·</span>
                                    <span className="font-mono text-slate-500">
                                      USDT {tx.network || 'TRC20'}
                                    </span>
                                    <span className="text-slate-300 dark:text-slate-700">·</span>
                                    <span
                                      className={`font-mono font-bold tabular-nums ${
                                        isWithdraw
                                          ? 'text-[#FF5B22]'
                                          : 'text-emerald-600 dark:text-emerald-400'
                                      }`}
                                    >
                                      {isWithdraw ? '-' : '+'}
                                      {formatUsd(Math.abs(tx.amountUsd))}
                                    </span>
                                  </div>
                                  <div className="text-xs text-slate-500">
                                    {tx.ownerEmail} · {tx.description}
                                  </div>
                                  {(tx.toAddress || tx.txHash) && (
                                    <div className="flex items-center gap-2 pt-0.5">
                                      <code className="font-mono text-[11px] text-slate-600 dark:text-slate-300 truncate max-w-[360px]">
                                        {isWithdraw ? `To: ${tx.toAddress}` : `TxID: ${tx.txHash}`}
                                      </code>
                                      <button
                                        onClick={() => handleCopy(isWithdraw ? tx.toAddress || '' : tx.txHash || '')}
                                        className="text-slate-400 hover:text-[#0052FF] cursor-pointer"
                                        title="Copy"
                                      >
                                        <Copy className="w-3.5 h-3.5" />
                                      </button>
                                      {explorer && tx.txHash && (
                                        <a
                                          href={explorer}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0052FF] dark:text-blue-400 hover:underline"
                                        >
                                          Verify
                                          <ExternalLink className="w-3 h-3" />
                                        </a>
                                      )}
                                    </div>
                                  )}
                                </div>

                                <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
                                  <button
                                    disabled={busyId === tx.id}
                                    onClick={() =>
                                      isWithdraw ? handleApproveWithdraw(tx) : handleApproveDeposit(tx)
                                    }
                                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60 cursor-pointer transition-colors"
                                  >
                                    {busyId === tx.id && (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    )}
                                    {isWithdraw ? 'Mark paid' : 'Approve & Credit'}
                                  </button>
                                  <button
                                    disabled={busyId === tx.id}
                                    onClick={() =>
                                      isWithdraw ? handleRejectWithdraw(tx) : handleRejectDeposit(tx)
                                    }
                                    className="px-4 py-2.5 sm:py-2 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-bold disabled:opacity-60 cursor-pointer transition-colors"
                                  >
                                    {isWithdraw ? 'Reject & Refund' : 'Reject'}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Animated Filterable Transaction Ledger */}
                    <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-3xl overflow-hidden">
                      <div className="px-5 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 overflow-x-auto no-scrollbar">
                          {(
                            [
                              { id: 'all', label: 'All' },
                              { id: 'topup', label: 'Deposits' },
                              { id: 'withdraw', label: 'Withdrawals' },
                              { id: 'purchase', label: 'Orders' },
                              { id: 'pending', label: 'Pending' },
                            ] as const
                          ).map((tab) => {
                            const active = ledgerFilter === tab.id;
                            return (
                              <button
                                key={tab.id}
                                onClick={() => setLedgerFilter(tab.id)}
                                className={`relative px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                                  active
                                    ? 'text-[#070B14] dark:text-white'
                                    : 'text-slate-500 hover:text-[#070B14] dark:hover:text-white'
                                }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="walletLedgerFilter"
                                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                                    className="absolute inset-0 rounded-lg bg-white dark:bg-[#0B101B] shadow-xs"
                                  />
                                )}
                                <span className="relative z-10">{tab.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="relative w-full md:w-56">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={ledgerSearch}
                            onChange={(e) => setLedgerSearch(e.target.value)}
                            placeholder="Search ref, address, TxID..."
                            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-xs focus:outline-none focus:border-[#0052FF]"
                          />
                        </div>
                      </div>

                      {filteredLedger.length === 0 ? (
                        <div className="py-14 px-6 text-center">
                          <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
                            <Wallet className="w-5 h-5" />
                          </div>
                          <div className="font-display font-bold text-base text-[#070B14] dark:text-white">
                            No matching transactions
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            Deposits, withdrawals, and account orders will appear here live.
                          </p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50/80 dark:bg-slate-800/50 text-[12px] text-slate-500 border-b border-slate-100 dark:border-slate-800">
                              <tr>
                                <th className="py-3 px-4 font-semibold whitespace-nowrap">Activity</th>
                                <th className="py-3 px-3 font-semibold whitespace-nowrap">Ref ID</th>
                                <th className="py-3 px-3 font-semibold whitespace-nowrap">Method</th>
                                <th className="py-3 px-3 font-semibold whitespace-nowrap">Status</th>
                                <th className="py-3 px-3 font-semibold whitespace-nowrap">TxID / Address</th>
                                <th className="py-3 px-3 font-semibold text-right whitespace-nowrap">Amount</th>
                                <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Time</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {filteredLedger.map((tx, idx) => {
                                const isDeposit = tx.type === 'topup';
                                const isWithdraw = tx.type === 'withdraw';
                                const explorer = isWithdraw ? null : getExplorerUrl(tx);
                                return (
                                  <motion.tr
                                    key={tx.id}
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.2, delay: Math.min(idx * 0.025, 0.2) }}
                                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                                  >
                                    <td className="py-3.5 px-4">
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <div
                                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                            isDeposit
                                              ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                                              : isWithdraw
                                                ? 'bg-orange-50 text-[#FF5B22] dark:bg-orange-950/60 dark:text-orange-400'
                                                : 'bg-blue-50 text-[#0052FF] dark:bg-blue-950/60 dark:text-blue-400'
                                          }`}
                                        >
                                          {isDeposit ? (
                                            <ArrowDownLeft className="w-4 h-4" />
                                          ) : isWithdraw ? (
                                            <ArrowUpRight className="w-4 h-4" />
                                          ) : (
                                            <ShoppingBag className="w-4 h-4" />
                                          )}
                                        </div>
                                        <div className="min-w-0">
                                          <div className="text-[13px] font-semibold text-[#070B14] dark:text-white truncate max-w-[210px]">
                                            {tx.description}
                                          </div>
                                          <div className="text-[11.5px] text-slate-400 capitalize">
                                            {tx.type === 'topup' ? 'Deposit' : tx.type}
                                          </div>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="py-3.5 px-3 text-[12.5px] font-medium text-slate-500 whitespace-nowrap tabular-nums">
                                      {tx.referenceId}
                                    </td>
                                    <td className="py-3.5 px-3 text-[12.5px] font-semibold text-[#070B14] dark:text-slate-100 whitespace-nowrap">
                                      {tx.method}
                                    </td>
                                    <td className="py-3.5 px-3 whitespace-nowrap">
                                      {txStatusBadge(tx.status)}
                                    </td>
                                    <td className="py-3.5 px-3 whitespace-nowrap">
                                      {isWithdraw && tx.toAddress ? (
                                        <button
                                          onClick={() => {
                                            handleCopy(tx.toAddress || '');
                                            onNotify('Address copied.');
                                          }}
                                          className="inline-flex items-center gap-1 byox-code text-[11.5px] text-slate-600 dark:text-slate-300 hover:text-[#0052FF] cursor-pointer"
                                        >
                                          {tx.toAddress.slice(0, 8)}…{tx.toAddress.slice(-4)}
                                          <Copy className="w-3 h-3" />
                                        </button>
                                      ) : explorer && tx.txHash ? (
                                        <a
                                          href={explorer}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 byox-code text-[11.5px] text-[#0052FF] dark:text-blue-400 hover:underline"
                                        >
                                          {tx.txHash.slice(0, 10)}…
                                          <ExternalLink className="w-3 h-3" />
                                        </a>
                                      ) : (
                                        <span className="text-xs text-slate-400">—</span>
                                      )}
                                    </td>
                                    <td
                                      className={`py-3.5 px-3 text-right text-[13.5px] font-semibold tabular-nums whitespace-nowrap ${
                                        tx.amountUsd >= 0
                                          ? 'text-emerald-600 dark:text-emerald-400'
                                          : 'text-[#070B14] dark:text-slate-100'
                                      }`}
                                    >
                                      {tx.amountUsd >= 0 ? '+' : ''}
                                      {formatUsd(tx.amountUsd)}
                                    </td>
                                    <td className="py-3.5 px-4 text-right text-[12.5px] text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                                      {formatRelativeTime(tx.createdAt)}
                                    </td>
                                  </motion.tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ================= ADMIN COMMAND CENTER (ADMIN ONLY) ================= */}
                {activeSection === 'admin' && isAdmin && (
                  <AdminCommandCenter
                    profile={profile}
                    users={users}
                    adAccounts={adAccounts}
                    transactions={transactions}
                    supportTickets={supportTickets}
                    busyId={busyId}
                    onApproveDeposit={handleApproveDeposit}
                    onRejectDeposit={handleRejectDeposit}
                    onApproveWithdraw={handleApproveWithdraw}
                    onRejectWithdraw={handleRejectWithdraw}
                    onAccountAction={handleAdminAccountAction}
                    onUpdateUser={handleAdminUserUpdate}
                    onDeleteUser={handleAdminUserDelete}
                    onResolveTicket={async (tkt) => {
                      setBusyId(tkt.id);
                      try {
                        await adminResolveTicket(profile, tkt);
                        await onRefresh();
                        onNotify(`Resolved ticket "${tkt.subject}".`);
                      } finally {
                        setBusyId('');
                      }
                    }}
                    onInspectUser={(u) => {
                      setConfirmDrawerDelete(false);
                      setSelectedUserDrawer(u);
                    }}
                    onOpenInbox={(uid) => openChatWithClient(uid)}
                    onCopy={handleCopy}
                    copiedId={copiedId}
                    paymentConfig={paymentConfig}
                    onSavePaymentConfig={
                      onSavePaymentConfig
                        ? async (next) => {
                            setBusyId('payment-config');
                            try {
                              await onSavePaymentConfig(next);
                            } finally {
                              setBusyId('');
                            }
                          }
                        : undefined
                    }
                  />
                )}

                {/* ================= LIVE SUPPORT INBOX (ADMIN ONLY) ================= */}
                {activeSection === 'inbox' && isAdmin && (
                  <SupportInbox
                    profile={profile}
                    isAdmin
                    chats={supportChats}
                    clientChat={null}
                    users={users}
                    initialChatUid={targetChatUid}
                    onClearInitialChat={() => setTargetChatUid(null)}
                    onInspectUser={(u) => {
                      setConfirmDrawerDelete(false);
                      setSelectedUserDrawer(u);
                    }}
                    onNotify={onNotify}
                  />
                )}

                {/* ================= USER MANAGEMENT ================= */}
                {activeSection === 'users' && (
                  <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h1 className="font-display font-extrabold text-2xl">User management</h1>
                        <p className="text-sm text-slate-500">
                          {isAdmin
                            ? 'Click any user to inspect their profile, credit funds, or jump to their activity.'
                            : 'Your workspace profile summary.'}
                        </p>
                      </div>
                      {isAdmin && (
                        <div className="relative">
                          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search users..."
                            className="pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-[#0052FF] w-64"
                          />
                        </div>
                      )}
                    </div>

                    {!isAdmin && (
                      <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-900 flex items-center gap-3 text-xs text-blue-900 dark:text-blue-200">
                        <Shield className="w-4 h-4 shrink-0" />
                        <span>Full user directory controls unlock for verified administrators.</span>
                      </div>
                    )}

                    <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 border-b border-slate-100 dark:border-slate-800">
                            <tr>
                              <th className="py-3 px-4 font-semibold">User</th>
                              <th className="py-3 px-4 font-semibold">Role</th>
                              <th className="py-3 px-4 font-semibold">Status</th>
                              <th className="py-3 px-4 font-semibold text-right">Accounts</th>
                              <th className="py-3 px-4 font-semibold text-right">Wallet</th>
                              <th className="py-3 px-4 font-semibold text-right">Last Active</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {filteredUsers.map((u) => (
                              <tr
                                key={u.uid}
                                onClick={() => setSelectedUserDrawer(u)}
                                className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                              >
                                <td className="py-3.5 px-4">
                                  <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-full bg-[#EEF4FF] dark:bg-[#0052FF]/20 text-[#0052FF] dark:text-blue-300 font-bold text-xs flex items-center justify-center shrink-0">
                                      {u.displayName.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                      <div className="font-semibold">{u.displayName}</div>
                                      <div className="text-xs text-slate-500">{u.email}</div>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3.5 px-4 text-xs font-semibold capitalize">
                                  {u.role}
                                </td>
                                <td className="py-3.5 px-4">
                                  <span
                                    className={`inline-flex px-2.5 py-1 rounded-md text-xs font-semibold ${
                                      u.status === 'active'
                                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                        : 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-400'
                                    }`}
                                  >
                                    {u.status === 'active' ? 'Active' : 'Suspended'}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                                  {u.accountsIssued}
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">
                                  {formatUsd(u.walletUsd)}
                                </td>
                                <td className="py-3.5 px-4 text-right text-xs text-slate-400 font-mono">
                                  {formatRelativeTime(u.lastLoginAt)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* ================= ACTIVITY TRACKER ================= */}
                {activeSection === 'activity' && (
                  <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h1 className="font-display font-extrabold text-2xl">Activity tracker</h1>
                        <p className="text-sm text-slate-500">
                          Real-time audit log of logins, account issuance, wallet events, and admin actions.
                        </p>
                      </div>
                      <button
                        onClick={handleExportCsv}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold hover:border-[#0052FF] cursor-pointer self-start"
                      >
                        <Download className="w-4 h-4" />
                        Export CSV
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1 p-1 bg-white dark:bg-[#0B101B] border border-slate-200 dark:border-slate-800 rounded-xl">
                        {(['all', 'auth', 'account', 'wallet', 'admin', 'marketplace'] as const).map(
                          (cat) => (
                            <button
                              key={cat}
                              onClick={() => setActivityFilter(cat)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                                activityFilter === cat
                                  ? 'bg-[#070B14] dark:bg-[#0052FF] text-white'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-[#070B14] dark:hover:text-white'
                              }`}
                            >
                              {cat}
                            </button>
                          )
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {activityUserFilter && (
                          <button
                            onClick={() => setActivityUserFilter('')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEF4FF] dark:bg-[#0052FF]/20 text-[#0052FF] dark:text-blue-300 text-xs font-semibold cursor-pointer"
                          >
                            {activityUserFilter}
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Filter logs..."
                            className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:border-[#0052FF]"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
                      {filteredLogs.length === 0 ? (
                        <div className="p-12 text-center text-sm text-slate-500">
                          No activity entries match your filter.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 border-b border-slate-100 dark:border-slate-800">
                              <tr>
                                <th className="py-3 px-4 font-semibold">Event</th>
                                <th className="py-3 px-4 font-semibold">Category</th>
                                <th className="py-3 px-4 font-semibold">Actor</th>
                                <th className="py-3 px-4 font-semibold">Details</th>
                                <th className="py-3 px-4 font-semibold text-right">Time</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {filteredLogs.map((log) => (
                                <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                  <td className="py-3 px-4">
                                    <div className="font-semibold">{log.action}</div>
                                    <div className="text-xs text-slate-500">{log.target}</div>
                                  </td>
                                  <td className="py-3 px-4 capitalize text-xs font-medium text-slate-600 dark:text-slate-300">
                                    {log.category}
                                  </td>
                                  <td className="py-3 px-4">
                                    <div className="text-xs font-semibold">{log.actorName}</div>
                                    <div className="text-[11px] text-slate-400">{log.actorEmail}</div>
                                  </td>
                                  <td className="py-3 px-4 text-xs text-slate-500 max-w-[260px] truncate">
                                    {log.details}
                                  </td>
                                  <td className="py-3 px-4 text-right text-xs text-slate-400 font-mono">
                                    {formatRelativeTime(log.createdAt)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ================= SUPPORT (REAL-TIME WHATSAPP-STYLE CHAT) ================= */}
                {activeSection === 'support' && (
                  <SupportInbox
                    profile={profile}
                    isAdmin={isAdmin}
                    chats={supportChats}
                    clientChat={clientChat}
                    users={users}
                    initialChatUid={targetChatUid}
                    onClearInitialChat={() => setTargetChatUid(null)}
                    onInspectUser={
                      isAdmin
                        ? (u) => {
                            setConfirmDrawerDelete(false);
                            setSelectedUserDrawer(u);
                          }
                        : undefined
                    }
                    legacyTickets={!isAdmin ? supportTickets : []}
                    onNotify={onNotify}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
          </div>
        </main>
      </div>

      {/* Native-Style Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/92 dark:bg-[#0B101B]/92 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800/80 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-[62px] px-1">
          {(
            [
              { id: 'overview', label: 'Home', icon: LayoutDashboard },
              { id: 'accounts', label: 'Accounts', icon: ShoppingBag },
              { id: 'wallet', label: 'USDT', icon: Wallet },
              { id: 'activity', label: 'Activity', icon: Activity },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSectionChange(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'text-[#0052FF] dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobileNavActive"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute top-0 left-3 right-3 h-[2.5px] rounded-full bg-[#0052FF]"
                  />
                )}
                <Icon className="w-[19px] h-[19px]" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            onClick={() => setSidebarOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 cursor-pointer"
          >
            <Menu className="w-[19px] h-[19px]" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Floating Support / Inbox Quick Button (shifted above mobile bottom nav) */}
      {activeSection !== 'support' && activeSection !== 'inbox' && (
        <motion.button
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => openChatWithClient()}
          aria-label={isAdmin ? 'Open support inbox' : 'Open live support chat'}
          className="fixed bottom-[76px] lg:bottom-6 right-4 lg:right-6 z-30 w-11 h-11 lg:w-12 lg:h-12 rounded-full bg-[#0052FF] hover:bg-[#0044D4] text-white shadow-[0_14px_30px_-8px_rgba(0,82,255,0.65)] flex items-center justify-center cursor-pointer"
        >
          <MessageSquare className="w-5 h-5" />
          {unreadInboxCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#26A17B] border-2 border-white dark:border-[#060911] text-[10px] font-mono font-bold text-white flex items-center justify-center tabular-nums">
              {unreadInboxCount > 99 ? '99+' : unreadInboxCount}
            </span>
          )}
        </motion.button>
      )}

      {/* Slide-over User Detail Drawer */}
      <AnimatePresence>
        {selectedUserDrawer && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedUserDrawer(null)}
              className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 w-full max-w-[380px] h-full bg-white dark:bg-[#0B101B] text-[#070B14] dark:text-slate-100 border-l border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between shadow-2xl overflow-y-auto"
            >
              <div className="space-y-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-[#0052FF] text-white font-display font-bold text-lg flex items-center justify-center">
                      {selectedUserDrawer.displayName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-lg">
                        {selectedUserDrawer.displayName}
                      </h3>
                      <p className="text-xs text-slate-500">{selectedUserDrawer.email}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedUserDrawer(null)}
                    className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#F4F7FC] dark:bg-slate-800/70 p-3.5">
                    <div className="text-[11px] text-slate-500">USDT Wallet</div>
                    <div className="font-mono font-bold text-lg mt-0.5 tabular-nums">
                      {formatUsd(selectedUserDrawer.walletUsd)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F4F7FC] dark:bg-slate-800/70 p-3.5">
                    <div className="text-[11px] text-slate-500">Issued</div>
                    <div className="font-mono font-bold text-lg mt-0.5 tabular-nums">
                      {selectedUserDrawer.accountsIssued}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs border-t border-slate-100 dark:border-slate-800 pt-4">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Role</span>
                    <span className="font-semibold capitalize">{selectedUserDrawer.role}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Status</span>
                    <span className="font-semibold capitalize">{selectedUserDrawer.status}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Last Active</span>
                    <span className="font-mono">{formatRelativeTime(selectedUserDrawer.lastLoginAt)}</span>
                  </div>
                </div>

                {isAdmin && (
                  <div className="space-y-2.5 pt-2">
                    <button
                      disabled={busyId === selectedUserDrawer.uid}
                      onClick={() =>
                        handleAdminUserUpdate(selectedUserDrawer, {
                          addWalletInr: 50 * INR_PER_USD,
                        })
                      }
                      className="w-full py-2.5 rounded-xl bg-[#0052FF] text-white text-xs font-semibold hover:bg-[#003ECC] cursor-pointer"
                    >
                      Credit +$50 USDT to Wallet
                    </button>
                    <button
                      onClick={() => {
                        const targetUid = selectedUserDrawer.uid;
                        setSelectedUserDrawer(null);
                        openChatWithClient(targetUid);
                      }}
                      className="w-full py-2.5 rounded-xl bg-[#26A17B] hover:bg-[#1E8A68] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Message in Live Inbox
                    </button>
                    <button
                      onClick={() => {
                        setActivityUserFilter(selectedUserDrawer.email);
                        setSelectedUserDrawer(null);
                        onSectionChange('activity');
                      }}
                      className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#0052FF] cursor-pointer"
                    >
                      View User Activity Logs
                    </button>
                    {selectedUserDrawer.uid !== profile.uid &&
                      selectedUserDrawer.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase() && (
                        <>
                          <button
                            disabled={busyId === selectedUserDrawer.uid}
                            onClick={() =>
                              handleAdminUserUpdate(selectedUserDrawer, {
                                role:
                                  selectedUserDrawer.role === 'admin' ? 'user' : 'admin',
                              })
                            }
                            className={`w-full py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                              selectedUserDrawer.role === 'admin'
                                ? 'border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                : 'bg-[#070B14] dark:bg-slate-700 text-white hover:bg-[#0052FF]'
                            }`}
                          >
                            {selectedUserDrawer.role === 'admin' ? (
                              <>
                                <UserMinus className="w-3.5 h-3.5" />
                                Demote to Standard User
                              </>
                            ) : (
                              <>
                                <Crown className="w-3.5 h-3.5 text-amber-400" />
                                Promote to Admin
                              </>
                            )}
                          </button>

                          <button
                            disabled={busyId === selectedUserDrawer.uid}
                            onClick={() =>
                              handleAdminUserUpdate(selectedUserDrawer, {
                                status:
                                  selectedUserDrawer.status === 'active'
                                    ? 'suspended'
                                    : 'active',
                              })
                            }
                            className="w-full py-2.5 rounded-xl border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-400 text-xs font-semibold hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer disabled:opacity-60"
                          >
                            {selectedUserDrawer.status === 'active'
                              ? 'Suspend User'
                              : 'Reactivate User'}
                          </button>

                          {confirmDrawerDelete ? (
                            <div className="rounded-xl border border-red-300 dark:border-red-900 bg-red-50/80 dark:bg-red-950/40 p-3 space-y-2.5">
                              <p className="text-[11px] text-red-700 dark:text-red-300 leading-relaxed">
                                Permanently delete <strong>{selectedUserDrawer.displayName}</strong> and revoke any admin access?
                              </p>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => setConfirmDrawerDelete(false)}
                                  className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === selectedUserDrawer.uid}
                                  onClick={() => handleAdminUserDelete(selectedUserDrawer)}
                                  className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                                >
                                  Confirm Delete
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDrawerDelete(true)}
                              className="w-full py-2.5 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-300 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete User Account
                            </button>
                          )}
                        </>
                      )}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* BM Details Modal */}
      <AnimatePresence>
        {bmDetailAccount && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setBmDetailAccount(null)}
              className="absolute inset-0 bg-black/55 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-[420px] bg-white dark:bg-[#0B101B] text-[#070B14] dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-2xl p-6"
            >
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="font-display font-bold text-lg">{bmDetailAccount.accountName}</h3>
                  <p className="text-xs text-slate-500">
                    {bmDetailAccount.platform} · {bmDetailAccount.clientName}
                  </p>
                </div>
                <button
                  onClick={() => setBmDetailAccount(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {classifyOrderType(bmDetailAccount) !== 'accounts' && (
                <div className="mb-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 ring-1 ring-emerald-200/75 dark:ring-emerald-500/25 p-3 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                    <div className="font-bold text-[#070B14] dark:text-white">
                      Thank you for trusting BYOX
                    </div>
                    <div>
                      Your order is ready to be shown here.{' '}
                      {getAssetClientHint(classifyOrderType(bmDetailAccount))}
                    </div>
                  </div>
                </div>
              )}
              <div className="space-y-2.5">
                {getAssetDetailRows(bmDetailAccount).map((row) => (
                  <div
                    key={`${row.label}-${row.value}`}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800"
                  >
                    <span className="text-xs text-slate-500 shrink-0">{row.label}</span>
                    <button
                      onClick={() => handleCopy(row.value)}
                      className="font-mono text-xs font-semibold flex items-center gap-1.5 text-[#0052FF] dark:text-blue-400 cursor-pointer truncate"
                    >
                      <span className="truncate">{row.value}</span>
                      {copiedId === row.value ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 shrink-0" />
                      )}
                    </button>
                  </div>
                ))}
                {bmDetailAccount.externalAccountId && (
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#EEF4FF] dark:bg-[#0052FF]/15 ring-1 ring-[#0052FF]/20">
                    <span className="text-xs text-[#0052FF] dark:text-blue-300 font-semibold shrink-0">
                      Delivery Update
                    </span>
                    <button
                      onClick={() => handleCopy(bmDetailAccount.externalAccountId)}
                      className="text-xs font-semibold flex items-center gap-1.5 text-[#070B14] dark:text-white cursor-pointer truncate"
                    >
                      <span className="truncate">{bmDetailAccount.externalAccountId}</span>
                      {copiedId === bmDetailAccount.externalAccountId ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 shrink-0" />
                      )}
                    </button>
                  </div>
                )}
                {classifyOrderType(bmDetailAccount) === 'fb_accounts' &&
                  getDeliveryCredRows(bmDetailAccount).length > 0 && (
                    <div className="mt-2 rounded-xl bg-[#070B14] dark:bg-slate-950 ring-1 ring-slate-800 p-3 space-y-2 text-white">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                          <KeyRound className="w-3.5 h-3.5" />
                          Delivered Account Credentials
                        </span>
                        <span className="text-[10px] text-slate-400 tabular-nums">
                          {getDeliveryCredRows(bmDetailAccount).length}/4
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {getDeliveryCredRows(bmDetailAccount).map((row) => {
                          const modalKey = `modal-${row.key}`;
                          const isRevealed = Boolean(revealedCredKeys[modalKey]);
                          const shownVal = row.secret && !isRevealed ? '••••••••' : row.value;
                          return (
                            <div
                              key={modalKey}
                              className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-1.5"
                            >
                              <div className="min-w-0">
                                <div className="text-[9.5px] font-semibold uppercase tracking-wide text-slate-400">
                                  {row.label}
                                </div>
                                <div className="font-mono text-xs text-white truncate">
                                  {shownVal}
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {row.secret && (
                                  <button
                                    type="button"
                                    onClick={() => toggleRevealCred(modalKey)}
                                    className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                                    title={isRevealed ? 'Hide' : 'Show'}
                                  >
                                    {isRevealed ? (
                                      <EyeOff className="w-3.5 h-3.5" />
                                    ) : (
                                      <Eye className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleCopy(row.value)}
                                  className="p-1 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                                  title={`Copy ${row.label}`}
                                >
                                  {copiedId === row.value ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <p className="text-[10.5px] text-amber-300/90">
                        Please change both passwords after login.
                      </p>
                    </div>
                  )}
              </div>
              {isAdmin && classifyOrderType(bmDetailAccount) !== 'accounts' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = bmDetailAccount;
                    setBmDetailAccount(null);
                    openFulfillModal(target);
                  }}
                  className="mt-4 w-full py-2.5 rounded-xl bg-[#0052FF] hover:bg-[#003ECC] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Issue &amp; Send Update to Client
                </button>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Admin Fulfillment & Client Update Modal (FB Profile / FB Page / BM) */}
      <AnimatePresence>
        {fulfillAccount && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !fulfillSaving && setFulfillAccount(null)}
              className="absolute inset-0 bg-[#070B14]/65 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className="relative z-10 w-full max-w-[520px] max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0B101B] text-[#070B14] dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-[0_32px_90px_-24px_rgba(7,11,20,0.55)] space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#0052FF] dark:text-blue-400">
                    Admin Order Fulfillment
                  </div>
                  <h3 className="font-display font-bold text-lg text-[#070B14] dark:text-white mt-0.5">
                    {fulfillAccount.accountName}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {fulfillAccount.planLabel} · {fulfillAccount.clientName} ({fulfillAccount.ownerEmail})
                  </p>
                </div>
                <button
                  type="button"
                  disabled={fulfillSaving}
                  onClick={() => setFulfillAccount(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Submitted Client Details */}
              <div className="rounded-2xl bg-[#F4F7FC] dark:bg-slate-800/70 ring-1 ring-slate-200/80 dark:ring-slate-700 p-3.5 space-y-2">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                  Client Submitted Details
                </div>
                {getAssetDetailRows(fulfillAccount).map((row) => (
                  <div
                    key={`${row.label}-${row.value}`}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="text-slate-500 shrink-0">{row.label}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(row.value)}
                      className="font-semibold text-[#0052FF] dark:text-blue-400 hover:underline flex items-center gap-1.5 min-w-0 cursor-pointer"
                    >
                      <span className="truncate">{row.value}</span>
                      {copiedId === row.value ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 shrink-0" />
                      )}
                    </button>
                  </div>
                ))}
              </div>

              {/* 4-Field Credentials Delivery Panel (FB Accounts only) */}
              {classifyOrderType(fulfillAccount) === 'fb_accounts' && (
                <div className="rounded-2xl bg-[#070B14]/[0.03] dark:bg-slate-900/75 ring-1 ring-slate-200 dark:ring-slate-700/80 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#070B14] dark:text-white">
                      <KeyRound className="w-3.5 h-3.5 text-[#0052FF] dark:text-blue-400" />
                      FB Account &amp; Email Credentials (4 fields)
                    </span>
                    <span className="text-[10.5px] font-medium text-slate-400">
                      Synced to client dashboard
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        FB ID / Login
                      </label>
                      <input
                        type="text"
                        maxLength={160}
                        value={fulfillCreds.deliveryFbId}
                        onChange={(e) =>
                          setFulfillCreds((prev) => ({ ...prev, deliveryFbId: e.target.value }))
                        }
                        placeholder="e.g., 100084920192837"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-[#070B14] dark:text-white focus:outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/15"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        FB Password
                      </label>
                      <div className="relative">
                        <input
                          type={revealedCredKeys['admin-fbPass'] ? 'text' : 'password'}
                          maxLength={120}
                          value={fulfillCreds.deliveryFbPassword}
                          onChange={(e) =>
                            setFulfillCreds((prev) => ({
                              ...prev,
                              deliveryFbPassword: e.target.value,
                            }))
                          }
                          placeholder="Enter FB password"
                          className="w-full pl-3 pr-9 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-[#070B14] dark:text-white focus:outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/15"
                        />
                        <button
                          type="button"
                          onClick={() => toggleRevealCred('admin-fbPass')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                          title={revealedCredKeys['admin-fbPass'] ? 'Hide' : 'Show'}
                        >
                          {revealedCredKeys['admin-fbPass'] ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Email ID
                      </label>
                      <input
                        type="email"
                        maxLength={160}
                        value={fulfillCreds.deliveryEmail}
                        onChange={(e) =>
                          setFulfillCreds((prev) => ({ ...prev, deliveryEmail: e.target.value }))
                        }
                        placeholder="e.g., account@gmail.com"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-[#070B14] dark:text-white focus:outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/15"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Email Password
                      </label>
                      <div className="relative">
                        <input
                          type={revealedCredKeys['admin-emailPass'] ? 'text' : 'password'}
                          maxLength={120}
                          value={fulfillCreds.deliveryEmailPassword}
                          onChange={(e) =>
                            setFulfillCreds((prev) => ({
                              ...prev,
                              deliveryEmailPassword: e.target.value,
                            }))
                          }
                          placeholder="Enter email password"
                          className="w-full pl-3 pr-9 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-[#070B14] dark:text-white focus:outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/15"
                        />
                        <button
                          type="button"
                          onClick={() => toggleRevealCred('admin-emailPass')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                          title={revealedCredKeys['admin-emailPass'] ? 'Hide' : 'Show'}
                        >
                          {revealedCredKeys['admin-emailPass'] ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                  <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                    Visible only to this buyer on their dashboard card, with masked passwords and 1-click Copy buttons.
                  </p>
                </div>
              )}

              {/* Quick Update Presets */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#070B14] dark:text-white">
                  Quick Update Templates
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {getAssetUpdatePresets(classifyOrderType(fulfillAccount)).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setFulfillNote(preset)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                        fulfillNote === preset
                          ? 'bg-[#0052FF] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Update Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-semibold text-[#070B14] dark:text-white">
                    Live Update Message for Client
                  </label>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {fulfillNote.length}/64
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={64}
                  value={fulfillNote}
                  onChange={(e) => setFulfillNote(e.target.value)}
                  placeholder={getDefaultUpdateNote(classifyOrderType(fulfillAccount))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-[#070B14] dark:text-white focus:outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/15"
                />
                <p className="text-[11px] text-slate-400">
                  This message appears live on the client&apos;s order card inside their BYOX dashboard.
                </p>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={fulfillSaving}
                  onClick={() => setFulfillAccount(null)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                {fulfillAccount.status === 'active' ? (
                  <button
                    type="button"
                    disabled={fulfillSaving}
                    onClick={() => handleSaveFulfillment(false)}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0052FF] hover:bg-[#003ECC] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    {fulfillSaving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    Save Update
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={fulfillSaving}
                    onClick={() => handleSaveFulfillment(true)}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    {fulfillSaving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    Approve &amp; Send Update
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Profile Name Modal */}
      <AnimatePresence>
        {showProfileEdit && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowProfileEdit(false)}
              className="absolute inset-0 bg-black/55 backdrop-blur-xs"
            />
            <motion.form
              onSubmit={handleSaveName}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-[380px] bg-white dark:bg-[#0B101B] text-[#070B14] dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
            >
              <h3 className="font-display font-bold text-lg">Account settings</h3>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Display Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowProfileEdit(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-slate-500 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#0052FF] text-white text-sm font-semibold cursor-pointer"
                >
                  Save
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Add Fund to Agency Ad Account Modal (min $100, deducted from Wallet Ledger) */}
      <AddAdFundModal
        account={fundModalAccount}
        profile={profile}
        onClose={() => setFundModalAccount(null)}
        onOpenTopUp={(suggested) => onOpenTopUp(suggested)}
        onSuccess={async (msg) => {
          await onRefresh();
          onNotify(msg);
        }}
      />
    </div>
  );
};
