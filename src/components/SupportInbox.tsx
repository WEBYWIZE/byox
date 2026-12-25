import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  FileText,
  Loader2,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import {
  SupportChat,
  SupportChatMessage,
  SupportTicket,
  UserProfile,
} from '../types';
import { auth } from '../lib/firebase';
import {
  assignSupportChatToAdmin,
  markSupportChatRead,
  sendSupportChatMessage,
  setSupportChatStatus,
  subscribeChatMessages,
} from '../lib/store';
import { formatRelativeTime } from '../data/catalog';
import { ByoxIcon } from './BrandMark';

type AiDraftStyle = 'match' | 'hinglish' | 'english' | 'short';

interface SupportInboxProps {
  profile: UserProfile;
  isAdmin: boolean;
  /** Admin mode: all live chat threads synced from Firestore */
  chats: SupportChat[];
  /** Client mode: own live chat metadata doc (if started) */
  clientChat: SupportChat | null;
  /** Admin mode: directory of users so admins can start a new chat or assign another admin */
  users?: UserProfile[];
  /** Admin mode: pre-selected client UID when jumping from Admin Desk / User Drawer */
  initialChatUid?: string | null;
  onClearInitialChat?: () => void;
  /** Admin mode: inspect client profile drawer */
  onInspectUser?: (user: UserProfile) => void;
  /** Client mode: optional legacy support tickets so old records remain visible */
  legacyTickets?: SupportTicket[];
  onNotify: (msg: string) => void;
}

const CLIENT_QUICK_PROMPTS = [
  'Hi, I need help with a Meta agency ad account order.',
  'Please verify my recent USDT deposit.',
  'I need a replacement for an active ad account.',
  'What is the price for a 2K Verified BM?',
];

const ADMIN_QUICK_REPLIES = [
  'We are checking your USDT deposit now — update shortly.',
  'Please share your Business Manager (BM) ID to proceed.',
  'Your order is active. Please check your dashboard.',
  'Replacement request received — issuing a fresh account soon.',
];

type TemplateCategory = 'all' | 'deposits' | 'orders' | 'replacements' | 'pricing';
type TemplateLang = 'en' | 'hi';

interface AdminReplyTemplate {
  id: string;
  category: Exclude<TemplateCategory, 'all'>;
  title: string;
  en: string;
  hi: string;
}

const ADMIN_REPLY_TEMPLATES: AdminReplyTemplate[] = [
  {
    id: 'deposit-checking',
    category: 'deposits',
    title: 'Checking USDT deposit',
    en: 'Hi {name}, we have received your USDT deposit request and are verifying the TxID now. Your wallet (currently ${wallet}) will be updated shortly.',
    hi: 'Hi {name}, aapka USDT deposit request mil gaya hai. Hum TxID verify kar rahe hain — thodi der mein aapka wallet (abhi ${wallet}) update ho jayega.',
  },
  {
    id: 'deposit-approved',
    category: 'deposits',
    title: 'Deposit approved',
    en: 'Hi {name}, your USDT deposit is verified and credited to your wallet. Current balance: ${wallet}. You can place your order directly from the dashboard.',
    hi: 'Hi {name}, aapka USDT deposit verify ho gaya hai aur wallet mein credit ho gaya hai. Current balance: ${wallet}. Ab aap dashboard se order place kar sakte hain.',
  },
  {
    id: 'share-bm',
    category: 'orders',
    title: 'Request BM ID',
    en: 'Hi {name}, please share your Business Manager (BM) ID so our team can send the ad account invite right away.',
    hi: 'Hi {name}, please apna Business Manager (BM) ID share karein taaki hum turant ad account invite send kar sakein.',
  },
  {
    id: 'order-active',
    category: 'orders',
    title: 'Order delivered / active',
    en: 'Hi {name}, your order is now active and updated on your BYOX dashboard. Please check your Business Manager or account history for full details.',
    hi: 'Hi {name}, aapka order active ho gaya hai aur BYOX dashboard par update kar diya hai. Please apna Business Manager ya History tab check karein.',
  },
  {
    id: 'fb-page-invite',
    category: 'orders',
    title: 'FB Page sent to BM',
    en: 'Hi {name}, your FB Page has been assigned. Please check your Business Manager notifications to accept access.',
    hi: 'Hi {name}, aapka FB Page assign kar diya gaya hai. Please apna Business Manager check karke access accept kar lein.',
  },
  {
    id: 'replacement-received',
    category: 'replacements',
    title: 'Replacement in progress',
    en: 'Hi {name}, we received your replacement request. Our team is issuing a fresh account from your replacement pool and will update your dashboard shortly.',
    hi: 'Hi {name}, aapka replacement request mil gaya hai. Hum aapke replacement pool se fresh account issue kar rahe hain — jaldi dashboard update hoga.',
  },
  {
    id: 'pricing-overview',
    category: 'pricing',
    title: 'Full pricing list',
    en: 'Hi {name}, Meta Agency Ad Account is $20 (1 active + 3 replacements). FB Account with Mail: $10 · FB Page: $10 · Standard BM: $10 · 250 Limit BM: $20 · 2K Verified BM: $50. USDT TRC20/BEP20 only (min $100, 5% fee).',
    hi: 'Hi {name}, Meta Agency Ad Account $20 (1 active + 3 replacements). FB Account with Mail: $10 · FB Page: $10 · Standard BM: $10 · 250 Limit BM: $20 · 2K Verified BM: $50. Payment sirf USDT TRC20/BEP20 (min $100, 5% fee).',
  },
];

