import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { ADMIN_EMAIL, auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  ActivityCategory,
  ActivityLog,
  AdAccountStatus,
  AgencyAdAccount,
  ChatAttachment,
  CurrencyType,
  ListingStatus,
  PlatformType,
  SellListing,
  SupportChat,
  SupportChatMessage,
  SupportChatStatus,
  SupportTicket,
  TicketStatus,
  UserProfile,
  UserRole,
  UserStatus,
  WalletTransaction,
} from '../types';
import { INR_PER_USD } from '../data/catalog';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`;
}

function toDate(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  return null;
}

function clip(str: string, max: number): string {
  return str.trim().slice(0, max);
}

function mapUser(data: Record<string, unknown>, id: string): UserProfile {
  return {
    uid: String(data.uid || id),
    displayName: String(data.displayName || 'User'),
    email: String(data.email || ''),
    role: data.role === 'admin' ? 'admin' : 'user',
    status: data.status === 'suspended' ? 'suspended' : 'active',
    walletInr: Number(data.walletInr || 0),
    walletUsd: Number(data.walletUsd || 0),
    accountsIssued: Number(data.accountsIssued || 0),
    createdAt: toDate(data.createdAt),
    lastLoginAt: toDate(data.lastLoginAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapAdAccount(data: Record<string, unknown>, id: string): AgencyAdAccount {
  return {
    id: String(data.id || id),
    ownerId: String(data.ownerId || ''),
    ownerEmail: String(data.ownerEmail || ''),
    clientName: String(data.clientName || ''),
    accountName: String(data.accountName || ''),
    platform: (data.platform as PlatformType) || 'Meta',
    niche: String(data.niche || ''),
    currency: (data.currency as CurrencyType) || 'USD',
    timezone: String(data.timezone || 'Asia/Kolkata'),
    bmIds: Array.isArray(data.bmIds) ? data.bmIds.map(String) : [],
    status: (data.status as AdAccountStatus) || 'pending',
    replacementsRemaining: Number(data.replacementsRemaining ?? 3),
    priceInr: Number(data.priceInr || 5000),
    externalAccountId: String(data.externalAccountId || ''),
    planLabel: String(data.planLabel || 'Meta Agency Ad Account'),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapTransaction(data: Record<string, unknown>, id: string): WalletTransaction {
  return {
    id: String(data.id || id),
    ownerId: String(data.ownerId || ''),
    ownerEmail: String(data.ownerEmail || ''),
    type: (data.type as WalletTransaction['type']) || 'topup',
    amountInr: Number(data.amountInr || 0),
    amountUsd: Number(data.amountUsd || 0),
    feeAmount: Number(data.feeAmount || 0),
    method: String(data.method || ''),
    description: String(data.description || ''),
    status: (data.status as WalletTransaction['status']) || 'completed',
    referenceId: String(data.referenceId || ''),
    txHash: data.txHash ? String(data.txHash) : undefined,
    toAddress: data.toAddress ? String(data.toAddress) : undefined,
    network: data.network === 'TRC20' || data.network === 'BEP20' ? data.network : undefined,
    createdAt: toDate(data.createdAt),
  };
}

function mapActivityLog(data: Record<string, unknown>, id: string): ActivityLog {
  return {
    id: String(data.id || id),
    actorId: String(data.actorId || ''),
    actorEmail: String(data.actorEmail || ''),
    actorName: String(data.actorName || ''),
    action: String(data.action || ''),
    category: (data.category as ActivityCategory) || 'account',
    target: String(data.target || ''),
    details: String(data.details || ''),
    createdAt: toDate(data.createdAt),
  };
}

function mapSellListing(data: Record<string, unknown>, id: string): SellListing {
  return {
    id: String(data.id || id),
    ownerId: String(data.ownerId || ''),
    ownerEmail: String(data.ownerEmail || ''),
    platform: (data.platform as PlatformType) || 'Meta',
    accountTitle: String(data.accountTitle || ''),
    monthlySpendLimit: String(data.monthlySpendLimit || ''),
    askingPriceUsd: Number(data.askingPriceUsd || 0),
    bmAge: String(data.bmAge || ''),
    notes: String(data.notes || ''),
    status: (data.status as ListingStatus) || 'review',
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapSupportTicket(data: Record<string, unknown>, id: string): SupportTicket {
  return {
    id: String(data.id || id),
    ownerId: String(data.ownerId || ''),
    email: String(data.email || ''),
    subject: String(data.subject || ''),
    message: String(data.message || ''),
    status: (data.status as TicketStatus) || 'open',
    createdAt: toDate(data.createdAt),
  };
}

export function isVerifiedAdminEmail(user: User | null): boolean {
  return Boolean(
    user && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() && user.emailVerified
  );
}

export async function logActivity(params: {
  actorId: string;
  actorEmail: string;
  actorName: string;
  action: string;
  category: ActivityCategory;
  target: string;
  details: string;
}): Promise<void> {
  const id = makeId('log');
  const path = `activityLogs/${id}`;
  try {
    await setDoc(doc(db, 'activityLogs', id), {
      id,
      actorId: params.actorId,
      actorEmail: clip(params.actorEmail || 'user@byox.io', 160),
      actorName: clip(params.actorName || 'BYOX Member', 80),
      action: clip(params.action, 100),
      category: params.category,
      target: clip(params.target || 'Workspace', 120),
      details: clip(params.details || '', 240),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

const inFlightProfiles = new Map<string, Promise<UserProfile>>();

export function ensureUserProfile(
  authUser: User,
  displayNameOverride?: string,
  isNewSignup = false
): Promise<UserProfile> {
  const existingPromise = inFlightProfiles.get(authUser.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const work = (async (): Promise<UserProfile> => {
    const ref = doc(db, 'users', authUser.uid);
    const shouldBeAdmin = isVerifiedAdminEmail(authUser);
    const safeEmail = clip(authUser.email || `${authUser.uid}@byox.local`, 160);
    const fallbackName = clip(
      displayNameOverride || authUser.displayName || authUser.email?.split('@')[0] || 'BYOX Member',
      80
    );

    let snap;
    try {
      snap = await getDoc(ref);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${authUser.uid}`);
    }

    if (snap.exists()) {
      const existing = mapUser(snap.data() as Record<string, unknown>, snap.id);
      const nextName = clip(displayNameOverride || existing.displayName || fallbackName, 80);
      try {
        await updateDoc(ref, {
          displayName: nextName,
          ...(shouldBeAdmin && existing.role !== 'admin' ? { role: 'admin' } : {}),
          lastLoginAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${authUser.uid}`);
      }

      logActivity({
        actorId: authUser.uid,
        actorEmail: existing.email || safeEmail,
        actorName: nextName,
        action: 'Signed in to BYOX',
        category: 'auth',
        target: 'Dashboard session',
        details: `Authenticated via ${authUser.providerData[0]?.providerId || 'email'}`,
      }).catch((err) => console.warn('Activity log skipped:', err));

      return { ...existing, displayName: nextName, role: shouldBeAdmin ? 'admin' : existing.role };
    }

    const role: UserRole = shouldBeAdmin ? 'admin' : 'user';
    try {
      await setDoc(ref, {
        uid: authUser.uid,
        displayName: fallbackName,
        email: safeEmail,
        role,
        status: 'active',
        walletInr: 0,
        walletUsd: 0,
        accountsIssued: 0,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${authUser.uid}`);
    }

    logActivity({
      actorId: authUser.uid,
      actorEmail: safeEmail,
      actorName: fallbackName,
      action: isNewSignup ? 'Created BYOX account' : 'First login & workspace created',
      category: 'auth',
      target: safeEmail,
      details: `Role assigned: ${role}`,
    }).catch((err) => console.warn('Activity log skipped:', err));

    return {
      uid: authUser.uid,
      displayName: fallbackName,
      email: safeEmail,
      role,
      status: 'active',
      walletInr: 0,
      walletUsd: 0,
      accountsIssued: 0,
      createdAt: new Date(),
      lastLoginAt: new Date(),
      updatedAt: new Date(),
    };
  })().finally(() => {
    inFlightProfiles.delete(authUser.uid);
  });

  inFlightProfiles.set(authUser.uid, work);
  return work;
}

