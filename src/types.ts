export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'suspended';
export type PlatformType = 'Meta' | 'Google' | 'TikTok';
export type CurrencyType = 'USD' | 'INR' | 'EUR' | 'GBP' | 'AED';
export type AdAccountStatus = 'pending' | 'active' | 'replacement_requested' | 'replaced' | 'suspended';
export type TransactionType = 'topup' | 'purchase' | 'refund' | 'replacement' | 'withdraw';
export type TransactionStatus = 'completed' | 'pending' | 'rejected';
export type ActivityCategory = 'auth' | 'account' | 'wallet' | 'admin' | 'marketplace';
export type ListingStatus = 'review' | 'approved' | 'rejected';
export type TicketStatus = 'open' | 'resolved';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  walletInr: number;
  walletUsd: number;
  accountsIssued: number;
  createdAt: Date | null;
  lastLoginAt: Date | null;
  updatedAt: Date | null;
}

export interface AgencyAdAccount {
  id: string;
  ownerId: string;
  ownerEmail: string;
  clientName: string;
  accountName: string;
  platform: PlatformType;
  niche: string;
  currency: CurrencyType;
  timezone: string;
  bmIds: string[];
  status: AdAccountStatus;
  replacementsRemaining: number;
  priceInr: number;
  externalAccountId: string;
  planLabel: string;
  deliveryFbId?: string;
  deliveryFbPassword?: string;
  deliveryEmail?: string;
  deliveryEmailPassword?: string;
  adBalanceUsd?: number;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type UsdtNetwork = 'TRC20' | 'BEP20';

export interface PaymentConfig {
  trc20Address: string;
  bep20Address: string;
  feePercent: number;
  minDepositUsd: number;
  updatedByEmail: string;
  updatedByName: string;
  updatedAt: Date | null;
}

export interface WalletTransaction {
  id: string;
  ownerId: string;
  ownerEmail: string;
  type: TransactionType;
  amountInr: number;
  amountUsd: number;
  feeAmount: number;
  method: string;
  description: string;
  status: TransactionStatus;
  referenceId: string;
  txHash?: string;
  toAddress?: string;
  network?: UsdtNetwork;
  createdAt: Date | null;
}

export interface ActivityLog {
  id: string;
  actorId: string;
  actorEmail: string;
  actorName: string;
  action: string;
  category: ActivityCategory;
  target: string;
  details: string;
  createdAt: Date | null;
}

export interface SellListing {
  id: string;
  ownerId: string;
  ownerEmail: string;
  platform: PlatformType;
  accountTitle: string;
  monthlySpendLimit: string;
  askingPriceUsd: number;
  bmAge: string;
  notes: string;
  status: ListingStatus;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface SupportTicket {
  id: string;
  ownerId: string;
  email: string;
  subject: string;
  message: string;
  status: TicketStatus;
  createdAt: Date | null;
}

export type SupportChatStatus = 'open' | 'resolved';
export type ChatSenderRole = UserRole;

export interface SupportChat {
  clientUid: string;
  clientName: string;
  clientEmail: string;
  lastMessage: string;
  lastSenderRole: ChatSenderRole;
  lastMessageAt: Date | null;
  unreadForAdmin: number;
  unreadForUser: number;
  status: SupportChatStatus;
  assignedAdminId?: string;
  assignedAdminName?: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface SupportChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderEmail: string;
  senderRole: ChatSenderRole;
  text: string;
  createdAt: Date | null;
}

export type ServiceCategory =
  | 'Agency Accounts'
  | 'FB Assets'
  | 'Business Managers';

export interface CatalogPackage {
  id: string;
  platform: PlatformType;
  category?: ServiceCategory;
  badge?: string;
  title: string;
  shortDesc: string;
  priceInr: number;
  priceUsd: number;
  replacements: number;
  spendTier: string;
  deliveryTime: string;
  features: string[];
  recommended?: boolean;
}