function getInitials(name: string, email: string): string {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

function getFirstName(name: string): string {
  const trimmed = (name || '').trim();
  if (!trimmed) return 'Agent';
  return trimmed.split(/\s+/)[0];
}

function formatMessageTime(date: Date | null): string {
  if (!date) return 'Sending…';
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDayLabel(date: Date | null): string {
  if (!date) return 'Today';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((today.getTime() - target.getTime()) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

function isSameDay(a: Date | null, b: Date | null): boolean {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

const AVATAR_TONES = [
  'bg-blue-600 text-white',
  'bg-emerald-600 text-white',
  'bg-indigo-600 text-white',
  'bg-violet-600 text-white',
  'bg-sky-600 text-white',
  'bg-teal-600 text-white',
];

function getAvatarTone(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

export const SupportInbox: React.FC<SupportInboxProps> = ({
  profile,
  isAdmin,
  chats,
  clientChat,
  users = [],
  initialChatUid,
  onClearInitialChat,
  onInspectUser,
  legacyTickets = [],
  onNotify,
}) => {
  const [selectedClientUid, setSelectedClientUid] = useState<string | null>(
    isAdmin ? initialChatUid || null : profile.uid
  );
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'open' | 'resolved'>('all');
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [assignBusy, setAssignBusy] = useState(false);
  const [showAssignMenu, setShowAssignMenu] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [showNewChatPicker, setShowNewChatPicker] = useState(false);
  const [newChatSearch, setNewChatSearch] = useState('');
  const [showLegacyTickets, setShowLegacyTickets] = useState(false);
  const [aiDrafting, setAiDrafting] = useState(false);
  const [aiDraftingStyle, setAiDraftingStyle] = useState<AiDraftStyle | null>(null);
  const [isTypingDraft, setIsTypingDraft] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [templateLang, setTemplateLang] = useState<TemplateLang>('hi');
  const [templateCategory, setTemplateCategory] = useState<TemplateCategory>('all');

  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const assignMenuRef = useRef<HTMLDivElement | null>(null);
  const lastReadMarkRef = useRef<string>('');
  const typewriterTimerRef = useRef<number | null>(null);
  const lastGeneratedDraftRef = useRef<string>('');

  const stopTypewriter = () => {
    if (typewriterTimerRef.current !== null) {
      window.clearInterval(typewriterTimerRef.current);
      typewriterTimerRef.current = null;
    }
    setIsTypingDraft(false);
  };

  // Stop any running typewriter animation when unmounting or switching chats
  useEffect(() => {
    stopTypewriter();
    lastGeneratedDraftRef.current = '';
    return () => {
      stopTypewriter();
    };
  }, [selectedClientUid]);

  // Close assign dropdown on outside click
  useEffect(() => {
    if (!showAssignMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (assignMenuRef.current && !assignMenuRef.current.contains(e.target as Node)) {
        setShowAssignMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showAssignMenu]);

  // Sync external initialChatUid jump (e.g. from Admin Desk or User Drawer)
  useEffect(() => {
    if (isAdmin && initialChatUid) {
      setSelectedClientUid(initialChatUid);
      onClearInitialChat?.();
    }
  }, [isAdmin, initialChatUid, onClearInitialChat]);

  // Keep client locked to own thread
  useEffect(() => {
    if (!isAdmin) {
      setSelectedClientUid(profile.uid);
    }
  }, [isAdmin, profile.uid]);

  // Auto-select first conversation on desktop for admin when none chosen
  useEffect(() => {
    if (!isAdmin) return;
    if (selectedClientUid) return;
    if (typeof window !== 'undefined' && window.innerWidth >= 1024 && chats.length > 0) {
      setSelectedClientUid(chats[0].clientUid);
    }
  }, [isAdmin, chats, selectedClientUid]);

  // Close assign menu when switching threads
  useEffect(() => {
    setShowAssignMenu(false);
  }, [selectedClientUid]);

  // Subscribe live messages for the active chat thread
  useEffect(() => {
    if (!selectedClientUid) {
      setMessages([]);
      setMessagesLoading(false);
      return;
    }
    setMessagesLoading(true);
    const unsub = subscribeChatMessages(
      selectedClientUid,
      (items) => {
        setMessages(items);
        setMessagesLoading(false);
      },
      () => {
        setMessagesLoading(false);
      }
    );
    return () => unsub();
  }, [selectedClientUid]);

  // Resolve active chat metadata (existing thread OR draft thread for admin starting a chat)
  const activeChatMeta = useMemo(() => {
    if (!selectedClientUid) return null;
    if (!isAdmin) return clientChat;
    const found = chats.find((c) => c.clientUid === selectedClientUid);
    if (found) return found;
    const userMatch = users.find((u) => u.uid === selectedClientUid);
    if (userMatch) {
      return {
        clientUid: userMatch.uid,
        clientName: userMatch.displayName,
        clientEmail: userMatch.email,
        lastMessage: '',
        lastSenderRole: 'admin' as const,
        lastMessageAt: null,
        unreadForAdmin: 0,
        unreadForUser: 0,
        status: 'open' as const,
        assignedAdminId: profile.uid,
        assignedAdminName: profile.displayName,
        createdAt: null,
        updatedAt: null,
      };
    }
    return null;
  }, [isAdmin, selectedClientUid, chats, clientChat, users, profile.uid, profile.displayName]);

  // Admin list for assignment dropdown
  const adminList = useMemo(() => {
    const admins = users.filter((u) => u.role === 'admin');
    if (isAdmin && !admins.some((a) => a.uid === profile.uid)) {
      return [profile, ...admins];
    }
    return admins;
  }, [users, isAdmin, profile]);

  // Mark unread messages as read once opened (no-op guarded)
  useEffect(() => {
    if (!selectedClientUid || !activeChatMeta) return;
    const unread = isAdmin ? activeChatMeta.unreadForAdmin : activeChatMeta.unreadForUser;
    if (unread <= 0) {
      lastReadMarkRef.current = '';
      return;
    }
    const marker = `${selectedClientUid}:${isAdmin ? 'a' : 'u'}:${unread}`;
    if (lastReadMarkRef.current === marker) return;
    lastReadMarkRef.current = marker;
    markSupportChatRead(selectedClientUid, isAdmin ? 'admin' : 'user').catch(() => {
      lastReadMarkRef.current = '';
    });
  }, [selectedClientUid, activeChatMeta, isAdmin]);

  // Auto-scroll to latest message
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, selectedClientUid]);

  const totalAdminUnread = useMemo(
    () => chats.reduce((sum, c) => sum + (c.unreadForAdmin > 0 ? c.unreadForAdmin : 0), 0),
    [chats]
  );

  const unreadThreadsCount = useMemo(
    () => chats.filter((c) => c.unreadForAdmin > 0).length,
    [chats]
  );

  const openThreadsCount = useMemo(
    () => chats.filter((c) => c.status !== 'resolved').length,
    [chats]
  );

  const filteredChats = useMemo(() => {
    const q = search.trim().toLowerCase();
    return chats.filter((c) => {
      if (filter === 'unread' && c.unreadForAdmin <= 0) return false;
      if (filter === 'open' && c.status === 'resolved') return false;
      if (filter === 'resolved' && c.status !== 'resolved') return false;
      if (!q) return true;
      return (
        c.clientName.toLowerCase().includes(q) ||
        c.clientEmail.toLowerCase().includes(q) ||
        c.lastMessage.toLowerCase().includes(q)
      );
    });
  }, [chats, search, filter]);

  const availableClientsForNewChat = useMemo(() => {
    const q = newChatSearch.trim().toLowerCase();
    return users
      .filter((u) => u.uid !== profile.uid)
      .filter((u) => {
        if (!q) return true;
        return (
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
        );
      })
      .slice(0, 30);
  }, [users, profile.uid, newChatSearch]);

  const matchedUserProfile = useMemo(() => {
    if (!isAdmin || !selectedClientUid) return null;
    return users.find((u) => u.uid === selectedClientUid) || null;
  }, [isAdmin, selectedClientUid, users]);

  const chatDocExistsForAdmin = isAdmin && chats.some((c) => c.clientUid === selectedClientUid);
  const assignedAdminName = activeChatMeta?.assignedAdminName || '';

  const typeReplyIntoComposer = (fullText: string) => {
    stopTypewriter();
    lastGeneratedDraftRef.current = fullText;
    setDraft('');
    setIsTypingDraft(true);
    const totalLen = fullText.length;
    const chunkSize = Math.max(2, Math.ceil(totalLen / 34));
    let cursor = 0;

    typewriterTimerRef.current = window.setInterval(() => {
      cursor = Math.min(totalLen, cursor + chunkSize);
      setDraft(fullText.slice(0, cursor));
      if (cursor >= totalLen) {
        stopTypewriter();
        inputRef.current?.focus();
      }
    }, 18);
  };

  const handleGenerateAiDraft = async (style: AiDraftStyle = 'match') => {
    if (!isAdmin || !selectedClientUid || aiDrafting) return;

    const latestCustomerMsg = [...messages].reverse().find((m) => m.senderRole === 'user');
    const trimmedDraft = draft.trim();
    const isFreshUserNote =
      trimmedDraft.length > 0 && trimmedDraft !== lastGeneratedDraftRef.current.trim();
    const agentNote = isFreshUserNote ? trimmedDraft : '';

    if (!latestCustomerMsg && !agentNote) {
      onNotify('Wait for a client message or type a short note to rewrite.');
      return;
    }

    stopTypewriter();
    setAiDrafting(true);
    setAiDraftingStyle(style);
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        onNotify('Please sign in again to use AI Msg Maker.');
        return;
      }
      const token = await currentUser.getIdToken();
      const res = await fetch('/api/admin/ai-draft', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          clientName: activeChatMeta?.clientName || 'there',
          userMessage: latestCustomerMsg?.text || '',
          history: messages.slice(-12).map((m) => ({
            senderRole: m.senderRole,
            senderName: m.senderName,
            text: m.text,
          })),
          walletUsd: matchedUserProfile?.walletUsd,
          accountsIssued: matchedUserProfile?.accountsIssued,
          style,
          agentNote,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { draft?: string; error?: string };
      if (!res.ok || !data.draft) {
        onNotify(data.error || 'Could not write a reply right now. Please try again.');
        return;
      }
      typeReplyIntoComposer(data.draft);
    } catch {
      onNotify('Unable to reach AI Msg Maker right now. Please try again.');
    } finally {
      setAiDrafting(false);
      setAiDraftingStyle(null);
    }
  };

  const handleSend = async (customText?: string) => {
    const text = (customText ?? draft).trim();
    if (!text || sending || !selectedClientUid) return;

    stopTypewriter();
    const targetName = isAdmin
      ? activeChatMeta?.clientName || matchedUserProfile?.displayName || 'Client'
      : profile.displayName || 'Client';
    const targetEmail = isAdmin
      ? activeChatMeta?.clientEmail || matchedUserProfile?.email || ''
      : profile.email;

    setSending(true);
    if (customText === undefined) {
      setDraft('');
      lastGeneratedDraftRef.current = '';
    }
    try {
      await sendSupportChatMessage({
        sender: profile,
        chatClientUid: selectedClientUid,
        clientName: targetName,
        clientEmail: targetEmail,
        text,
      });
      inputRef.current?.focus();
    } catch (err) {
      if (customText === undefined) setDraft(text);
      onNotify(err instanceof Error ? err.message : 'Message failed to send. Please retry.');
    } finally {
      setSending(false);
    }
  };

  const handleAssignTo = async (assignee: Pick<UserProfile, 'uid' | 'displayName'>) => {
    if (!isAdmin || !selectedClientUid || !chatDocExistsForAdmin || assignBusy) return;
    setAssignBusy(true);
    setShowAssignMenu(false);
    try {
      await assignSupportChatToAdmin(profile, selectedClientUid, assignee);
      onNotify(`Assigned to ${assignee.displayName}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not assign conversation.');
    } finally {
      setAssignBusy(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleToggleStatus = async () => {
    if (!isAdmin || !selectedClientUid || !activeChatMeta || statusBusy) return;
    if (!chatDocExistsForAdmin) return;
    const next = activeChatMeta.status === 'resolved' ? 'open' : 'resolved';
    setStatusBusy(true);
    try {
      await setSupportChatStatus(profile, selectedClientUid, next);
      onNotify(next === 'resolved' ? 'Conversation marked resolved.' : 'Conversation reopened.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update chat status.');
    } finally {
      setStatusBusy(false);
    }
  };

  const showChatListOnMobile = isAdmin && !selectedClientUid;
  const showChatPaneOnMobile = !isAdmin || Boolean(selectedClientUid);

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800/80 rounded-2xl overflow-hidden shadow-[0_18px_50px_-28px_rgba(7,11,20,0.22)] flex h-[calc(100dvh-195px)] lg:h-[calc(100dvh-148px)] min-h-[520px] max-h-[840px]">
        {/* ================= LEFT CONVERSATION LIST (ADMIN ONLY) ================= */}
        {isAdmin && (
          <aside
            className={`${
              showChatListOnMobile ? 'flex' : 'hidden lg:flex'
            } w-full lg:w-[348px] xl:w-[376px] shrink-0 flex-col border-r border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0B101B]`}
          >
            {/* Inbox Header */}
            <div className="px-4 py-3.5 bg-[#070B14] text-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#0052FF]/20 border border-[#0052FF]/40 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4 text-blue-300" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm leading-tight truncate flex items-center gap-2">
                    <span>Support Inbox</span>
                    {totalAdminUnread > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#26A17B] text-white font-mono text-[10px] font-bold leading-none tabular-nums">
                        {totalAdminUnread}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-emerald-300 truncate flex items-center gap-1.5 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#26A17B] shrink-0" />
                    <span>Live support inbox</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowNewChatPicker((v) => !v);
                  setNewChatSearch('');
                }}
                title="Start chat with a client"
                className="w-8.5 h-8.5 rounded-xl bg-white/10 hover:bg-[#0052FF] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                aria-label="Start new conversation"
              >
                {showNewChatPicker ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              </button>
            </div>

            {/* New Chat Client Picker */}
            {showNewChatPicker && (
              <div className="p-3 bg-blue-50/70 dark:bg-blue-950/30 border-b border-blue-200/70 dark:border-blue-900/50 space-y-2 shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={newChatSearch}
                    onChange={(e) => setNewChatSearch(e.target.value)}
                    placeholder="Pick client by name or email..."
                    autoFocus
                    className="w-full pl-8.5 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-[#0052FF]"
                  />
                </div>
                <div className="max-h-44 overflow-y-auto space-y-1">
                  {availableClientsForNewChat.length === 0 ? (
                    <div className="py-3 text-center text-[11px] text-slate-500">
                      No matching clients found.
                    </div>
                  ) : (
                    availableClientsForNewChat.map((u) => (
                      <button
                        key={u.uid}
                        type="button"
                        onClick={() => {
                          setSelectedClientUid(u.uid);
                          setShowNewChatPicker(false);
                          setNewChatSearch('');
                        }}
                        className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-white dark:hover:bg-slate-800/80 text-left transition-colors cursor-pointer"
                      >
                        <div
                          className={`w-7 h-7 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${getAvatarTone(
                            u.uid
                          )}`}
                        >
                          {getInitials(u.displayName, u.email)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">{u.displayName}</div>
                          <div className="text-[10.5px] text-slate-500 truncate">{u.email}</div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Search & Filter */}
            <div className="p-3 border-b border-slate-100 dark:border-slate-800/80 space-y-2.5 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search chats..."
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-100/85 dark:bg-slate-800/70 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0052FF]/25"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100/85 dark:bg-slate-800/70 text-[10.5px] font-semibold">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'unread', label: `Unread${unreadThreadsCount > 0 ? ` (${unreadThreadsCount})` : ''}` },
                    { id: 'open', label: `Open${openThreadsCount > 0 ? ` (${openThreadsCount})` : ''}` },
                    { id: 'resolved', label: 'Done' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`flex-1 py-1.5 px-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      filter === tab.id
                        ? 'bg-white dark:bg-slate-700 text-[#070B14] dark:text-white shadow-xs'
                        : 'text-slate-500 hover:text-[#070B14] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Thread List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70 overscroll-contain">
              {filteredChats.length === 0 ? (
                <div className="p-8 text-center">
                  <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto mb-3">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div className="font-semibold text-sm text-[#070B14] dark:text-white">
                    {chats.length === 0 ? 'No client messages yet' : 'No matching chats'}
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {chats.length === 0
                      ? 'When clients send a support message, it will appear here in real time.'
                      : 'Try another search term or switch filters.'}
                  </p>
                </div>
              ) : (
                filteredChats.map((chat) => {
                  const isActive = selectedClientUid === chat.clientUid;
                  const hasUnread = chat.unreadForAdmin > 0;

                  return (
                    <button
                      key={chat.clientUid}
                      type="button"
                      onClick={() => setSelectedClientUid(chat.clientUid)}
                      className={`w-full px-3.5 py-3 flex items-start gap-3 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-blue-50/90 dark:bg-[#0052FF]/15 border-l-3 border-[#0052FF]'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 border-l-3 border-transparent'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <div
                          className={`w-10.5 h-10.5 rounded-full font-display font-bold text-xs flex items-center justify-center shadow-xs ${getAvatarTone(
                            chat.clientUid
                          )}`}
                        >
                          {getInitials(chat.clientName, chat.clientEmail)}
                        </div>
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-[#0B101B] ${
                            chat.status === 'resolved' ? 'bg-slate-400' : 'bg-[#26A17B]'
                          }`}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-sm truncate ${
                              hasUnread
                                ? 'font-bold text-[#070B14] dark:text-white'
                                : 'font-semibold text-[#070B14] dark:text-slate-100'
                            }`}
                          >
                            {chat.clientName}
                          </span>
                          <span
                            className={`text-[10.5px] shrink-0 font-mono tabular-nums ${
                              hasUnread ? 'text-[#26A17B] font-semibold' : 'text-slate-400'
                            }`}
                          >
                            {formatRelativeTime(chat.lastMessageAt)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 mt-1">
                          <span
                            className={`text-xs truncate ${
                              hasUnread
                                ? 'font-medium text-[#070B14] dark:text-slate-200'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {chat.lastSenderRole === 'admin' && (
                              <span className="text-[#0052FF] dark:text-blue-400 font-medium">You: </span>
                            )}
                            {chat.lastMessage || 'No messages yet'}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {chat.status === 'resolved' && !hasUnread && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
                            )}
                            {hasUnread && (
                              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#26A17B] text-white font-mono text-[10.5px] font-bold flex items-center justify-center tabular-nums">
                                {chat.unreadForAdmin > 99 ? '99+' : chat.unreadForAdmin}
                              </span>
                            )}
                          </div>
                        </div>

                        {chat.assignedAdminName && (
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded-md truncate max-w-[160px]">
                              <UserCheck className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">
                                {getFirstName(chat.assignedAdminName)}
                              </span>
                            </span>
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>
        )}

        {/* ================= RIGHT CHAT WORKSPACE ================= */}
        <section
          className={`${
            showChatPaneOnMobile ? 'flex' : 'hidden lg:flex'
          } flex-1 min-w-0 flex-col bg-[#F4F6FA] dark:bg-[#070B14]`}
        >
          {isAdmin && !selectedClientUid ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-center mb-4">
                <MessageSquare className="w-7 h-7 text-[#0052FF] dark:text-blue-400" />
              </div>
              <h2 className="font-display font-bold text-xl text-[#070B14] dark:text-white">
                BYOX Live Support Inbox
              </h2>
              <p className="text-sm text-slate-500 max-w-md mt-1.5 leading-relaxed">
                Select any client conversation on the left to reply directly in real time, or start a new chat with the{' '}
                <span className="font-semibold text-[#070B14] dark:text-white">+</span> button.
              </p>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="px-3.5 sm:px-5 py-3 bg-white dark:bg-[#0B101B] border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2.5 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setSelectedClientUid(null)}
                      className="lg:hidden p-1.5 -ml-1 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                      aria-label="Back to inbox list"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                  )}

                  {isAdmin ? (
                    <div
                      className={`w-10 h-10 rounded-full font-display font-bold text-xs flex items-center justify-center shrink-0 shadow-xs ${getAvatarTone(
                        selectedClientUid || 'client'
                      )}`}
                    >
                      {getInitials(
                        activeChatMeta?.clientName || 'Client',
                        activeChatMeta?.clientEmail || ''
                      )}
                    </div>
                  ) : (
                    <div className="relative w-10 h-10 rounded-xl bg-[#070B14] dark:bg-white/10 border border-slate-200/60 dark:border-white/15 flex items-center justify-center shrink-0">
                      <ByoxIcon sizeClass="w-6 h-6" dark />
                      <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-[#0B101B] bg-[#26A17B]" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-sm sm:text-[15px] text-[#070B14] dark:text-white truncate">
                        {isAdmin ? activeChatMeta?.clientName || 'Client' : 'BYOX Support Desk'}
                      </span>
                      {activeChatMeta?.status === 'resolved' && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                          Resolved
                        </span>
                      )}
                    </div>
                    <div className="text-[11.5px] text-slate-500 truncate flex items-center gap-1.5">
                      {isAdmin ? (
                        activeChatMeta?.clientEmail || 'Client conversation'
                      ) : (
                        <>
                          <span className="w-1.5 h-1.5 rounded-full bg-[#26A17B] inline-block shrink-0" />
                          <span>
                            {assignedAdminName
                              ? `Assigned to ${assignedAdminName} · Live support`
                              : 'Online · Direct team support'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Header Right Actions */}
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">

                  {/* Admin: Profile & Resolve */}
                  {isAdmin && (
                    <>
                      {matchedUserProfile && onInspectUser && (
                        <button
                          type="button"
                          onClick={() => onInspectUser(matchedUserProfile)}
                          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0052FF] transition-colors cursor-pointer"
                        >
                          <User className="w-3.5 h-3.5" />
                          Profile
                        </button>
                      )}
                      {chatDocExistsForAdmin && (
                        <button
                          type="button"
                          disabled={statusBusy}
                          onClick={handleToggleStatus}
                          className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                            activeChatMeta?.status === 'resolved'
                              ? 'bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-[#26A17B] hover:bg-[#1E8A68] text-white'
                          }`}
                        >
                          {activeChatMeta?.status === 'resolved' ? (
                            <>
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Reopen</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Resolve</span>
                            </>
                          )}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Admin Assignment Bar */}
              {isAdmin && chatDocExistsForAdmin && (
                <div className="px-3.5 sm:px-5 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 bg-slate-50/90 dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {assignedAdminName ? `Assigned to: ${assignedAdminName}` : 'Unassigned conversation'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="relative" ref={assignMenuRef}>
                      <button
                        type="button"
                        disabled={assignBusy}
                        onClick={() => setShowAssignMenu((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[#0052FF] text-[11px] font-semibold text-[#070B14] dark:text-slate-100 cursor-pointer disabled:opacity-60"
                      >
                        <span>{assignedAdminName ? 'Reassign' : 'Assign Agent'}</span>
                        <ChevronDown className="w-3 h-3" />
                      </button>

                      {showAssignMenu && (
                        <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-30">
                          <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Assign to admin
                          </div>
                          {adminList.map((adm) => {
                            const selected = activeChatMeta?.assignedAdminId === adm.uid;
                            return (
                              <button
                                key={adm.uid}
                                type="button"
                                onClick={() => handleAssignTo(adm)}
                                className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer ${
                                  selected ? 'text-[#0052FF] font-semibold' : 'text-[#070B14] dark:text-slate-200'
                                }`}
                              >
                                <span className="truncate">
                                  {adm.displayName} {adm.uid === profile.uid ? '(You)' : ''}
                                </span>
                                {selected && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {activeChatMeta?.assignedAdminId !== profile.uid && (
                      <button
                        type="button"
                        disabled={assignBusy}
                        onClick={() => handleAssignTo(profile)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0052FF] hover:bg-[#0044D4] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {assignBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <UserCheck className="w-3 h-3" />
                        )}
                        <span>Assign to Me</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Message Canvas */}
              <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-2.5 overscroll-contain bg-[radial-gradient(#cbd5e1_0.7px,transparent_0.7px)] dark:bg-[radial-gradient(#1e293b_0.8px,transparent_0.8px)] [background-size:18px_18px]">
                {messagesLoading ? (
                  <div className="h-full flex items-center justify-center text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                    <span className="text-xs font-medium">Loading conversation…</span>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center max-w-md mx-auto text-center py-6">
                    <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-center mb-3">
                      <MessageSquare className="w-5 h-5 text-[#0052FF] dark:text-blue-400" />
                    </div>
                    <h3 className="font-display font-bold text-base text-[#070B14] dark:text-white">
                      {isAdmin
                        ? `Start a conversation with ${activeChatMeta?.clientName || 'this client'}`
                        : 'Chat directly with BYOX Support'}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {isAdmin
                        ? 'Send a direct reply to this client. Messages deliver instantly in real time.'
                        : 'Send a message anytime — our team receives it directly in the live inbox and replies here.'}
                    </p>
                    {!isAdmin && (
                      <div className="flex flex-wrap justify-center gap-2 mt-5">
                        {CLIENT_QUICK_PROMPTS.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => handleSend(prompt)}
                            className="px-3 py-2 rounded-xl bg-white dark:bg-[#0B101B] border border-slate-200 dark:border-slate-700 hover:border-[#0052FF] text-xs font-medium text-[#070B14] dark:text-slate-200 shadow-xs transition-colors cursor-pointer"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const prev = idx > 0 ? messages[idx - 1] : null;
                    const showDayDivider =
                      idx === 0 || !isSameDay(prev?.createdAt || null, msg.createdAt);
                    const isMine = isAdmin
                      ? msg.senderRole === 'admin'
                      : msg.senderRole === 'user';

                    return (
                      <React.Fragment key={msg.id}>
                        {showDayDivider && (
                          <div className="flex justify-center py-2">
                            <span className="px-3 py-1 rounded-full bg-white/90 dark:bg-[#0B101B]/90 border border-slate-200/70 dark:border-slate-800 text-[10.5px] font-semibold text-slate-500 shadow-xs">
                              {formatDayLabel(msg.createdAt)}
                            </span>
                          </div>
                        )}

                        <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[85%] sm:max-w-[72%] px-3.5 py-2.5 shadow-[0_2px_8px_-4px_rgba(7,11,20,0.16)] ${
                              isMine
                                ? 'bg-[#0052FF] text-white rounded-2xl rounded-br-sm'
                                : 'bg-white dark:bg-[#111827] text-[#070B14] dark:text-slate-100 border border-slate-200/75 dark:border-slate-800 rounded-2xl rounded-bl-sm'
                            }`}
                          >
                            {!isMine && msg.senderRole === 'admin' && (
                              <div className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400 mb-0.5">
                                <ShieldCheck className="w-3 h-3" />
                                <span>{msg.senderName} · BYOX Support</span>
                              </div>
                            )}
                            {isMine && isAdmin && msg.senderId !== profile.uid && (
                              <div className="text-[10.5px] font-semibold text-blue-100 mb-0.5">
                                Replied by {msg.senderName}
                              </div>
                            )}
                            {!isMine && isAdmin && msg.senderRole === 'user' && (
                              <div className="text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400 mb-0.5">
                                {msg.senderName}
                              </div>
                            )}

                            <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap break-words">
                              {msg.text}
                            </p>

                            <div
                              className={`flex items-center justify-end gap-1 mt-1 text-[10px] font-mono tabular-nums ${
                                isMine ? 'text-blue-100/90' : 'text-slate-400'
                              }`}
                            >
                              <span>{formatMessageTime(msg.createdAt)}</span>
                              {isMine && <CheckCheck className="w-3.5 h-3.5" />}
                            </div>
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })
                )}

                <div ref={endRef} />
              </div>

              {/* Admin Templates Drawer (Zero API Key Needed) */}
              {isAdmin && showTemplates && (
                <div className="px-3 sm:px-4 py-3 bg-slate-50/95 dark:bg-[#080C15] border-t border-slate-200/80 dark:border-slate-800 space-y-2.5 max-h-[240px] overflow-y-auto shrink-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1">
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'deposits', label: 'Deposits' },
                          { id: 'orders', label: 'Orders' },
                          { id: 'replacements', label: 'Replacements' },
                          { id: 'pricing', label: 'Pricing' },
                        ] as const
                      ).map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setTemplateCategory(cat.id)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            templateCategory === cat.id
                              ? 'bg-[#070B14] dark:bg-[#0052FF] text-white'
                              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 hover:border-[#0052FF]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="inline-flex p-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[10.5px] font-semibold">
                        <button
                          type="button"
                          onClick={() => setTemplateLang('hi')}
                          className={`px-2 py-0.5 rounded cursor-pointer ${
                            templateLang === 'hi'
                              ? 'bg-white dark:bg-slate-700 text-[#070B14] dark:text-white shadow-xs'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          Hinglish
                        </button>
                        <button
                          type="button"
                          onClick={() => setTemplateLang('en')}
                          className={`px-2 py-0.5 rounded cursor-pointer ${
                            templateLang === 'en'
                              ? 'bg-white dark:bg-slate-700 text-[#070B14] dark:text-white shadow-xs'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          English
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowTemplates(false)}
                        aria-label="Close templates"
                        className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {ADMIN_REPLY_TEMPLATES.filter(
                      (tpl) => templateCategory === 'all' || tpl.category === templateCategory
                    ).map((tpl) => {
                      const clientFirst = getFirstName(activeChatMeta?.clientName || 'there');
                      const walletVal = Number(matchedUserProfile?.walletUsd || 0).toFixed(2);
                      const filled = (templateLang === 'hi' ? tpl.hi : tpl.en)
                        .replace(/\{name\}/g, clientFirst)
                        .replace(/\{wallet\}/g, walletVal);
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => {
                            stopTypewriter();
                            lastGeneratedDraftRef.current = '';
                            setDraft(filled);
                            setShowTemplates(false);
                            inputRef.current?.focus();
                          }}
                          className="text-left p-2.5 rounded-xl bg-white dark:bg-[#0D1320] border border-slate-200/80 dark:border-slate-800 hover:border-[#0052FF] dark:hover:border-blue-500 transition-colors cursor-pointer group"
                        >
                          <div className="text-[11.5px] font-semibold text-[#070B14] dark:text-slate-100 group-hover:text-[#0052FF] dark:group-hover:text-blue-400">
                            {tpl.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 leading-snug">
                            {filled}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Admin AI Msg Maker & Quick Replies Strip */}
              {isAdmin && (
                <div className="px-3 sm:px-4 pt-2 pb-1.5 bg-white dark:bg-[#0B101B] border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-1.5 overflow-x-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowTemplates((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                      showTemplates
                        ? 'bg-[#070B14] dark:bg-white text-white dark:text-[#070B14]'
                        : 'bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60'
                    }`}
                    title="Instant reply templates in Hinglish & English (no API key required)"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Templates</span>
                  </button>

                  <button
                    type="button"
                    disabled={aiDrafting}
                    onClick={() => handleGenerateAiDraft('match')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#0052FF] to-indigo-600 hover:from-[#0044D4] hover:to-indigo-700 text-white text-[11px] font-bold whitespace-nowrap shadow-xs transition-all cursor-pointer disabled:opacity-65 shrink-0"
                    title="Auto-write a reply to the customer's question inside the box"
                  >
                    {aiDrafting && aiDraftingStyle === 'match' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {aiDrafting && aiDraftingStyle === 'match'
                        ? 'Writing…'
                        : isTypingDraft
                        ? 'Typing…'
                        : 'AI Msg Maker'}
                    </span>
                  </button>

                  {(
                    [
                      { id: 'hinglish', label: 'Hinglish' },
                      { id: 'english', label: 'English' },
                      { id: 'short', label: 'Short' },
                    ] as const
                  ).map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      disabled={aiDrafting}
                      onClick={() => handleGenerateAiDraft(chip.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      {aiDrafting && aiDraftingStyle === chip.id && (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      )}
                      <span>{chip.label}</span>
                    </button>
                  ))}

                  {messages.length > 0 && (
                    <>
                      <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" />
                      {ADMIN_QUICK_REPLIES.map((reply) => (
                        <button
                          key={reply}
                          type="button"
                          onClick={() => {
                            stopTypewriter();
                            lastGeneratedDraftRef.current = '';
                            setDraft(reply);
                            inputRef.current?.focus();
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-[#0052FF] dark:hover:text-blue-300 text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap transition-colors cursor-pointer shrink-0"
                        >
                          {reply.slice(0, 32)}…
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}

              {/* Message Composer */}
              <div className="px-3 sm:px-4 py-3 bg-white dark:bg-[#0B101B] border-t border-slate-200/70 dark:border-slate-800 shrink-0">
                <div className="flex items-end gap-2">
                  {isAdmin && (
                    <button
                      type="button"
                      disabled={aiDrafting}
                      onClick={() => handleGenerateAiDraft('match')}
                      title="Click to write reply with AI Msg Maker (no auto-send)"
                      aria-label="Write reply with AI Msg Maker"
                      className="w-11 h-11 rounded-full bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/70 text-indigo-600 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/60 flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {aiDrafting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  <textarea
                    ref={inputRef}
                    rows={1}
                    maxLength={1200}
                    value={draft}
                    onChange={(e) => {
                      if (isTypingDraft) stopTypewriter();
                      setDraft(e.target.value);
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder={
                      isAdmin
                        ? 'Type a reply or click AI Msg Maker to write it for you…'
                        : 'Type your message…'
                    }
                    className="flex-1 min-h-[42px] max-h-28 px-4 py-2.5 rounded-2xl bg-slate-100/90 dark:bg-slate-800/80 border border-transparent focus:border-[#0052FF] focus:bg-white dark:focus:bg-slate-900 text-sm resize-none focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    disabled={!draft.trim() || sending}
                    onClick={() => handleSend()}
                    aria-label="Send message"
                    className="w-11 h-11 rounded-full bg-[#0052FF] hover:bg-[#0044D4] disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed shadow-[0_8px_18px_-6px_rgba(0,82,255,0.6)] disabled:shadow-none"
                  >
                    {sending ? (
                      <Loader2 className="w-4.5 h-4.5 animate-spin" />
                    ) : (
                      <Send className="w-4.5 h-4.5" />
                    )}
                  </button>
                </div>
                <div className="flex items-center justify-between mt-1.5 px-1 text-[10.5px] text-slate-400">
                  <span>
                    {isAdmin
                      ? 'Tip: Type a short note + click AI Msg Maker to rewrite, or click directly to draft'
                      : 'Enter to send · Shift+Enter for new line'}
                  </span>
                  <span className="font-mono tabular-nums">{draft.length}/1200</span>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Collapsible Legacy Tickets (only rendered for clients who have previous tickets) */}
      {!isAdmin && legacyTickets.length > 0 && (
        <div className="bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowLegacyTickets((v) => !v)}
            className="w-full px-5 py-3.5 flex items-center justify-between text-left text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
          >
            <span>Previous Ticket History ({legacyTickets.length})</span>
            <span className="text-xs text-[#0052FF] dark:text-blue-400">{showLegacyTickets ? 'Hide' : 'View'}</span>
          </button>
          {showLegacyTickets && (
            <div className="px-5 pb-4 space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-3">
              {legacyTickets.map((tkt) => (
                <div
                  key={tkt.id}
                  className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs sm:text-sm">{tkt.subject}</span>
                    <span
                      className={`text-[11px] font-semibold capitalize ${
                        tkt.status === 'resolved' ? 'text-emerald-600' : 'text-amber-600'
                      }`}
                    >
                      {tkt.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{tkt.message}</p>
                  <div className="text-[10.5px] text-slate-400 mt-1">
                    {formatRelativeTime(tkt.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