export async function fetchWorkspaceData(profile: UserProfile): Promise<{
  adAccounts: AgencyAdAccount[];
  transactions: WalletTransaction[];
  activityLogs: ActivityLog[];
  sellListings: SellListing[];
  supportTickets: SupportTicket[];
  users: UserProfile[];
}> {
  const isAdmin = profile.role === 'admin';

  try {
    const accountsQ = isAdmin
      ? query(collection(db, 'adAccounts'), orderBy('createdAt', 'desc'), limit(100))
      : query(
          collection(db, 'adAccounts'),
          where('ownerId', '==', profile.uid),
          orderBy('createdAt', 'desc'),
          limit(100)
        );

    const txQ = isAdmin
      ? query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(100))
      : query(
          collection(db, 'transactions'),
          where('ownerId', '==', profile.uid),
          orderBy('createdAt', 'desc'),
          limit(100)
        );

    const logsQ = isAdmin
      ? query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'), limit(120))
      : query(
          collection(db, 'activityLogs'),
          where('actorId', '==', profile.uid),
          orderBy('createdAt', 'desc'),
          limit(60)
        );

    const listingsQ = isAdmin
      ? query(collection(db, 'sellListings'), orderBy('createdAt', 'desc'), limit(60))
      : query(
          collection(db, 'sellListings'),
          where('ownerId', '==', profile.uid),
          orderBy('createdAt', 'desc'),
          limit(40)
        );

    const ticketsQ = isAdmin
      ? query(collection(db, 'supportTickets'), orderBy('createdAt', 'desc'), limit(60))
      : query(
          collection(db, 'supportTickets'),
          where('ownerId', '==', profile.uid),
          orderBy('createdAt', 'desc'),
          limit(40)
        );

    const [accountsSnap, txSnap, logsSnap, listingsSnap, ticketsSnap, usersSnap] = await Promise.all([
      getDocs(accountsQ).catch(() =>
        isAdmin
          ? getDocs(query(collection(db, 'adAccounts'), limit(100)))
          : getDocs(query(collection(db, 'adAccounts'), where('ownerId', '==', profile.uid), limit(100)))
      ),
      getDocs(txQ).catch(() =>
        isAdmin
          ? getDocs(query(collection(db, 'transactions'), limit(100)))
          : getDocs(query(collection(db, 'transactions'), where('ownerId', '==', profile.uid), limit(100)))
      ),
      getDocs(logsQ).catch(() =>
        isAdmin
          ? getDocs(query(collection(db, 'activityLogs'), limit(120)))
          : getDocs(query(collection(db, 'activityLogs'), where('actorId', '==', profile.uid), limit(60)))
      ),
      getDocs(listingsQ).catch(() =>
        isAdmin
          ? getDocs(query(collection(db, 'sellListings'), limit(60)))
          : getDocs(query(collection(db, 'sellListings'), where('ownerId', '==', profile.uid), limit(40)))
      ),
      getDocs(ticketsQ).catch(() =>
        isAdmin
          ? getDocs(query(collection(db, 'supportTickets'), limit(60)))
          : getDocs(query(collection(db, 'supportTickets'), where('ownerId', '==', profile.uid), limit(40)))
      ),
      isAdmin ? getDocs(query(collection(db, 'users'), limit(100))) : Promise.resolve(null),
    ]);

    const sortByDateDesc = <T extends { createdAt: Date | null }>(list: T[]) =>
      list.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));

    return {
      adAccounts: sortByDateDesc(
        accountsSnap.docs.map((d) => mapAdAccount(d.data() as Record<string, unknown>, d.id))
      ),
      transactions: sortByDateDesc(
        txSnap.docs.map((d) => mapTransaction(d.data() as Record<string, unknown>, d.id))
      ),
      activityLogs: sortByDateDesc(
        logsSnap.docs.map((d) => mapActivityLog(d.data() as Record<string, unknown>, d.id))
      ),
      sellListings: sortByDateDesc(
        listingsSnap.docs.map((d) => mapSellListing(d.data() as Record<string, unknown>, d.id))
      ),
      supportTickets: sortByDateDesc(
        ticketsSnap.docs.map((d) => mapSupportTicket(d.data() as Record<string, unknown>, d.id))
      ),
      users: usersSnap
        ? sortByDateDesc(usersSnap.docs.map((d) => mapUser(d.data() as Record<string, unknown>, d.id)))
        : [profile],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'workspace');
  }
}

