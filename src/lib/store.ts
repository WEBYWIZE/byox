import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from './firebase';
import {
  ActivityCategory,
  ActivityLog,
  AdAccountStatus,
  AgencyAdAccount,
  CurrencyType,
  ListingStatus,
  PlatformType,
  SellListing,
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
  const nextWalletInr = targetUser.walletInr + (updates.addWalletInr || 0);
  const nextWalletUsd = Number((nextWalletInr / INR_PER_USD).toFixed(2));
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.status) payload.status = updates.status;
  if (updates.role) payload.role = updates.role;
  if (updates.addWalletInr) {
    payload.walletInr = nextWalletInr;
    payload.walletUsd = nextWalletUsd;
  }

  try {
    await updateDoc(doc(db, 'users', targetUser.uid), payload);
    if (updates.addWalletInr) {
      const txId = makeId('tx');
      await setDoc(doc(db, 'transactions', txId), {
        id: txId,
        ownerId: targetUser.uid,
        ownerEmail: targetUser.email,
        type: 'topup',
        amountInr: updates.addWalletInr,
        amountUsd: Number((updates.addWalletInr / INR_PER_USD).toFixed(2)),
        feeAmount: 0,
        method: 'Admin Credit',
        description: `Balance adjusted by ${admin.displayName}`,
        status: 'completed',
        referenceId: `ADM-${txId.slice(-6).toUpperCase()}`,
        createdAt: serverTimestamp(),
      });
    }
    await logActivity({
      actorId: admin.uid,
      actorEmail: admin.email,
      actorName: admin.displayName,
      action: updates.addWalletInr
        ? 'Adjusted user wallet balance'
        : updates.status
          ? `Set user status to ${updates.status}`
          : `Changed user role to ${updates.role}`,
      category: 'admin',
      target: targetUser.email,
      details: updates.addWalletInr
        ? `Added $${(updates.addWalletInr / INR_PER_USD).toFixed(2)} USDT`
        : `Updated by ${admin.displayName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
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
