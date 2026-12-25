import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  UserMinus,
  Users,
  Wallet,
  X,
  AlertTriangle,
  KeyRound,
} from 'lucide-react';
import {
  AgencyAdAccount,
  PaymentConfig,
  SupportTicket,
  UserProfile,
  WalletTransaction,
} from '../types';
import { ADMIN_EMAIL } from '../lib/firebase';
import { INR_PER_USD, formatRelativeTime, formatUsd } from '../data/catalog';
import { AdminPaymentPortal } from './AdminPaymentPortal';

type AdminTab = 'deposits' | 'withdrawals' | 'orders' | 'clients' | 'tickets' | 'wallets';

interface AdminCommandCenterProps {
  profile: UserProfile;
  users: UserProfile[];
  adAccounts: AgencyAdAccount[];
  transactions: WalletTransaction[];
  supportTickets: SupportTicket[];
  busyId: string;
  onApproveDeposit: (tx: WalletTransaction) => Promise<void>;
  onRejectDeposit: (tx: WalletTransaction) => Promise<void>;
  onApproveWithdraw: (tx: WalletTransaction) => Promise<void>;
  onRejectWithdraw: (tx: WalletTransaction) => Promise<void>;
  onAccountAction: (
    account: AgencyAdAccount,
    action: 'activate' | 'replace' | 'suspend'
  ) => Promise<void>;
  onUpdateUser: (
    target: UserProfile,
    updates: {
      status?: UserProfile['status'];
      role?: UserProfile['role'];
      addWalletInr?: number;
    }
  ) => Promise<void>;
  onDeleteUser: (target: UserProfile) => Promise<void>;
  onResolveTicket: (ticket: SupportTicket) => Promise<void>;
  onInspectUser: (user: UserProfile) => void;
  onOpenInbox?: (clientUid?: string) => void;
  onCopy: (text: string, key: string) => void;
  copiedId: string;
  paymentConfig?: PaymentConfig;
  onSavePaymentConfig?: (next: {
    trc20Address: string;
    bep20Address: string;
    feePercent: number;
    minDepositUsd: number;
  }) => Promise<void>;
}

const ORDER_STATUS_BADGE: Record<
  AgencyAdAccount['status'],
  { label: string; cls: string }
> = {
  active: {
    label: 'Active',
    cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400',
  },
  pending: {
    label: 'Pending',
    cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400',
  },
  replacement_requested: {
    label: 'Repl. Requested',
    cls: 'bg-blue-50 text-[#0052FF] dark:bg-blue-950/60 dark:text-blue-400',
  },
  replaced: {
    label: 'Replaced',
    cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  },
  suspended: {
    label: 'Suspended',
    cls: 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-400',
  },
};