export async function submitUsdtDeposit(params: {
  profile: UserProfile;
  amountUsd: number;
  network: 'TRC20' | 'BEP20';
  feePercent: number;
  txHash: string;
}): Promise<{ referenceId: string; txId: string; netUsd: number; feeUsd: number }> {
  const { profile, amountUsd, network, feePercent, txHash } = params;
  const cleanAmountUsd = Number(amountUsd.toFixed(2));
  const feeUsd = Number(((cleanAmountUsd * feePercent) / 100).toFixed(2));
  const netUsd = Number(Math.max(0, cleanAmountUsd - feeUsd).toFixed(2));
  const netInr = Math.round(netUsd * INR_PER_USD);
  const cleanHash = clip(txHash, 100);

  const txId = makeId('tx');
  const referenceId = `BYOX-${network}-${txId.slice(-6).toUpperCase()}`;
  const logId = makeId('log');
  const batch = writeBatch(db);

  batch.set(doc(db, 'transactions', txId), {
    id: txId,
    ownerId: profile.uid,
    ownerEmail: profile.email,
    type: 'topup',
    amountInr: netInr,
    amountUsd: netUsd,
    feeAmount: feeUsd,
    method: `USDT (${network})`,
    description: clip(
      `USDT ${network} deposit $${cleanAmountUsd} (${feePercent}% fee · net $${netUsd})`,
      200
    ),
    status: 'pending',
    referenceId,
    txHash: cleanHash,
    network,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'activityLogs', logId), {
    id: logId,
    actorId: profile.uid,
    actorEmail: profile.email,
    actorName: profile.displayName,
    action: `Submitted USDT ${network} deposit`,
    category: 'wallet',
    target: `$${cleanAmountUsd} (${referenceId})`,
    details: clip(`TxID: ${cleanHash.slice(0, 28)}... · Net credit $${netUsd}`, 240),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { referenceId, txId, netUsd, feeUsd };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `transactions/${txId}`);
  }
}

export async function adminApproveDeposit(
  admin: UserProfile,
  tx: WalletTransaction,
  targetUser: UserProfile | undefined
): Promise<void> {
  const batch = writeBatch(db);
  const userRef = doc(db, 'users', tx.ownerId);

  let currentUsd = targetUser?.walletUsd ?? 0;
  let currentInr = targetUser?.walletInr ?? 0;

  if (!targetUser) {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const data = userSnap.data() as Record<string, unknown>;
      currentUsd = Number(data.walletUsd || 0);
      currentInr = Number(data.walletInr || 0);
    }
  }

  const nextUsd = Number((currentUsd + Math.max(0, tx.amountUsd)).toFixed(2));
  const nextInr = Math.max(0, Math.round(currentInr + Math.max(0, tx.amountInr)));

  batch.update(doc(db, 'transactions', tx.id), {
    status: 'completed',
    description: clip(`${tx.description} · Verified`, 200),
  });

  batch.update(userRef, {
    walletUsd: nextUsd,
    walletInr: nextInr,
    updatedAt: serverTimestamp(),
  });

  const logId = makeId('log');
  batch.set(doc(db, 'activityLogs', logId), {
    id: logId,
    actorId: admin.uid,
    actorEmail: admin.email,
    actorName: admin.displayName,
    action: 'Approved USDT deposit',
    category: 'admin',
    target: `${tx.referenceId} · $${tx.amountUsd.toFixed(2)}`,
    details: clip(`Credited ${tx.ownerEmail} (${tx.network || 'USDT'})`, 240),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `transactions/${tx.id}`);
  }
}

export async function adminRejectDeposit(
  admin: UserProfile,
  tx: WalletTransaction
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'transactions', tx.id), {
    status: 'rejected',
    description: clip(`${tx.description} · Rejected`, 200),
  });

  const logId = makeId('log');
  batch.set(doc(db, 'activityLogs', logId), {
    id: logId,
    actorId: admin.uid,
    actorEmail: admin.email,
    actorName: admin.displayName,
    action: 'Rejected USDT deposit',
    category: 'admin',
    target: `${tx.referenceId} · $${tx.amountUsd.toFixed(2)}`,
    details: clip(`Rejected TxID for ${tx.ownerEmail}`, 240),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `transactions/${tx.id}`);
  }
}

export async function submitUsdtWithdraw(params: {
  profile: UserProfile;
  amountUsd: number;
  network: 'TRC20' | 'BEP20';
  toAddress: string;
}): Promise<{ referenceId: string; txId: string; newWalletUsd: number; newWalletInr: number }> {
  const { profile, amountUsd, network, toAddress } = params;
  const cleanAmountUsd = Number(Math.max(0, amountUsd).toFixed(2));
  const cleanInr = Math.round(cleanAmountUsd * INR_PER_USD);
  const cleanAddress = clip(toAddress, 100);

  if (cleanAmountUsd < 10) {
    throw new Error('Minimum withdrawal is $10 USDT.');
  }
  if (cleanAmountUsd > profile.walletUsd) {
    throw new Error('Insufficient USDT balance.');
  }
  if (cleanAddress.length < 18) {
    throw new Error('Please enter a valid USDT wallet address.');
  }

  const newWalletUsd = Number(Math.max(0, profile.walletUsd - cleanAmountUsd).toFixed(2));
  const newWalletInr = Math.max(0, Math.round(profile.walletInr - cleanInr));

  const txId = makeId('tx');
  const referenceId = `WDR-${network}-${txId.slice(-6).toUpperCase()}`;
  const logId = makeId('log');
  const batch = writeBatch(db);

  batch.update(doc(db, 'users', profile.uid), {
    walletUsd: newWalletUsd,
    walletInr: newWalletInr,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'transactions', txId), {
    id: txId,
    ownerId: profile.uid,
    ownerEmail: profile.email,
    type: 'withdraw',
    amountInr: -cleanInr,
    amountUsd: -cleanAmountUsd,
    feeAmount: 0,
    method: `USDT (${network})`,
    description: clip(`USDT ${network} withdrawal to ${cleanAddress.slice(0, 12)}…`, 200),
    status: 'pending',
    referenceId,
    toAddress: cleanAddress,
    network,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'activityLogs', logId), {
    id: logId,
    actorId: profile.uid,
    actorEmail: profile.email,
    actorName: profile.displayName,
    action: `Requested USDT ${network} withdrawal`,
    category: 'wallet',
    target: `$${cleanAmountUsd.toFixed(2)} (${referenceId})`,
    details: clip(`To: ${cleanAddress.slice(0, 28)}...`, 240),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { referenceId, txId, newWalletUsd, newWalletInr };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `transactions/${txId}`);
  }
}

export async function adminApproveWithdraw(
  admin: UserProfile,
  tx: WalletTransaction
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'transactions', tx.id), {
    status: 'completed',
    description: clip(`${tx.description} · Paid`, 200),
  });

  const logId = makeId('log');
  batch.set(doc(db, 'activityLogs', logId), {
    id: logId,
    actorId: admin.uid,
    actorEmail: admin.email,
    actorName: admin.displayName,
    action: 'Approved USDT withdrawal',
    category: 'admin',
    target: `${tx.referenceId} · $${Math.abs(tx.amountUsd).toFixed(2)}`,
    details: clip(`Paid ${tx.ownerEmail} (${tx.network || 'USDT'})`, 240),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `transactions/${tx.id}`);
  }
}

export async function adminRejectWithdraw(
  admin: UserProfile,
  tx: WalletTransaction,
  targetUser: UserProfile | undefined
): Promise<void> {
  const batch = writeBatch(db);
  const userRef = doc(db, 'users', tx.ownerId);

  let currentUsd = targetUser?.walletUsd ?? 0;
  let currentInr = targetUser?.walletInr ?? 0;

  if (!targetUser) {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const data = userSnap.data() as Record<string, unknown>;
      currentUsd = Number(data.walletUsd || 0);
      currentInr = Number(data.walletInr || 0);
    }
  }

  const refundUsd = Math.abs(tx.amountUsd);
  const refundInr = Math.abs(tx.amountInr);
  const nextUsd = Number((currentUsd + refundUsd).toFixed(2));
  const nextInr = Math.max(0, Math.round(currentInr + refundInr));

  batch.update(doc(db, 'transactions', tx.id), {
    status: 'rejected',
    description: clip(`${tx.description} · Refunded`, 200),
  });

  batch.update(userRef, {
    walletUsd: nextUsd,
    walletInr: nextInr,
    updatedAt: serverTimestamp(),
  });

  const logId = makeId('log');
  batch.set(doc(db, 'activityLogs', logId), {
    id: logId,
    actorId: admin.uid,
    actorEmail: admin.email,
    actorName: admin.displayName,
    action: 'Rejected USDT withdrawal',
    category: 'admin',
    target: `${tx.referenceId} · $${refundUsd.toFixed(2)}`,
    details: clip(`Refunded $${refundUsd.toFixed(2)} to ${tx.ownerEmail}`, 240),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `transactions/${tx.id}`);
  }
}

export async function topUpWallet(params: {
  profile: UserProfile;
  amountInr: number;
  method: string;
  feePercent: number;
}): Promise<{ newWalletInr: number; newWalletUsd: number }> {
  const { profile, amountInr, method, feePercent } = params;
  const cleanAmount = Math.round(amountInr);
  const feeInr = Math.round((cleanAmount * feePercent) / 100);
  const netInr = Math.max(0, cleanAmount - feeInr);
  const netUsd = Number((netInr / INR_PER_USD).toFixed(2));
  const newWalletInr = profile.walletInr + netInr;
  const newWalletUsd = Number((newWalletInr / INR_PER_USD).toFixed(2));

  const txId = makeId('tx');
  const logId = makeId('log');
  const batch = writeBatch(db);

  batch.update(doc(db, 'users', profile.uid), {
    walletInr: newWalletInr,
    walletUsd: newWalletUsd,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'transactions', txId), {
    id: txId,
    ownerId: profile.uid,
    ownerEmail: profile.email,
    type: 'topup',
    amountInr: netInr,
    amountUsd: netUsd,
    feeAmount: feeInr,
    method: clip(method, 60),
    description: clip(`Admin wallet credit via ${method}`, 200),
    status: 'completed',
    referenceId: `DEP-${txId.slice(-6).toUpperCase()}`,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'activityLogs', logId), {
    id: logId,
    actorId: profile.uid,
    actorEmail: profile.email,
    actorName: profile.displayName,
    action: 'Wallet credited',
    category: 'wallet',
    target: `$${netUsd.toFixed(2)}`,
    details: `Method: ${method}`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { newWalletInr, newWalletUsd };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${profile.uid}`);
  }
}

export interface IssueAccountItemInput {
  accountName: string;
  bmIds: string[];
}

export async function issueAgencyAccounts(params: {
  profile: UserProfile;
  clientName: string;
  niche: string;
  platform: PlatformType;
  planLabel: string;
  currency: CurrencyType;
  timezone: string;
  pricePerAccountInr: number;
  replacementsPerAccount: number;
  items: IssueAccountItemInput[];
  autoActivate: boolean;
}): Promise<{ newWalletInr: number; newWalletUsd: number; accountsCount: number }> {
  const {
    profile,
    clientName,
    niche,
    platform,
    planLabel,
    currency,
    timezone,
    pricePerAccountInr,
    replacementsPerAccount,
    items,
    autoActivate,
  } = params;

  const totalCostInr = items.length * pricePerAccountInr;
  const totalCostUsd = Number((totalCostInr / INR_PER_USD).toFixed(2));
  const newWalletInr = Math.max(0, profile.walletInr - totalCostInr);
  const newWalletUsd = Number((newWalletInr / INR_PER_USD).toFixed(2));
  const newAccountsIssued = profile.accountsIssued + items.length;

  const batch = writeBatch(db);

  for (const item of items) {
    const accountId = makeId('acc');
    const safeBmIds = item.bmIds.map((b) => clip(b, 40)).filter(Boolean).slice(0, 3);
    const resolvedClient = clip(clientName || item.accountName, 80);
    const externalId = autoActivate
      ? `ACT-${platform.slice(0, 2).toUpperCase()}-${Math.floor(100000 + Math.random() * 899999)}`
      : '';

    batch.set(doc(db, 'adAccounts', accountId), {
      id: accountId,
      ownerId: profile.uid,
      ownerEmail: profile.email,
      clientName: resolvedClient,
      accountName: clip(item.accountName, 100),
      platform,
      niche: clip(niche, 60),
      currency,
      timezone: clip(timezone, 60),
      bmIds: safeBmIds,
      status: autoActivate ? 'active' : 'pending',
      replacementsRemaining: replacementsPerAccount,
      priceInr: pricePerAccountInr,
      externalAccountId: externalId,
      planLabel: clip(planLabel, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(doc(db, 'users', profile.uid), {
    walletInr: newWalletInr,
    walletUsd: newWalletUsd,
    accountsIssued: newAccountsIssued,
    updatedAt: serverTimestamp(),
  });

  const txId = makeId('tx');
  batch.set(doc(db, 'transactions', txId), {
    id: txId,
    ownerId: profile.uid,
    ownerEmail: profile.email,
    type: 'purchase',
    amountInr: -totalCostInr,
    amountUsd: -totalCostUsd,
    feeAmount: 0,
    method: 'BYOX Wallet',
    description: clip(
      `Issued ${items.length} × ${platform} agency account${items.length > 1 ? 's' : ''} (${clientName || items[0].accountName})`,
      200
    ),
    status: 'completed',
    referenceId: `ORD-${txId.slice(-6).toUpperCase()}`,
    createdAt: serverTimestamp(),
  });

  const logId = makeId('log');
  batch.set(doc(db, 'activityLogs', logId), {
    id: logId,
    actorId: profile.uid,
    actorEmail: profile.email,
    actorName: profile.displayName,
    action: `Issued ${items.length} ${platform} agency account${items.length > 1 ? 's' : ''}`,
    category: 'account',
    target: clip(clientName || items[0].accountName, 120),
    details: clip(`Niche: ${niche} · Total $${totalCostUsd.toFixed(2)} USDT · ${currency}`, 240),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { newWalletInr, newWalletUsd, accountsCount: newAccountsIssued };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'adAccounts');
  }
}

export async function requestAccountReplacement(
  profile: UserProfile,
  account: AgencyAdAccount
): Promise<void> {
  try {
    await updateDoc(doc(db, 'adAccounts', account.id), {
      status: 'replacement_requested',
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorId: profile.uid,
      actorEmail: profile.email,
      actorName: profile.displayName,
      action: 'Requested account replacement',
      category: 'account',
      target: account.accountName,
      details: `Remaining replacements: ${account.replacementsRemaining}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `adAccounts/${account.id}`);
  }
}