export const AdminCommandCenter: React.FC<AdminCommandCenterProps> = ({
  profile,
  users,
  adAccounts,
  transactions,
  supportTickets,
  busyId,
  onApproveDeposit,
  onRejectDeposit,
  onApproveWithdraw,
  onRejectWithdraw,
  onAccountAction,
  onUpdateUser,
  onDeleteUser,
  onResolveTicket,
  onInspectUser,
  onOpenInbox,
  onCopy,
  copiedId,
  paymentConfig,
  onSavePaymentConfig,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('deposits');
  const [depositFilter, setDepositFilter] = useState<'pending' | 'all'>('pending');
  const [withdrawFilter, setWithdrawFilter] = useState<'pending' | 'all'>('pending');
  const [orderFilter, setOrderFilter] = useState<
    'action' | 'all' | 'active' | 'suspended'
  >('action');
  const [orderSearch, setOrderSearch] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'user'>('all');
  const [ticketFilter, setTicketFilter] = useState<'open' | 'all'>('open');

  // Modals
  const [deleteTarget, setDeleteTarget] = useState<UserProfile | null>(null);
  const [walletTarget, setWalletTarget] = useState<UserProfile | null>(null);
  const [walletDirection, setWalletDirection] = useState<'credit' | 'debit'>('credit');
  const [walletAmount, setWalletAmount] = useState('50');
  const [walletError, setWalletError] = useState('');

  // Aggregated Metrics
  const deposits = useMemo(
    () => transactions.filter((t) => t.type === 'topup' && t.method !== 'Admin Credit'),
    [transactions]
  );
  const pendingDeposits = useMemo(
    () => deposits.filter((t) => t.status === 'pending'),
    [deposits]
  );
  const pendingDepositVolume = useMemo(
    () => pendingDeposits.reduce((sum, t) => sum + Math.max(0, t.amountUsd), 0),
    [pendingDeposits]
  );

  const withdrawals = useMemo(
    () => transactions.filter((t) => t.type === 'withdraw'),
    [transactions]
  );
  const pendingWithdrawals = useMemo(
    () => withdrawals.filter((t) => t.status === 'pending'),
    [withdrawals]
  );
  const pendingWithdrawVolume = useMemo(
    () => pendingWithdrawals.reduce((sum, t) => sum + Math.abs(t.amountUsd), 0),
    [pendingWithdrawals]
  );

  const actionOrders = useMemo(
    () =>
      adAccounts.filter(
        (a) => a.status === 'pending' || a.status === 'replacement_requested'
      ),
    [adAccounts]
  );

  const openTickets = useMemo(
    () => supportTickets.filter((t) => t.status === 'open'),
    [supportTickets]
  );

  const adminCount = useMemo(
    () => users.filter((u) => u.role === 'admin').length,
    [users]
  );
  const totalWalletPool = useMemo(
    () => users.reduce((sum, u) => sum + (u.walletUsd || 0), 0),
    [users]
  );

  const totalPendingActions =
    pendingDeposits.length +
    pendingWithdrawals.length +
    actionOrders.length +
    openTickets.length;

  // Filtered Lists
  const visibleDeposits = depositFilter === 'pending' ? pendingDeposits : deposits;
  const visibleWithdrawals =
    withdrawFilter === 'pending' ? pendingWithdrawals : withdrawals;

  const visibleOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return adAccounts.filter((acc) => {
      if (
        orderFilter === 'action' &&
        acc.status !== 'pending' &&
        acc.status !== 'replacement_requested'
      ) {
        return false;
      }
      if (orderFilter === 'active' && acc.status !== 'active') return false;
      if (orderFilter === 'suspended' && acc.status !== 'suspended') return false;
      if (!q) return true;
      return (
        acc.accountName.toLowerCase().includes(q) ||
        acc.ownerEmail.toLowerCase().includes(q) ||
        acc.planLabel.toLowerCase().includes(q) ||
        acc.bmIds.some((id) => id.toLowerCase().includes(q)) ||
        acc.externalAccountId.toLowerCase().includes(q)
      );
    });
  }, [adAccounts, orderFilter, orderSearch]);

  const emailCounts = useMemo(() => {
    const counts = new Map<string, number>();
    users.forEach((u) => {
      const key = u.email.trim().toLowerCase();
      if (!key) return;
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return counts;
  }, [users]);

  const duplicateEmailCount = useMemo(() => {
    let extra = 0;
    emailCounts.forEach((count) => {
      if (count > 1) extra += count - 1;
    });
    return extra;
  }, [emailCounts]);

  const isCurrentRootOwner =
    profile.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const visibleClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, clientSearch]);

  const visibleTickets =
    ticketFilter === 'open' ? openTickets : supportTickets;

  const handleConfirmWalletAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletTarget) return;
    setWalletError('');
    const num = Number(walletAmount);
    if (!Number.isFinite(num) || num <= 0) {
      setWalletError('Enter a valid amount greater than $0.');
      return;
    }
    if (walletDirection === 'debit' && num > walletTarget.walletUsd) {
      setWalletError(
        `Cannot deduct more than current balance (${formatUsd(walletTarget.walletUsd)}).`
      );
      return;
    }
    const deltaUsd = walletDirection === 'credit' ? num : -num;
    await onUpdateUser(walletTarget, {
      addWalletInr: Math.round(deltaUsd * INR_PER_USD),
    });
    setWalletTarget(null);
    setWalletAmount('50');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await onDeleteUser(deleteTarget);
    setDeleteTarget(null);
  };

  const tabs: { id: AdminTab; label: string; icon: React.ElementType; count: number; alert?: boolean }[] = [
    {
      id: 'deposits',
      label: 'Deposits',
      icon: ArrowDownLeft,
      count: pendingDeposits.length,
      alert: pendingDeposits.length > 0,
    },
    {
      id: 'withdrawals',
      label: 'Withdrawals',
      icon: ArrowUpRight,
      count: pendingWithdrawals.length,
      alert: pendingWithdrawals.length > 0,
    },
    {
      id: 'orders',
      label: 'Orders & Work',
      icon: ShoppingBag,
      count: actionOrders.length,
      alert: actionOrders.length > 0,
    },
    {
      id: 'clients',
      label: 'Clients & Roles',
      icon: Users,
      count: users.length,
    },
    {
      id: 'tickets',
      label: 'Support Desk',
      icon: MessageSquare,
      count: openTickets.length,
      alert: openTickets.length > 0,
    },
    ...(paymentConfig && onSavePaymentConfig
      ? [
          {
            id: 'wallets' as AdminTab,
            label: 'USDT Addresses',
            icon: KeyRound,
            count: 0,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      {/* Executive Obsidian Command Header */}
      <div className="relative rounded-[24px] sm:rounded-[28px] bg-[#070B14] text-white overflow-hidden border border-slate-800/80 shadow-[0_24px_60px_-24px_rgba(7,11,20,0.5)] p-5 sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-12 w-[320px] h-[220px] rounded-full bg-[#0052FF]/32 blur-[90px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/4 w-[260px] h-[180px] rounded-full bg-[#26A17B]/18 blur-[90px]"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.07] border border-white/15 px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#93C5FD] mb-3">
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin Only · Full Control Desk
            </div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-white">
              Admin Command Center
            </h1>
            <p className="text-xs sm:text-sm text-slate-300/85 mt-1.5 max-w-[580px]">
              Approve client USDT deposits &amp; payouts, fulfill orders &amp; replacements, promote or demote admins, adjust balances, and manage every client account from one desk.
            </p>
          </div>

          <div className="inline-flex items-center gap-3 self-start lg:self-center px-4 py-3 rounded-2xl bg-white/[0.06] border border-white/12 backdrop-blur-md">
            <div
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                totalPendingActions > 0 ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'
              }`}
            />
            <div>
              <div className="font-mono font-bold text-lg leading-none tabular-nums">
                {totalPendingActions}
              </div>
              <div className="text-[11px] text-slate-300/80 mt-0.5 whitespace-nowrap">
                {totalPendingActions === 1 ? 'Pending action' : 'Pending actions'}
              </div>
            </div>
          </div>
        </div>

        {/* 4 Executive KPI Cards */}
        <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-6">
          <button
            type="button"
            onClick={() => setActiveTab('clients')}
            className="text-left rounded-2xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 p-4 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] text-slate-300/80 mb-2">
              <span>Clients</span>
              <Users className="w-3.5 h-3.5 text-[#60A5FA]" />
            </div>
            <div className="font-mono font-bold text-xl sm:text-2xl tabular-nums">
              {users.length}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {adminCount} {adminCount === 1 ? 'admin' : 'admins'} active
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('deposits')}
            className="text-left rounded-2xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 p-4 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] text-slate-300/80 mb-2">
              <span>Pending Deposits</span>
              <ArrowDownLeft className="w-3.5 h-3.5 text-[#34D399]" />
            </div>
            <div className="font-mono font-bold text-xl sm:text-2xl tabular-nums">
              {formatUsd(pendingDepositVolume)}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {pendingDeposits.length} awaiting review
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className="text-left rounded-2xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 p-4 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] text-slate-300/80 mb-2">
              <span>Work Queue</span>
              <ShoppingBag className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="font-mono font-bold text-xl sm:text-2xl tabular-nums">
              {actionOrders.length}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {adAccounts.length} total client orders
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('withdrawals')}
            className="text-left rounded-2xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 p-4 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] text-slate-300/80 mb-2">
              <span>Client Balances</span>
              <Wallet className="w-3.5 h-3.5 text-[#93C5FD]" />
            </div>
            <div className="font-mono font-bold text-xl sm:text-2xl tabular-nums truncate">
              {formatUsd(totalWalletPool)}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {formatUsd(pendingWithdrawVolume)} payout req.
            </div>
          </button>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        <div className="inline-flex items-center gap-1 p-1.5 rounded-2xl bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 whitespace-nowrap shadow-xs">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#070B14] dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="adminDeskTabBg"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-[#070B14] dark:bg-[#0052FF]"
                  />
                )}
                <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" />
                <span className="relative z-10">{tab.label}</span>
                {tab.count > 0 && (
                  <span
                    className={`relative z-10 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold leading-none ${
                      active
                        ? 'bg-white/20 text-white'
                        : tab.alert
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ================= TAB: DEPOSITS ================= */}
      {activeTab === 'deposits' && (
        <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-lg">Client USDT Deposits</h2>
              <p className="text-xs text-slate-500">
                Verify on-chain hash before approving. Approving immediately credits the client&apos;s wallet.
              </p>
            </div>
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
              {(['pending', 'all'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setDepositFilter(f)}
                  className={`px-3 py-1.5 rounded-lg capitalize cursor-pointer transition-colors ${
                    depositFilter === f
                      ? 'bg-white dark:bg-slate-700 text-[#070B14] dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  {f === 'pending' ? `Pending (${pendingDeposits.length})` : `All (${deposits.length})`}
                </button>
              ))}
            </div>
          </div>

          {visibleDeposits.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2.5" />
              No {depositFilter === 'pending' ? 'pending' : ''} deposits right now.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleDeposits.map((tx) => (
                <div
                  key={tx.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-base text-[#070B14] dark:text-white tabular-nums">
                        +{formatUsd(tx.amountUsd)}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-[10.5px] font-bold">
                        {tx.network || 'USDT'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold capitalize ${
                          tx.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                            : tx.status === 'pending'
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                              : 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-400'
                        }`}
                      >
                        {tx.status}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {tx.referenceId}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                      {tx.ownerEmail}
                      <span className="mx-2 text-slate-300 dark:text-slate-600">·</span>
                      <span className="text-slate-400 font-normal">
                        {formatRelativeTime(tx.createdAt)}
                      </span>
                    </div>
                    {tx.txHash && (
                      <div className="inline-flex items-center gap-1.5 max-w-full px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        <span className="truncate max-w-[240px] sm:max-w-[360px]">
                          TX: {tx.txHash}
                        </span>
                        <button
                          type="button"
                          onClick={() => onCopy(tx.txHash || '', `tx-${tx.id}`)}
                          className="text-slate-400 hover:text-[#0052FF] cursor-pointer shrink-0"
                          title="Copy hash"
                        >
                          {copiedId === `tx-${tx.id}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  {tx.status === 'pending' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === tx.id}
                        onClick={() => onApproveDeposit(tx)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        {busyId === tx.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        Approve &amp; Credit
                      </button>
                      <button
                        type="button"
                        disabled={busyId === tx.id}
                        onClick={() => onRejectDeposit(tx)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB: WITHDRAWALS ================= */}
      {activeTab === 'withdrawals' && (
        <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-lg">Client Withdrawal Requests</h2>
              <p className="text-xs text-slate-500">
                Send USDT to the client address then mark Paid. Rejecting refunds their wallet automatically.
              </p>
            </div>
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
              {(['pending', 'all'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setWithdrawFilter(f)}
                  className={`px-3 py-1.5 rounded-lg capitalize cursor-pointer transition-colors ${
                    withdrawFilter === f
                      ? 'bg-white dark:bg-slate-700 text-[#070B14] dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  {f === 'pending'
                    ? `Pending (${pendingWithdrawals.length})`
                    : `All (${withdrawals.length})`}
                </button>
              ))}
            </div>
          </div>

          {visibleWithdrawals.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2.5" />
              No {withdrawFilter === 'pending' ? 'pending' : ''} withdrawals right now.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleWithdrawals.map((tx) => (
                <div
                  key={tx.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-base text-[#070B14] dark:text-white tabular-nums">
                        {formatUsd(Math.abs(tx.amountUsd))}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-[#0052FF] dark:text-blue-400 text-[10.5px] font-bold">
                        {tx.network || 'USDT'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold capitalize ${
                          tx.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                            : tx.status === 'pending'
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                              : 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-400'
                        }`}
                      >
                        {tx.status === 'completed' ? 'Paid' : tx.status}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {tx.referenceId}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                      {tx.ownerEmail}
                      <span className="mx-2 text-slate-300 dark:text-slate-600">·</span>
                      <span className="text-slate-400 font-normal">
                        {formatRelativeTime(tx.createdAt)}
                      </span>
                    </div>
                    {tx.toAddress && (
                      <div className="inline-flex items-center gap-1.5 max-w-full px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        <span className="truncate max-w-[240px] sm:max-w-[360px]">
                          To: {tx.toAddress}
                        </span>
                        <button
                          type="button"
                          onClick={() => onCopy(tx.toAddress || '', `wd-${tx.id}`)}
                          className="text-slate-400 hover:text-[#0052FF] cursor-pointer shrink-0"
                          title="Copy address"
                        >
                          {copiedId === `wd-${tx.id}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  {tx.status === 'pending' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === tx.id}
                        onClick={() => onApproveWithdraw(tx)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0052FF] hover:bg-[#003ECC] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        {busyId === tx.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        Mark Paid
                      </button>
                      <button
                        type="button"
                        disabled={busyId === tx.id}
                        onClick={() => onRejectWithdraw(tx)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        Reject &amp; Refund
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB: ORDERS & WORK ================= */}
      {activeTab === 'orders' && (
        <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-lg">All Client Orders &amp; Work Queue</h2>
              <p className="text-xs text-slate-500">
                Activate pending accounts, issue replacements, or suspend accounts across all clients.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
                {(
                  [
                    { id: 'action', label: `Needs Action (${actionOrders.length})` },
                    { id: 'all', label: 'All' },
                    { id: 'active', label: 'Active' },
                    { id: 'suspended', label: 'Suspended' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setOrderFilter(f.id)}
                    className={`px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                      orderFilter === f.id
                        ? 'bg-white dark:bg-slate-700 text-[#070B14] dark:text-white shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search order, email, BM..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:border-[#0052FF] w-52"
                />
              </div>
            </div>
          </div>

          {visibleOrders.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              <Clock className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              No orders match this filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleOrders.map((acc) => {
                const st = ORDER_STATUS_BADGE[acc.status];
                return (
                  <div
                    key={acc.id}
                    className="p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display font-bold text-sm sm:text-base text-[#070B14] dark:text-white">
                          {acc.accountName}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${st.cls}`}>
                          {st.label}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10.5px] font-medium">
                          {acc.planLabel}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {acc.ownerEmail}
                        </span>
                        <span>·</span>
                        <span>{acc.niche}</span>
                        <span>·</span>
                        <span>{acc.currency}</span>
                        <span>·</span>
                        <span className="font-mono">{acc.replacementsRemaining} repl. left</span>
                        <span>·</span>
                        <span>{formatRelativeTime(acc.createdAt)}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {acc.bmIds.map((bm) => (
                          <button
                            key={bm}
                            type="button"
                            onClick={() => onCopy(bm, `bm-${acc.id}-${bm}`)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F4F7FC] dark:bg-slate-800 font-mono text-[11px] text-slate-600 dark:text-slate-300 hover:text-[#0052FF] cursor-pointer"
                          >
                            <span>BM: {bm}</span>
                            {copiedId === `bm-${acc.id}-${bm}` ? (
                              <Check className="w-3 h-3 text-emerald-500" />
                            ) : (
                              <Copy className="w-3 h-3 text-slate-400" />
                            )}
                          </button>
                        ))}
                        {acc.externalAccountId && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50/70 dark:bg-emerald-950/40 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                            ID: {acc.externalAccountId}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {acc.status === 'pending' && (
                        <button
                          type="button"
                          disabled={busyId === acc.id}
                          onClick={() => onAccountAction(acc, 'activate')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                        >
                          {busyId === acc.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          Activate
                        </button>
                      )}
                      {(acc.status === 'replacement_requested' ||
                        acc.status === 'active') &&
                        acc.replacementsRemaining > 0 && (
                          <button
                            type="button"
                            disabled={busyId === acc.id}
                            onClick={() => onAccountAction(acc, 'replace')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0052FF] hover:bg-[#003ECC] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Issue Replacement
                          </button>
                        )}
                      {acc.status !== 'suspended' && (
                        <button
                          type="button"
                          disabled={busyId === acc.id}
                          onClick={() => onAccountAction(acc, 'suspend')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold cursor-pointer disabled:opacity-60"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          Suspend
                        </button>
                      )}
                      {acc.status === 'suspended' && (
                        <button
                          type="button"
                          disabled={busyId === acc.id}
                          onClick={() => onAccountAction(acc, 'activate')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                        >
                          Reactivate
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB: CLIENTS & ROLES ================= */}
      {activeTab === 'clients' && (
        <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-lg">Clients, Roles &amp; Permissions</h2>
              <p className="text-xs text-slate-500">
                Promote any user to Admin, demote Admins back to User, adjust USDT balance, suspend, or delete users.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
                {(['all', 'admin', 'user'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`px-3 py-1.5 rounded-lg capitalize cursor-pointer transition-colors ${
                      roleFilter === r
                        ? 'bg-white dark:bg-slate-700 text-[#070B14] dark:text-white shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    {r === 'all' ? 'All' : `${r}s`}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="Search name or email..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:border-[#0052FF] w-52"
                />
              </div>
            </div>
          </div>

          {duplicateEmailCount > 0 && (
            <div className="px-5 py-3 bg-amber-50/90 dark:bg-amber-950/35 border-b border-amber-200/80 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-200 flex flex-wrap items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                <strong>{duplicateEmailCount} duplicate profile{duplicateEmailCount > 1 ? 's' : ''}</strong>{' '}
                found sharing the same email (created under older login UIDs). Your active login is marked{' '}
                <strong>You</strong> — keep the profile with your real wallet/orders and use the trash icon to remove unused duplicates.
              </span>
            </div>
          )}

          <div className="overflow-x-auto pb-16">
            <table className="w-full text-left text-sm min-w-[780px]">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-semibold">Client</th>
                  <th className="py-3 px-4 font-semibold">Role</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Wallet</th>
                  <th className="py-3 px-4 font-semibold text-right">Orders</th>
                  <th className="py-3 px-4 font-semibold text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleClients.map((u) => {
                  const isSelf = u.uid === profile.uid;
                  const isOwner =
                    u.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
                  const isDuplicate =
                    (emailCounts.get(u.email.trim().toLowerCase()) || 0) > 1;
                  const rowBusy = busyId === u.uid;

                  return (
                    <tr
                      key={u.uid}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => onInspectUser(u)}
                          className="flex items-center gap-3 text-left cursor-pointer group"
                        >
                          <div
                            className={`w-9 h-9 rounded-full font-bold text-xs flex items-center justify-center shrink-0 ${
                              u.role === 'admin'
                                ? 'bg-[#070B14] dark:bg-[#0052FF] text-white'
                                : 'bg-[#EEF4FF] dark:bg-[#0052FF]/20 text-[#0052FF] dark:text-blue-300'
                            }`}
                          >
                            {u.displayName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-sm group-hover:text-[#0052FF] dark:group-hover:text-blue-400 transition-colors flex flex-wrap items-center gap-1.5">
                              <span>{u.displayName}</span>
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/70 text-[#0052FF] dark:text-blue-300 text-[9.5px] font-bold uppercase tracking-wide">
                                  You
                                </span>
                              )}
                              {isOwner && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 text-[9.5px] font-bold uppercase tracking-wide">
                                  Owner
                                </span>
                              )}
                              {isDuplicate && !isSelf && (
                                <span className="px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300 text-[9.5px] font-bold uppercase tracking-wide">
                                  Duplicate
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500">
                              {u.email}
                              {isDuplicate && (
                                <span className="ml-1.5 font-mono text-[10.5px] text-slate-400 dark:text-slate-400">
                                  · UID {u.uid.slice(0, 8)}…
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold capitalize ${
                            u.role === 'admin'
                              ? 'bg-[#070B14] text-white dark:bg-[#0052FF]'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {u.role === 'admin' && <Crown className="w-3 h-3 text-amber-400" />}
                          {u.role}
                        </span>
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

                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">
                        {formatUsd(u.walletUsd)}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {u.accountsIssued}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => {
                              setWalletTarget(u);
                              setWalletDirection('credit');
                              setWalletAmount('50');
                              setWalletError('');
                            }}
                            title="Adjust USDT balance"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0052FF] hover:text-[#0052FF] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <Wallet className="w-3 h-3" />
                            ± USDT
                          </button>

                          {!isOwner && !isSelf && (
                            <>
                              <button
                                type="button"
                                disabled={rowBusy}
                                onClick={() =>
                                  onUpdateUser(u, {
                                    role: u.role === 'admin' ? 'user' : 'admin',
                                  })
                                }
                                title={
                                  u.role === 'admin' ? 'Demote to User' : 'Promote to Admin'
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer disabled:opacity-50 transition-colors ${
                                  u.role === 'admin'
                                    ? 'border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                    : 'bg-[#070B14] dark:bg-[#0052FF] text-white hover:bg-[#0052FF]'
                                }`}
                              >
                                {u.role === 'admin' ? (
                                  <>
                                    <UserMinus className="w-3 h-3" />
                                    Make User
                                  </>
                                ) : (
                                  <>
                                    <Crown className="w-3 h-3" />
                                    Make Admin
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                disabled={rowBusy}
                                onClick={() =>
                                  onUpdateUser(u, {
                                    status:
                                      u.status === 'active' ? 'suspended' : 'active',
                                  })
                                }
                                title={
                                  u.status === 'active' ? 'Suspend User' : 'Reactivate User'
                                }
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-400 hover:text-amber-600 cursor-pointer disabled:opacity-50"
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                disabled={rowBusy}
                                onClick={() => setDeleteTarget(u)}
                                title="Delete User"
                                className="p-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          {isOwner && !isSelf && isCurrentRootOwner && (
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => setDeleteTarget(u)}
                              title="Delete duplicate owner profile"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remove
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
      )}

      {/* ================= TAB: SUPPORT TICKETS ================= */}
      {activeTab === 'tickets' && (
        <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-lg">Client Support Tickets</h2>
              <p className="text-xs text-slate-500">
                Review and resolve incoming client questions and issues.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenInbox && (
                <button
                  type="button"
                  onClick={() => onOpenInbox()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0052FF] hover:bg-[#0044D4] text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Open Live Inbox
                </button>
              )}
              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
                {(['open', 'all'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setTicketFilter(f)}
                    className={`px-3 py-1.5 rounded-lg capitalize cursor-pointer transition-colors ${
                      ticketFilter === f
                        ? 'bg-white dark:bg-slate-700 text-[#070B14] dark:text-white shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    {f === 'open' ? `Open (${openTickets.length})` : `All (${supportTickets.length})`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {visibleTickets.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2.5" />
              All caught up — no {ticketFilter === 'open' ? 'open' : ''} support tickets.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleTickets.map((tkt) => (
                <div
                  key={tkt.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-bold text-sm sm:text-base">
                        {tkt.subject}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold capitalize ${
                          tkt.status === 'open'
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                        }`}
                      >
                        {tkt.status}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                      {tkt.message}
                    </p>
                    <div className="text-xs text-slate-400">
                      {tkt.email} · {formatRelativeTime(tkt.createdAt)}
                    </div>
                  </div>
                  {tkt.status === 'open' && (
                    <button
                      type="button"
                      disabled={busyId === tkt.id}
                      onClick={() => onResolveTicket(tkt)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark Resolved
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB: USDT ADDRESSES PORTAL ================= */}
      {activeTab === 'wallets' && paymentConfig && onSavePaymentConfig && (
        <AdminPaymentPortal
          paymentConfig={paymentConfig}
          saving={busyId === 'payment-config'}
          onSave={onSavePaymentConfig}
          onCopy={onCopy}
          copiedId={copiedId}
        />
      )}

      {/* Custom Wallet Credit / Debit Modal */}
      <AnimatePresence>
        {walletTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setWalletTarget(null)}
              className="absolute inset-0 bg-black/55 backdrop-blur-xs"
            />
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              onSubmit={handleConfirmWalletAdjust}
              className="relative z-10 w-full max-w-[400px] bg-white dark:bg-[#0B101B] text-[#070B14] dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-display font-bold text-lg">Adjust Wallet Balance</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {walletTarget.displayName} · Current:{' '}
                    <span className="font-mono font-semibold text-[#070B14] dark:text-white">
                      {formatUsd(walletTarget.walletUsd)}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setWalletTarget(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setWalletDirection('credit');
                    setWalletError('');
                  }}
                  className={`py-2 rounded-lg cursor-pointer transition-colors ${
                    walletDirection === 'credit'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-[#070B14] dark:hover:text-white'
                  }`}
                >
                  + Add USDT
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWalletDirection('debit');
                    setWalletError('');
                  }}
                  className={`py-2 rounded-lg cursor-pointer transition-colors ${
                    walletDirection === 'debit'
                      ? 'bg-red-600 text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-[#070B14] dark:hover:text-white'
                  }`}
                >
                  − Deduct USDT
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Amount (USDT)</label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={walletAmount}
                  onChange={(e) => setWalletAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-sm focus:outline-none focus:border-[#0052FF]"
                />
                <div className="flex items-center gap-1.5 mt-2">
                  {['20', '50', '100', '250', '500'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setWalletAmount(preset)}
                      className="flex-1 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-[#EEF4FF] dark:hover:bg-[#0052FF]/20 hover:text-[#0052FF] dark:hover:text-blue-300 text-[11px] font-mono font-semibold cursor-pointer transition-colors"
                    >
                      ${preset}
                    </button>
                  ))}
                </div>
              </div>

              {walletError && (
                <div className="text-xs text-red-600 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-xl px-3 py-2">
                  {walletError}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setWalletTarget(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === walletTarget.uid}
                  className={`flex-1 py-2.5 rounded-xl text-white text-xs font-semibold cursor-pointer disabled:opacity-60 ${
                    walletDirection === 'credit'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {walletDirection === 'credit' ? 'Credit Balance' : 'Deduct Balance'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Delete User Confirmation Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteTarget(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="relative z-10 w-full max-w-[400px] bg-white dark:bg-[#0B101B] text-[#070B14] dark:text-slate-100 border border-red-200 dark:border-red-900/60 rounded-2xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-lg">Delete user account?</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    This permanently deletes <strong className="text-[#070B14] dark:text-white">{deleteTarget.displayName}</strong> ({deleteTarget.email}) from the BYOX client directory and revokes any admin privileges.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busyId === deleteTarget.uid}
                  onClick={handleConfirmDelete}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {busyId === deleteTarget.uid ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  Delete Permanently
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