export async function adminUpdateAdAccount(
  admin: UserProfile,
  account: AgencyAdAccount,
  action: 'activate' | 'replace' | 'suspend'
): Promise<void> {
  const newExternalId =
    account.externalAccountId ||
    `ACT-${account.platform.slice(0, 2).toUpperCase()}-${Math.floor(100000 + Math.random() * 899999)}`;

  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  let logAction = '';
  let details = '';

  if (action === 'activate') {
    payload.status = 'active';
    payload.externalAccountId = newExternalId;
    logAction = 'Approved & activated ad account';
    details = `Assigned ID: ${newExternalId}`;
  } else if (action === 'replace') {
    const nextRep = Math.max(0, account.replacementsRemaining - 1);
    const replacementId = `ACT-${account.platform.slice(0, 2).toUpperCase()}-${Math.floor(100000 + Math.random() * 899999)}`;
    payload.status = 'active';
    payload.replacementsRemaining = nextRep;
    payload.externalAccountId = replacementId;
    logAction = 'Issued replacement ad account';
    details = `New ID: ${replacementId} · ${nextRep} replacements left`;
  } else {
    payload.status = 'suspended';
    logAction = 'Suspended ad account';
    details = `Account ${account.accountName} suspended by admin`;
  }

  try {
    await updateDoc(doc(db, 'adAccounts', account.id), payload);
    await logActivity({
      actorId: admin.uid,
      actorEmail: admin.email,
      actorName: admin.displayName,
      action: logAction,
      category: 'admin',
      target: account.accountName,
      details,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `adAccounts/${account.id}`);
  }
}

export async function adminUpdateUser(
  admin: UserProfile,
  targetUser: UserProfile,
  updates: { status?: UserStatus; role?: UserRole; addWalletInr?: number }
): Promise<void> {
  const isTargetRootOwner =
    targetUser.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  if (updates.role && updates.role !== 'admin' && isTargetRootOwner) {
    throw new Error('The root owner account cannot be demoted from admin.');
  }
  if (updates.role && updates.role !== 'admin' && targetUser.uid === admin.uid) {
    throw new Error('You cannot remove your own admin access.');
  }

  const deltaInr = updates.addWalletInr || 0;
  const nextWalletInr = Math.max(0, targetUser.walletInr + deltaInr);
  const nextWalletUsd = Number((nextWalletInr / INR_PER_USD).toFixed(2));
  const actualDeltaInr = nextWalletInr - targetUser.walletInr;
  const actualDeltaUsd = Number((actualDeltaInr / INR_PER_USD).toFixed(2));

  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.status) payload.status = updates.status;
  if (updates.role) payload.role = updates.role;
  if (deltaInr !== 0) {
    payload.walletInr = nextWalletInr;
    payload.walletUsd = nextWalletUsd;
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', targetUser.uid), payload);

    // Sync real Firestore admin privileges marker so promoted/demoted roles take effect in rules
    if (updates.role === 'admin' && targetUser.role !== 'admin') {
      batch.set(doc(db, 'admins', targetUser.uid), {
        uid: targetUser.uid,
        grantedAt: serverTimestamp(),
      });
    } else if (updates.role === 'user' && targetUser.role === 'admin') {
      batch.delete(doc(db, 'admins', targetUser.uid));
    }

    if (actualDeltaInr !== 0) {
      const txId = makeId('tx');
      batch.set(doc(db, 'transactions', txId), {
        id: txId,
        ownerId: targetUser.uid,
        ownerEmail: targetUser.email,
        type: actualDeltaInr > 0 ? 'topup' : 'refund',
        amountInr: actualDeltaInr,
        amountUsd: actualDeltaUsd,
        feeAmount: 0,
        method: actualDeltaInr > 0 ? 'Admin Credit' : 'Admin Debit',
        description:
          actualDeltaInr > 0
            ? `Credited by ${admin.displayName}`
            : `Deducted by ${admin.displayName}`,
        status: 'completed',
        referenceId: `ADM-${txId.slice(-6).toUpperCase()}`,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();

    await logActivity({
      actorId: admin.uid,
      actorEmail: admin.email,
      actorName: admin.displayName,
      action:
        actualDeltaInr !== 0
          ? actualDeltaInr > 0
            ? 'Credited user wallet balance'
            : 'Deducted user wallet balance'
          : updates.status
            ? `Set user status to ${updates.status}`
            : `Changed user role to ${updates.role}`,
      category: 'admin',
      target: targetUser.email,
      details:
        actualDeltaInr !== 0
          ? `${actualDeltaUsd > 0 ? '+' : ''}$${actualDeltaUsd.toFixed(2)} USDT · by ${admin.displayName}`
          : updates.role
            ? `Permissions synced (${updates.role === 'admin' ? 'Admin access granted' : 'Standard user'})`
            : `Updated by ${admin.displayName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function adminDeleteUser(
  admin: UserProfile,
  targetUser: UserProfile
): Promise<void> {
  if (targetUser.uid === admin.uid) {
    throw new Error('You cannot delete your own account.');
  }
  if (targetUser.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
    throw new Error('The root owner account cannot be deleted.');
  }

  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', targetUser.uid));
    if (targetUser.role === 'admin') {
      batch.delete(doc(db, 'admins', targetUser.uid));
    }
    await batch.commit();

    await logActivity({
      actorId: admin.uid,
      actorEmail: admin.email,
      actorName: admin.displayName,
      action: 'Deleted user account',
      category: 'admin',
      target: targetUser.email,
      details: `Removed ${targetUser.displayName} (${targetUser.role}) from BYOX directory`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${targetUser.uid}`);
  }
}

export async function createSellListing(params: {
  profile: UserProfile;
  platform: PlatformType;
  accountTitle: string;
  monthlySpendLimit: string;
  askingPriceUsd: number;
  bmAge: string;
  notes: string;
}): Promise<void> {
  const id = makeId('lst');
  try {
    await setDoc(doc(db, 'sellListings', id), {
      id,
      ownerId: params.profile.uid,
      ownerEmail: params.profile.email,
      platform: params.platform,
      accountTitle: clip(params.accountTitle, 100),
      monthlySpendLimit: clip(params.monthlySpendLimit, 60),
      askingPriceUsd: Math.max(1, Math.round(params.askingPriceUsd)),
      bmAge: clip(params.bmAge, 60),
      notes: clip(params.notes, 400),
      status: 'review',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorId: params.profile.uid,
      actorEmail: params.profile.email,
      actorName: params.profile.displayName,
      action: 'Submitted account for sale',
      category: 'marketplace',
      target: clip(params.accountTitle, 120),
      details: `${params.platform} · $${params.askingPriceUsd}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `sellListings/${id}`);
  }
}

export async function adminUpdateListingStatus(
  admin: UserProfile,
  listing: SellListing,
  status: ListingStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'sellListings', listing.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorId: admin.uid,
      actorEmail: admin.email,
      actorName: admin.displayName,
      action: `Listing marked ${status}`,
      category: 'admin',
      target: listing.accountTitle,
      details: `${listing.platform} listing by ${listing.ownerEmail}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `sellListings/${listing.id}`);
  }
}

export async function deleteListing(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'sellListings', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `sellListings/${id}`);
  }
}

export async function createSupportTicket(params: {
  profile: UserProfile;
  subject: string;
  message: string;
}): Promise<void> {
  const id = makeId('tkt');
  try {
    await setDoc(doc(db, 'supportTickets', id), {
      id,
      ownerId: params.profile.uid,
      email: params.profile.email,
      subject: clip(params.subject, 120),
      message: clip(params.message, 800),
      status: 'open',
      createdAt: serverTimestamp(),
    });
    await logActivity({
      actorId: params.profile.uid,
      actorEmail: params.profile.email,
      actorName: params.profile.displayName,
      action: 'Opened support ticket',
      category: 'marketplace',
      target: clip(params.subject, 120),
      details: 'Submitted via BYOX Help Center',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `supportTickets/${id}`);
  }
}

export async function adminResolveTicket(admin: UserProfile, ticket: SupportTicket): Promise<void> {
  try {
    await updateDoc(doc(db, 'supportTickets', ticket.id), { status: 'resolved' });
    await logActivity({
      actorId: admin.uid,
      actorEmail: admin.email,
      actorName: admin.displayName,
      action: 'Resolved support ticket',
      category: 'admin',
      target: ticket.subject,
      details: `Ticket from ${ticket.email}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportTickets/${ticket.id}`);
  }
}

export async function updateUserDisplayName(profile: UserProfile, displayName: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      displayName: clip(displayName, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${profile.uid}`);
  }
}

// === Real-Time WhatsApp-Style Support Inbox (AI + Manual Agent Handoff) ===

function mapSupportChat(data: Record<string, unknown>, id: string): SupportChat {
  const rawRole = String(data.lastSenderRole || 'user');
  const lastSenderRole: SupportChat['lastSenderRole'] =
    rawRole === 'admin' ? 'admin' : rawRole === 'ai' ? 'ai' : 'user';
  return {
    clientUid: String(data.clientUid || id),
    clientName: String(data.clientName || 'Client'),
    clientEmail: String(data.clientEmail || ''),
    lastMessage: String(data.lastMessage || ''),
    lastSenderRole,
    lastMessageAt: toDate(data.lastMessageAt),
    unreadForAdmin: Number(data.unreadForAdmin || 0),
    unreadForUser: Number(data.unreadForUser || 0),
    status: data.status === 'resolved' ? 'resolved' : 'open',
    aiEnabled: data.aiEnabled !== false,
    assignedAdminId: typeof data.assignedAdminId === 'string' ? data.assignedAdminId : '',
    assignedAdminName: typeof data.assignedAdminName === 'string' ? data.assignedAdminName : '',
    handoffRequested: Boolean(data.handoffRequested),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapAttachment(raw: unknown): ChatAttachment | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const url = typeof obj.url === 'string' ? obj.url : '';
  const name = typeof obj.name === 'string' ? obj.name : '';
  const mimeType = typeof obj.mimeType === 'string' ? obj.mimeType : '';
  const size = Number(obj.size || 0);
  const kind = obj.kind === 'image' || obj.kind === 'video' || obj.kind === 'file' ? obj.kind : null;
  if (!url || !name || !mimeType || !kind || !Number.isFinite(size) || size <= 0) {
    return undefined;
  }
  return { url, name, mimeType, size, kind };
}

function mapChatMessage(data: Record<string, unknown>, id: string): SupportChatMessage {
  const rawRole = String(data.senderRole || 'user');
  const rawEmail = String(data.senderEmail || '').toLowerCase();
  const rawName = String(data.senderName || '');
  const isAiIdentity =
    rawRole === 'ai' ||
    rawEmail === 'ai@byox.desk' ||
    rawEmail === 'support@byox.desk' ||
    rawName === 'BYOX AI';
  const senderRole: SupportChatMessage['senderRole'] = isAiIdentity
    ? 'ai'
    : rawRole === 'admin'
    ? 'admin'
    : 'user';
  const attachment = mapAttachment(data.attachment);
  return {
    id: String(data.id || id),
    chatId: String(data.chatId || ''),
    senderId: String(data.senderId || ''),
    senderName: rawName || 'User',
    senderEmail: String(data.senderEmail || ''),
    senderRole,
    text: String(data.text || ''),
    ...(attachment ? { attachment } : {}),
    createdAt: toDate(data.createdAt),
  };
}

export function subscribeSupportChatsForAdmin(
  onData: (chats: SupportChat[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'supportChats'),
    orderBy('lastMessageAt', 'desc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapSupportChat(d.data() as Record<string, unknown>, d.id)));
    },
    (err) => {
      if (onError) onError(err);
      else console.error('Admin supportChats listener error:', err);
    }
  );
}

export function subscribeClientSupportChat(
  clientUid: string,
  onData: (chat: SupportChat | null) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    doc(db, 'supportChats', clientUid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapSupportChat(snap.data() as Record<string, unknown>, snap.id));
    },
    (err) => {
      if (onError) onError(err);
      else console.error('Client supportChat listener error:', err);
    }
  );
}

export function subscribeChatMessages(
  clientUid: string,
  onData: (messages: SupportChatMessage[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'supportChats', clientUid, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapChatMessage(d.data() as Record<string, unknown>, d.id)));
    },
    (err) => {
      if (onError) onError(err);
      else console.error('Chat messages listener error:', err);
    }
  );
}

export const MAX_SUPPORT_MEDIA_BYTES = 25 * 1024 * 1024; // 25 MB

export async function uploadSupportAttachment(file: File): Promise<ChatAttachment> {
  if (!file || file.size <= 0) {
    throw new Error('Selected file is empty.');
  }
  if (file.size > MAX_SUPPORT_MEDIA_BYTES) {
    throw new Error('File too large. Maximum allowed size is 25 MB.');
  }
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in again to upload files.');
  }
  const token = await currentUser.getIdToken();
  const res = await fetch('/api/support-media/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': file.type || 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name || 'attachment'),
    },
    body: file,
  });

  const data = (await res.json().catch(() => ({}))) as Partial<ChatAttachment> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Could not upload attachment. Please retry.');
  }
  const mapped = mapAttachment(data);
  if (!mapped) {
    throw new Error('Invalid upload response received from server.');
  }
  return mapped;
}

export function getAttachmentPreviewLabel(attachment: ChatAttachment): string {
  if (attachment.kind === 'image') return '📷 Photo';
  if (attachment.kind === 'video') return '🎬 Video';
  return `📎 ${attachment.name}`;
}

export async function sendSupportChatMessage(params: {
  sender: UserProfile;
  chatClientUid: string;
  clientName: string;
  clientEmail: string;
  text: string;
  attachment?: ChatAttachment;
}): Promise<void> {
  const cleanText = clip(params.text, 1200);
  const attachment = params.attachment;
  if (!cleanText && !attachment) return;
  const isFromAdmin = params.sender.role === 'admin';
  const senderRole: UserRole = isFromAdmin ? 'admin' : 'user';
  const chatRef = doc(db, 'supportChats', params.chatClientUid);
  const msgId = makeId('msg');
  const msgRef = doc(db, 'supportChats', params.chatClientUid, 'messages', msgId);
  const preview = clip(
    cleanText
      ? attachment
        ? `${attachment.kind === 'image' ? '📷' : attachment.kind === 'video' ? '🎬' : '📎'} ${cleanText}`
        : cleanText
      : attachment
      ? getAttachmentPreviewLabel(attachment)
      : '',
    400
  );

  try {
    const existingSnap = await getDoc(chatRef);
    const batch = writeBatch(db);

    if (!existingSnap.exists()) {
      batch.set(chatRef, {
        clientUid: params.chatClientUid,
        clientName: clip(params.clientName || 'Client', 80),
        clientEmail: clip(params.clientEmail || '', 160),
        lastMessage: preview,
        lastSenderRole: senderRole,
        lastMessageAt: serverTimestamp(),
        unreadForAdmin: isFromAdmin ? 0 : 1,
        unreadForUser: isFromAdmin ? 1 : 0,
        status: 'open',
        aiEnabled: !isFromAdmin,
        assignedAdminId: isFromAdmin ? params.sender.uid : '',
        assignedAdminName: isFromAdmin ? clip(params.sender.displayName || 'Agent', 80) : '',
        handoffRequested: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (isFromAdmin) {
      // Admin reply automatically takes over thread into Manual Agent mode
      const existingData = existingSnap.data() as Record<string, unknown>;
      const hasAssignedAdmin = typeof existingData.assignedAdminId === 'string' && existingData.assignedAdminId.length > 0;
      batch.update(chatRef, {
        lastMessage: preview,
        lastSenderRole: 'admin',
        lastMessageAt: serverTimestamp(),
        unreadForAdmin: 0,
        unreadForUser: increment(1),
        aiEnabled: false,
        handoffRequested: false,
        ...(hasAssignedAdmin
          ? {}
          : {
              assignedAdminId: params.sender.uid,
              assignedAdminName: clip(params.sender.displayName || 'Agent', 80),
            }),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(chatRef, {
        clientName: clip(params.clientName || 'Client', 80),
        lastMessage: preview,
        lastSenderRole: 'user',
        lastMessageAt: serverTimestamp(),
        unreadForAdmin: increment(1),
        unreadForUser: 0,
        status: 'open',
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(msgRef, {
      id: msgId,
      chatId: params.chatClientUid,
      senderId: params.sender.uid,
      senderName: clip(params.sender.displayName || (isFromAdmin ? 'BYOX Support' : 'Client'), 80),
      senderEmail: clip(params.sender.email || '', 160),
      senderRole,
      text: cleanText,
      ...(attachment ? { attachment } : {}),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `supportChats/${params.chatClientUid}/messages/${msgId}`);
  }
}

export async function getChatMessagesOnce(clientUid: string, maxCount = 12): Promise<SupportChatMessage[]> {
  try {
    const q = query(
      collection(db, 'supportChats', clientUid, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapChatMessage(d.data() as Record<string, unknown>, d.id))
      .reverse();
  } catch (error) {
    console.error('Unable to read chat history:', error);
    return [];
  }
}

export async function saveSupportAiReply(params: {
  actor: UserProfile;
  chatClientUid: string;
  replyText: string;
}): Promise<boolean> {
  const cleanText = clip(params.replyText, 1200);
  if (!cleanText) return false;
  const chatRef = doc(db, 'supportChats', params.chatClientUid);
  const msgId = makeId('ai');
  const msgRef = doc(db, 'supportChats', params.chatClientUid, 'messages', msgId);
  const preview = clip(cleanText, 400);
  const isActorAdmin = params.actor.role === 'admin' && params.actor.uid !== params.chatClientUid;

  try {
    const committed = await runTransaction(db, async (tx) => {
      const latestSnap = await tx.get(chatRef);
      if (!latestSnap.exists()) return false;
      const data = latestSnap.data() as Record<string, unknown>;
      // Strictly skip if manually assigned, handoff requested, resolved, or already answered!
      if (data.aiEnabled === false) return false;
      if (data.handoffRequested === true) return false;
      if (data.status === 'resolved') return false;
      if (data.lastSenderRole !== 'user') return false;

      tx.update(chatRef, {
        lastMessage: preview,
        lastSenderRole: 'ai',
        lastMessageAt: serverTimestamp(),
        unreadForUser: isActorAdmin ? increment(1) : 0,
        updatedAt: serverTimestamp(),
      });
      tx.set(msgRef, {
        id: msgId,
        chatId: params.chatClientUid,
        senderId: params.actor.uid,
        senderName: 'BYOX AI',
        senderEmail: 'ai@byox.desk',
        // Store 'admin' when sent from the admin side so older/cached client tabs
        // still render AI replies on the incoming support (left) side; our mapper
        // identifies it as 'ai' via senderEmail/senderName.
        senderRole: isActorAdmin ? 'admin' : 'ai',
        text: cleanText,
        createdAt: serverTimestamp(),
      });
      return true;
    });
    return committed;
  } catch (error) {
    console.error('Unable to save AI reply:', error);
    return false;
  }
}

export async function flagSupportChatHandoffByAdmin(clientUid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'supportChats', clientUid), {
      handoffRequested: true,
      aiEnabled: false,
      assignedAdminId: '',
      assignedAdminName: '',
      status: 'open',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('Unable to flag handoff:', error);
  }
}

export async function requestSupportAgentHandoff(clientProfile: UserProfile): Promise<void> {
  const chatRef = doc(db, 'supportChats', clientProfile.uid);
  try {
    const existingSnap = await getDoc(chatRef);
    if (!existingSnap.exists()) {
      const batch = writeBatch(db);
      const msgId = makeId('msg');
      const msgRef = doc(db, 'supportChats', clientProfile.uid, 'messages', msgId);
      const note = 'Hi team, please connect me with a live support agent.';
      batch.set(chatRef, {
        clientUid: clientProfile.uid,
        clientName: clip(clientProfile.displayName || 'Client', 80),
        clientEmail: clip(clientProfile.email || '', 160),
        lastMessage: note,
        lastSenderRole: 'user',
        lastMessageAt: serverTimestamp(),
        unreadForAdmin: 1,
        unreadForUser: 0,
        status: 'open',
        aiEnabled: true,
        assignedAdminId: '',
        assignedAdminName: '',
        handoffRequested: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(msgRef, {
        id: msgId,
        chatId: clientProfile.uid,
        senderId: clientProfile.uid,
        senderName: clip(clientProfile.displayName || 'Client', 80),
        senderEmail: clip(clientProfile.email || '', 160),
        senderRole: 'user',
        text: note,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    }

    await updateDoc(chatRef, {
      handoffRequested: true,
      aiEnabled: false,
      assignedAdminId: '',
      assignedAdminName: '',
      status: 'open',
      ...(existingSnap.exists() ? { unreadForAdmin: increment(1) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportChats/${clientProfile.uid}`);
  }
}

export async function assignSupportChatToAdmin(
  actor: UserProfile,
  clientUid: string,
  assignee: Pick<UserProfile, 'uid' | 'displayName'>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'supportChats', clientUid), {
      aiEnabled: false,
      handoffRequested: false,
      assignedAdminId: assignee.uid,
      assignedAdminName: clip(assignee.displayName || 'Agent', 80),
      status: 'open',
      unreadForAdmin: 0,
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorName: actor.displayName,
      action: 'Assigned support chat to agent',
      category: 'admin',
      target: clientUid,
      details: `Connected manually to ${assignee.displayName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportChats/${clientUid}`);
  }
}

export async function setSupportChatAiMode(
  admin: UserProfile,
  clientUid: string,
  enabled: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'supportChats', clientUid), {
      aiEnabled: enabled,
      ...(enabled
        ? {
            assignedAdminId: '',
            assignedAdminName: '',
            handoffRequested: false,
          }
        : {
            assignedAdminId: admin.uid,
            assignedAdminName: clip(admin.displayName || 'Agent', 80),
            handoffRequested: false,
          }),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorId: admin.uid,
      actorEmail: admin.email,
      actorName: admin.displayName,
      action: enabled ? 'Handed chat back to AI' : 'Switched chat to manual agent',
      category: 'admin',
      target: clientUid,
      details: enabled ? 'AI instant replies re-enabled' : `Taken over by ${admin.displayName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportChats/${clientUid}`);
  }
}

export async function markSupportChatRead(clientUid: string, role: UserRole): Promise<void> {
  try {
    const field = role === 'admin' ? 'unreadForAdmin' : 'unreadForUser';
    await updateDoc(doc(db, 'supportChats', clientUid), {
      [field]: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportChats/${clientUid}`);
  }
}

export async function setSupportChatStatus(
  admin: UserProfile,
  clientUid: string,
  status: SupportChatStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'supportChats', clientUid), {
      status,
      ...(status === 'resolved' ? { unreadForAdmin: 0 } : {}),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorId: admin.uid,
      actorEmail: admin.email,
      actorName: admin.displayName,
      action: status === 'resolved' ? 'Resolved support chat' : 'Reopened support chat',
      category: 'admin',
      target: clientUid,
      details: `Support conversation marked ${status}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportChats/${clientUid}`);
  }
}


