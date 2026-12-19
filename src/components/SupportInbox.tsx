import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  Download,
  FileText,
  Film,
  Headphones,
  Loader2,
  MessageSquare,
  Paperclip,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ChatAttachment,
  ChatAttachmentKind,
  SupportChat,
  SupportChatMessage,
  SupportTicket,
  UserProfile,
} from '../types';
import {
  assignSupportChatToAdmin,
  markSupportChatRead,
  MAX_SUPPORT_MEDIA_BYTES,
  requestSupportAgentHandoff,
  saveSupportAiReply,
  sendSupportChatMessage,
  setSupportChatAiMode,
  setSupportChatStatus,
  subscribeChatMessages,
  uploadSupportAttachment,
} from '../lib/store';
import { formatRelativeTime } from '../data/catalog';
import { ByoxIcon } from './BrandMark';

const ACCEPT_MEDIA_TYPES =
  'image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.m4v,.pdf,.txt,.csv,.doc,.docx,.xls,.xlsx,.zip';

const ALLOWED_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.gif',
  '.mp4', '.webm', '.mov', '.m4v',
  '.pdf', '.txt', '.csv', '.doc', '.docx', '.xls', '.xlsx', '.zip',
]);

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

function detectFileKind(file: File): ChatAttachmentKind {
  const mime = (file.type || '').toLowerCase();
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  const ext = getFileExtension(file.name || '');
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) return 'image';
  if (['.mp4', '.webm', '.mov', '.m4v'].includes(ext)) return 'video';
  return 'file';
}

function isAllowedMediaFile(file: File): boolean {
  const ext = getFileExtension(file.name || '');
  if (ext && ALLOWED_EXTENSIONS.has(ext)) return true;
  const mime = (file.type || '').toLowerCase();
  return (
    mime === 'image/png' ||
    mime === 'image/jpeg' ||
    mime === 'image/webp' ||
    mime === 'image/gif' ||
    mime === 'video/mp4' ||
    mime === 'video/webm' ||
    mime === 'video/quicktime' ||
    mime === 'application/pdf' ||
    mime === 'text/plain' ||
    mime === 'text/csv' ||
    mime === 'application/zip'
  );
}

function buildDownloadUrl(att: ChatAttachment): string {
  return `${att.url}?download=1&name=${encodeURIComponent(att.name)}`;
}

function formatMessageForAi(m: SupportChatMessage): string {
  if (m.text && m.text.trim()) return m.text;
  if (m.attachment) {
    const label = m.attachment.kind === 'image' ? 'screenshot/image' : m.attachment.kind;
    return `[Attached ${label}: ${m.attachment.name}]`;
  }
  return '';
}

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
  'Meta Black Hat account ka price aur replacements batao',
  'USDT deposit kitne der me verify hota hai?',
  '2K Verified BM aur 250 Limit BM me kya difference hai?',
  'I want to connect to a live agent',
];

const ADMIN_QUICK_REPLIES = [
  'We are checking your USDT deposit now — update shortly.',
  'Please share your Business Manager (BM) ID to proceed.',
  'Your order is active. Please check your dashboard.',
  'Replacement request received — issuing a fresh account soon.',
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
  const [filter, setFilter] = useState<'all' | 'unread' | 'needs_agent' | 'resolved'>('all');
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);
  const [draftingAi, setDraftingAi] = useState(false);
  const [handoffBusy, setHandoffBusy] = useState(false);
  const [assignBusy, setAssignBusy] = useState(false);
  const [showAssignMenu, setShowAssignMenu] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [showNewChatPicker, setShowNewChatPicker] = useState(false);
  const [newChatSearch, setNewChatSearch] = useState('');
  const [showLegacyTickets, setShowLegacyTickets] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; name: string; downloadUrl: string } | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const assignMenuRef = useRef<HTMLDivElement | null>(null);
  const dragDepthRef = useRef(0);
  const lastReadMarkRef = useRef<string>('');

  // Generate / clean up object URL preview for staged images
  useEffect(() => {
    if (!pendingFile) {
      setPendingPreviewUrl(null);
      return;
    }
    const kind = detectFileKind(pendingFile);
    if (kind !== 'image' && kind !== 'video') {
      setPendingPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(pendingFile);
    setPendingPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [pendingFile]);

  // Close lightbox on Escape
  useEffect(() => {
    if (!lightboxImage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxImage]);

  // Clear staged attachment when switching conversations
  useEffect(() => {
    setPendingFile(null);
    setIsDragging(false);
    dragDepthRef.current = 0;
  }, [selectedClientUid]);

  const stageAttachmentFile = (rawFile: File | null | undefined) => {
    if (!rawFile) return;
    if (rawFile.size <= 0) {
      onNotify('Selected file is empty.');
      return;
    }
    if (rawFile.size > MAX_SUPPORT_MEDIA_BYTES) {
      onNotify('File is too large. Maximum allowed size is 25 MB.');
      return;
    }
    if (!isAllowedMediaFile(rawFile)) {
      onNotify('Unsupported file type. Share screenshots, videos (MP4/WebM/MOV), PDF, docs, TXT, CSV, or ZIP.');
      return;
    }
    // Give pasted clipboard blobs without a proper name a clean timestamped filename
    let fileToStage = rawFile;
    if (!rawFile.name || rawFile.name === 'image.png' || !getFileExtension(rawFile.name)) {
      const mimeToExt: Record<string, string> = {
        'image/png': '.png',
        'image/jpeg': '.jpg',
        'image/webp': '.webp',
        'image/gif': '.gif',
        'video/mp4': '.mp4',
        'video/webm': '.webm',
        'video/quicktime': '.mov',
      };
      const ext = getFileExtension(rawFile.name) || mimeToExt[rawFile.type] || '.png';
      const prefix = detectFileKind(rawFile) === 'image' ? 'screenshot' : 'attachment';
      fileToStage = new File([rawFile], `${prefix}_${Date.now()}${ext}`, { type: rawFile.type });
    }
    setPendingFile(fileToStage);
    inputRef.current?.focus();
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    stageAttachmentFile(file);
  };

  const handleComposerPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const fileItem = items.find((item) => item.kind === 'file');
    if (fileItem) {
      const file = fileItem.getAsFile();
      if (file) {
        e.preventDefault();
        stageAttachmentFile(file);
      }
    }
  };

  const handleDragEnter = (e: React.DragEvent<HTMLElement>) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (e: React.DragEvent<HTMLElement>) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragLeave = (e: React.DragEvent<HTMLElement>) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    stageAttachmentFile(file);
  };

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
        aiEnabled: false,
        assignedAdminId: profile.uid,
        assignedAdminName: profile.displayName,
        handoffRequested: false,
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

  // Auto-scroll to latest message or typing bubble
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, selectedClientUid, aiThinking]);

  const totalAdminUnread = useMemo(
    () => chats.reduce((sum, c) => sum + (c.unreadForAdmin > 0 ? c.unreadForAdmin : 0), 0),
    [chats]
  );

  const unreadThreadsCount = useMemo(
    () => chats.filter((c) => c.unreadForAdmin > 0).length,
    [chats]
  );

  const needsAgentCount = useMemo(
    () =>
      chats.filter(
        (c) =>
          c.status !== 'resolved' &&
          (c.handoffRequested || (c.aiEnabled === false && !c.assignedAdminId))
      ).length,
    [chats]
  );

  const filteredChats = useMemo(() => {
    const q = search.trim().toLowerCase();
    return chats.filter((c) => {
      if (filter === 'unread' && c.unreadForAdmin <= 0) return false;
      if (
        filter === 'needs_agent' &&
        !(
          c.status !== 'resolved' &&
          (c.handoffRequested || (c.aiEnabled === false && !c.assignedAdminId))
        )
      ) {
        return false;
      }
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
  const isAiActive = activeChatMeta ? activeChatMeta.aiEnabled !== false : !isAdmin;
  const isHandoffPending = Boolean(activeChatMeta?.handoffRequested);
  const assignedAdminName = activeChatMeta?.assignedAdminName || '';

  const triggerAiAutoReply = async (userMessageText: string, priorHistory: SupportChatMessage[]) => {
    setAiThinking(true);
    try {
      const res = await fetch('/api/support-ai/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName: profile.displayName || 'there',
          userMessage: userMessageText,
          history: priorHistory.slice(-10).map((m) => ({
            senderRole: m.senderRole,
            senderName: m.senderName,
            text: formatMessageForAi(m),
          })),
          walletUsd: profile.walletUsd,
          accountsIssued: profile.accountsIssued,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        shouldConnectAgent?: boolean;
        error?: string;
      };
      if (!res.ok || !data.reply) {
        onNotify(data.error || 'Instant AI reply is temporarily unavailable. An admin will reply shortly.');
        return;
      }

      const saved = await saveSupportAiReply({
        actor: profile,
        chatClientUid: profile.uid,
        replyText: data.reply,
      });

      if (saved && data.shouldConnectAgent) {
        await requestSupportAgentHandoff(profile);
        onNotify('Connecting you to a live BYOX agent…');
      }
    } catch {
      onNotify('Unable to reach instant AI right now. Our team has received your message.');
    } finally {
      setAiThinking(false);
    }
  };

  const handleSend = async (customText?: string) => {
    const text = (customText ?? draft).trim();
    const fileToUpload = customText === undefined ? pendingFile : null;
    if ((!text && !fileToUpload) || sending || uploading || !selectedClientUid) return;

    const targetName = isAdmin
      ? activeChatMeta?.clientName || matchedUserProfile?.displayName || 'Client'
      : profile.displayName || 'Client';
    const targetEmail = isAdmin
      ? activeChatMeta?.clientEmail || matchedUserProfile?.email || ''
      : profile.email;

    const priorHistory = messages;
    const shouldRunAi =
      !isAdmin &&
      (clientChat ? clientChat.aiEnabled !== false && !clientChat.handoffRequested : true);

    setSending(true);
    let uploadedAttachment: ChatAttachment | undefined;
    try {
      if (fileToUpload) {
        setUploading(true);
        uploadedAttachment = await uploadSupportAttachment(fileToUpload);
        setUploading(false);
      }

      await sendSupportChatMessage({
        sender: profile,
        chatClientUid: selectedClientUid,
        clientName: targetName,
        clientEmail: targetEmail,
        text,
        attachment: uploadedAttachment,
      });

      if (customText === undefined) {
        setDraft('');
        setPendingFile(null);
      }
      inputRef.current?.focus();

      if (shouldRunAi) {
        const aiPromptText =
          text ||
          (uploadedAttachment
            ? `[Customer attached a ${uploadedAttachment.kind === 'image' ? 'screenshot/image' : uploadedAttachment.kind}: ${uploadedAttachment.name}]`
            : '');
        if (aiPromptText) {
          void triggerAiAutoReply(aiPromptText, priorHistory);
        }
      }
    } catch (err) {
      setUploading(false);
      onNotify(err instanceof Error ? err.message : 'Message failed to send. Please retry.');
    } finally {
      setSending(false);
    }
  };

  const handleConnectAgent = async () => {
    if (isAdmin || handoffBusy) return;
    setHandoffBusy(true);
    try {
      await requestSupportAgentHandoff(profile);
      onNotify('Request sent — connecting you to a live BYOX agent now.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not request an agent right now.');
    } finally {
      setHandoffBusy(false);
    }
  };

  const handleAssignTo = async (assignee: Pick<UserProfile, 'uid' | 'displayName'>) => {
    if (!isAdmin || !selectedClientUid || !chatDocExistsForAdmin || assignBusy) return;
    setAssignBusy(true);
    setShowAssignMenu(false);
    try {
      await assignSupportChatToAdmin(profile, selectedClientUid, assignee);
      onNotify(`Assigned to ${assignee.displayName} (Manual mode).`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not assign conversation.');
    } finally {
      setAssignBusy(false);
    }
  };

  const handleToggleAiMode = async (enabled: boolean) => {
    if (!isAdmin || !selectedClientUid || !chatDocExistsForAdmin || assignBusy) return;
    setAssignBusy(true);
    setShowAssignMenu(false);
    try {
      await setSupportChatAiMode(profile, selectedClientUid, enabled);
      onNotify(
        enabled
          ? 'Handed back to BYOX AI — instant replies enabled.'
          : `Connected manually to ${profile.displayName}.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not switch chat mode.');
    } finally {
      setAssignBusy(false);
    }
  };

  const handleAdminDraftAiReply = async () => {
    if (!isAdmin || !selectedClientUid || draftingAi) return;
    const latestCustomerMsg = [...messages].reverse().find((m) => m.senderRole === 'user');
    if (!latestCustomerMsg) {
      onNotify('Wait for a client message first to generate a reply draft.');
      return;
    }
    setDraftingAi(true);
    try {
      const res = await fetch('/api/support-ai/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName: activeChatMeta?.clientName || 'there',
          userMessage: formatMessageForAi(latestCustomerMsg),
          history: messages.slice(-10).map((m) => ({
            senderRole: m.senderRole,
            senderName: m.senderName,
            text: formatMessageForAi(m),
          })),
          walletUsd: matchedUserProfile?.walletUsd,
          accountsIssued: matchedUserProfile?.accountsIssued,
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        onNotify(data.error || 'Could not draft a reply right now.');
        return;
      }
      setDraft(data.reply);
      inputRef.current?.focus();
    } catch {
      onNotify('Unable to reach AI assistant right now.');
    } finally {
      setDraftingAi(false);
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
                    <span className="w-1.5 h-1.5 rounded-full bg-[#26A17B] animate-pulse shrink-0" />
                    <span>Auto-AI sending live (1–3s)</span>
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
                    { id: 'all', label: `All` },
                    { id: 'unread', label: `Unread${unreadThreadsCount > 0 ? ` (${unreadThreadsCount})` : ''}` },
                    { id: 'needs_agent', label: `Agent${needsAgentCount > 0 ? ` (${needsAgentCount})` : ''}` },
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
                        : tab.id === 'needs_agent' && needsAgentCount > 0
                        ? 'text-amber-600 dark:text-amber-400'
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
                      ? 'Built-in AI replies automatically until an admin assigns a chat manually.'
                      : 'Try another search term or switch filters.'}
                  </p>
                </div>
              ) : (
                filteredChats.map((chat) => {
                  const isActive = selectedClientUid === chat.clientUid;
                  const hasUnread = chat.unreadForAdmin > 0;
                  const threadAi = chat.aiEnabled !== false;
                  const threadNeedsAgent =
                    chat.status !== 'resolved' &&
                    (chat.handoffRequested || (!threadAi && !chat.assignedAdminId));

                  return (
                    <button
                      key={chat.clientUid}
                      type="button"
                      onClick={() => setSelectedClientUid(chat.clientUid)}
                      className={`w-full px-3.5 py-3 flex items-start gap-3 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-blue-50/90 dark:bg-[#0052FF]/15 border-l-3 border-[#0052FF]'
                          : threadNeedsAgent
                          ? 'bg-amber-50/50 dark:bg-amber-950/15 hover:bg-amber-50 dark:hover:bg-amber-950/25 border-l-3 border-amber-500'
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
                            chat.status === 'resolved'
                              ? 'bg-slate-400'
                              : threadNeedsAgent
                              ? 'bg-amber-500'
                              : threadAi
                              ? 'bg-indigo-500'
                              : 'bg-[#26A17B]'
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
                            {chat.lastSenderRole === 'ai' && (
                              <span className="text-indigo-600 dark:text-indigo-400 font-medium">AI: </span>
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

                        {/* Mode indicator line */}
                        <div className="mt-1.5 flex items-center gap-1.5">
                          {threadNeedsAgent ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-100/80 dark:bg-amber-950/60 px-1.5 py-0.5 rounded-md">
                              <Headphones className="w-2.5 h-2.5" />
                              Needs agent
                            </span>
                          ) : threadAi ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 px-1.5 py-0.5 rounded-md">
                              <Sparkles className="w-2.5 h-2.5" />
                              AI Auto-Reply
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded-md truncate max-w-[160px]">
                              <UserCheck className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">
                                Agent: {getFirstName(chat.assignedAdminName || 'Assigned')}
                              </span>
                            </span>
                          )}
                        </div>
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
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`${
            showChatPaneOnMobile ? 'flex' : 'hidden lg:flex'
          } relative flex-1 min-w-0 flex-col bg-[#F4F6FA] dark:bg-[#070B14]`}
        >
          {/* Drag-and-drop overlay */}
          {isDragging && (!isAdmin || selectedClientUid) && (
            <div className="pointer-events-none absolute inset-3 z-40 rounded-2xl border-2 border-dashed border-[#0052FF] bg-blue-50/90 dark:bg-blue-950/85 backdrop-blur-xs flex flex-col items-center justify-center text-center p-6">
              <div className="w-14 h-14 rounded-2xl bg-[#0052FF] text-white flex items-center justify-center shadow-lg mb-3">
                <Upload className="w-6 h-6" />
              </div>
              <div className="font-display font-bold text-base text-[#070B14] dark:text-white">
                Drop screenshot, video, or file to share
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                Images, MP4/WebM/MOV videos, PDF, docs, TXT, CSV, or ZIP · Max 25 MB
              </p>
            </div>
          )}
          {isAdmin && !selectedClientUid ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-white dark:bg-[#0B101B] border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-center mb-4">
                <MessageSquare className="w-7 h-7 text-[#0052FF]" />
              </div>
              <h2 className="font-display font-bold text-xl text-[#070B14] dark:text-white">
                BYOX AI + Live Support Inbox
              </h2>
              <p className="text-sm text-slate-500 max-w-md mt-1.5 leading-relaxed">
                Built-in AI replies instantly to clients until an admin clicks{' '}
                <span className="font-semibold text-[#070B14] dark:text-white">Assign to Me</span>{' '}
                or sends a manual reply. You can hand any chat back to AI anytime.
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
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-[#0B101B] ${
                          isHandoffPending
                            ? 'bg-amber-500 animate-pulse'
                            : isAiActive
                            ? 'bg-indigo-500'
                            : 'bg-[#26A17B]'
                        }`}
                      />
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
                      ) : isHandoffPending ? (
                        <>
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse inline-block shrink-0" />
                          <span className="text-amber-600 dark:text-amber-400 font-medium">
                            Connecting to a live agent…
                          </span>
                        </>
                      ) : isAiActive ? (
                        <>
                          <span className="w-1.5 h-1.5 rounded-full bg-[#26A17B] inline-block shrink-0" />
                          <span>Online · Replies instantly 24/7</span>
                        </>
                      ) : (
                        <>
                          <span className="w-1.5 h-1.5 rounded-full bg-[#26A17B] inline-block shrink-0" />
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                            Connected to {assignedAdminName || 'Support Agent'} · Live
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Header Right Actions */}
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  {/* Client: Connect to Human Agent button */}
                  {!isAdmin && isAiActive && !isHandoffPending && (
                    <button
                      type="button"
                      disabled={handoffBusy}
                      onClick={handleConnectAgent}
                      className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0052FF] hover:text-[#0052FF] bg-white dark:bg-slate-900 text-[11px] sm:text-xs font-semibold text-[#070B14] dark:text-slate-100 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {handoffBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Headphones className="w-3.5 h-3.5 text-[#0052FF]" />
                      )}
                      <span className="hidden sm:inline">Connect to Agent</span>
                      <span className="sm:hidden">Agent</span>
                    </button>
                  )}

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

              {/* Admin AI ↔ Manual Assignment Control Strip */}
              {isAdmin && chatDocExistsForAdmin && (
                <div
                  className={`px-3.5 sm:px-5 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 ${
                    isHandoffPending
                      ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-200 dark:border-amber-900/60'
                      : isAiActive
                      ? 'bg-indigo-50/70 dark:bg-indigo-950/25 border-indigo-100 dark:border-indigo-900/40'
                      : 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-100 dark:border-emerald-900/40'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isHandoffPending ? (
                      <>
                        <Headphones className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span className="font-semibold text-amber-800 dark:text-amber-300 truncate">
                          Client requested a live agent — AI paused
                        </span>
                      </>
                    ) : isAiActive ? (
                      <>
                        <Bot className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <span className="font-semibold text-indigo-800 dark:text-indigo-300 truncate">
                          AI auto-reply active (unassigned)
                        </span>
                      </>
                    ) : (
                      <>
                        <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="font-semibold text-emerald-800 dark:text-emerald-300 truncate">
                          Manual agent: {assignedAdminName || 'Assigned'}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* Assign / Reassign dropdown */}
                    <div className="relative" ref={assignMenuRef}>
                      <button
                        type="button"
                        disabled={assignBusy}
                        onClick={() => setShowAssignMenu((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[#0052FF] text-[11px] font-semibold text-[#070B14] dark:text-slate-100 cursor-pointer disabled:opacity-60"
                      >
                        <span>{isAiActive || isHandoffPending ? 'Assign Agent' : 'Reassign'}</span>
                        <ChevronDown className="w-3 h-3" />
                      </button>

                      {showAssignMenu && (
                        <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-30">
                          <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Connect manually to
                          </div>
                          {adminList.map((adm) => {
                            const selected = activeChatMeta?.assignedAdminId === adm.uid && !isAiActive;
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

                    {isAiActive || isHandoffPending ? (
                      <button
                        type="button"
                        disabled={assignBusy}
                        onClick={() => handleAssignTo(profile)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0052FF] hover:bg-[#0044D4] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {assignBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Headphones className="w-3 h-3" />
                        )}
                        <span>{isHandoffPending ? 'Accept & Take Over' : 'Assign to Me'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={assignBusy}
                        onClick={() => handleToggleAiMode(true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {assignBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Sparkles className="w-3 h-3" />
                        )}
                        <span>Hand Back to AI</span>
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
                      <Sparkles className="w-5 h-5 text-[#0052FF]" />
                    </div>
                    <h3 className="font-display font-bold text-base text-[#070B14] dark:text-white">
                      {isAdmin
                        ? `Start a conversation with ${activeChatMeta?.clientName || 'this client'}`
                        : 'Instant AI + Live Support Team'}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {isAdmin
                        ? 'Sending a manual message automatically assigns this thread to you and pauses AI.'
                        : 'Ask anything about Meta agency accounts, BMs, USDT deposits, or replacements — get an instant reply anytime, or connect directly to a live agent.'}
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
                    const isAiMsg = msg.senderRole === 'ai';
                    // Admins see BOTH manual admin replies and AI replies on the RIGHT (support side);
                    // Only customer messages (senderRole === 'user') appear on the LEFT.
                    const isMine = isAdmin
                      ? msg.senderRole === 'admin' || msg.senderRole === 'ai'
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
                              isMine && isAiMsg
                                ? 'bg-indigo-600 text-white rounded-2xl rounded-br-sm'
                                : isMine
                                ? 'bg-[#0052FF] text-white rounded-2xl rounded-br-sm'
                                : 'bg-white dark:bg-[#111827] text-[#070B14] dark:text-slate-100 border border-slate-200/75 dark:border-slate-800 rounded-2xl rounded-bl-sm'
                            }`}
                          >
                            {/* Sender label */}
                            {isAiMsg && isAdmin && (
                              <div className="inline-flex items-center gap-1 text-[10.5px] font-bold text-indigo-100 mb-0.5">
                                <Sparkles className="w-3 h-3" />
                                <span>BYOX AI · Instant</span>
                              </div>
                            )}
                            {isAiMsg && !isAdmin && (
                              <div className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#0052FF] dark:text-blue-400 mb-0.5">
                                <span>BYOX Team</span>
                              </div>
                            )}
                            {!isMine && msg.senderRole === 'admin' && (
                              <div className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400 mb-0.5">
                                <ShieldCheck className="w-3 h-3" />
                                <span>{msg.senderName} · Live Agent</span>
                              </div>
                            )}
                            {isMine && !isAiMsg && isAdmin && msg.senderId !== profile.uid && (
                              <div className="text-[10.5px] font-semibold text-blue-100 mb-0.5">
                                Replied by {msg.senderName}
                              </div>
                            )}
                            {!isMine && isAdmin && msg.senderRole === 'user' && (
                              <div className="text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400 mb-0.5">
                                {msg.senderName}
                              </div>
                            )}

                            {/* Media Attachment (Image / Video / File) */}
                            {msg.attachment && msg.attachment.kind === 'image' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxImage({
                                    url: msg.attachment!.url,
                                    name: msg.attachment!.name,
                                    downloadUrl: buildDownloadUrl(msg.attachment!),
                                  })
                                }
                                className="block mt-1 overflow-hidden rounded-xl border border-black/10 dark:border-white/10 group cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-white/60"
                                aria-label={`View image ${msg.attachment.name}`}
                              >
                                <img
                                  src={msg.attachment.url}
                                  alt={msg.attachment.name}
                                  loading="lazy"
                                  className="max-h-64 max-w-full w-auto min-w-[140px] object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                                />
                              </button>
                            )}

                            {msg.attachment && msg.attachment.kind === 'video' && (
                              <div className="mt-1 space-y-1.5">
                                <video
                                  controls
                                  playsInline
                                  preload="metadata"
                                  src={msg.attachment.url}
                                  className="max-h-64 w-full min-w-[210px] rounded-xl bg-black"
                                />
                                <div
                                  className={`flex items-center justify-between gap-2 text-[10.5px] ${
                                    isMine ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  <span className="truncate">{msg.attachment.name}</span>
                                  <a
                                    href={buildDownloadUrl(msg.attachment)}
                                    download={msg.attachment.name}
                                    className="inline-flex items-center gap-1 font-semibold hover:underline shrink-0"
                                  >
                                    <Download className="w-3 h-3" />
                                    <span>{formatFileSize(msg.attachment.size)}</span>
                                  </a>
                                </div>
                              </div>
                            )}

                            {msg.attachment && msg.attachment.kind === 'file' && (
                              <a
                                href={buildDownloadUrl(msg.attachment)}
                                download={msg.attachment.name}
                                className={`mt-1 flex items-center gap-2.5 px-3 py-2.5 rounded-xl border transition-colors ${
                                  isMine
                                    ? 'bg-white/15 hover:bg-white/25 border-white/20 text-white'
                                    : 'bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800/90 dark:hover:bg-slate-700/80 border-slate-200/80 dark:border-slate-700 text-[#070B14] dark:text-slate-100'
                                }`}
                              >
                                <div
                                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                    isMine
                                      ? 'bg-white/20 text-white'
                                      : 'bg-blue-50 dark:bg-blue-950/60 text-[#0052FF] dark:text-blue-300'
                                  }`}
                                >
                                  <FileText className="w-4.5 h-4.5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-semibold truncate">{msg.attachment.name}</div>
                                  <div
                                    className={`text-[10.5px] font-mono tabular-nums ${
                                      isMine ? 'text-white/75' : 'text-slate-500 dark:text-slate-400'
                                    }`}
                                  >
                                    {formatFileSize(msg.attachment.size)}
                                  </div>
                                </div>
                                <Download className="w-4 h-4 shrink-0 opacity-85" />
                              </a>
                            )}

                            {msg.text && (
                              <p
                                className={`text-[13.5px] leading-relaxed whitespace-pre-wrap break-words ${
                                  msg.attachment ? 'mt-2' : ''
                                }`}
                              >
                                {msg.text}
                              </p>
                            )}

                            <div
                              className={`flex items-center justify-end gap-1 mt-1 text-[10px] font-mono tabular-nums ${
                                isMine && isAiMsg
                                  ? 'text-indigo-100/90'
                                  : isMine
                                  ? 'text-blue-100/90'
                                  : 'text-slate-400'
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

                {/* Live WhatsApp-style Typing Indicator (Client side) */}
                {!isAdmin && aiThinking && (
                  <div className="flex justify-start">
                    <div className="px-4 py-3 rounded-2xl rounded-bl-sm bg-white dark:bg-[#111827] border border-slate-200/75 dark:border-slate-800 shadow-xs inline-flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        typing
                      </span>
                      <span className="inline-flex items-center gap-1 ml-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0052FF] animate-bounce [animation-delay:-0.2s]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0052FF] animate-bounce [animation-delay:-0.1s]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0052FF] animate-bounce" />
                      </span>
                    </div>
                  </div>
                )}

                <div ref={endRef} />
              </div>

              {/* Admin Quick Replies Strip */}
              {isAdmin && messages.length > 0 && (
                <div className="px-3 sm:px-4 pt-2 pb-1 bg-white dark:bg-[#0B101B] border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-1.5 overflow-x-auto shrink-0">
                  {ADMIN_QUICK_REPLIES.map((reply) => (
                    <button
                      key={reply}
                      type="button"
                      onClick={() => {
                        setDraft(reply);
                        inputRef.current?.focus();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 hover:text-[#0052FF] dark:hover:text-blue-300 text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap transition-colors cursor-pointer shrink-0"
                    >
                      {reply.slice(0, 34)}…
                    </button>
                  ))}
                </div>
              )}

              {/* Staged Attachment Preview Bar */}
              {pendingFile && (
                <div className="px-3 sm:px-4 pt-2.5 pb-1 bg-white dark:bg-[#0B101B] border-t border-slate-100 dark:border-slate-800/80 shrink-0">
                  <div className="flex items-center gap-3 p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80">
                    {detectFileKind(pendingFile) === 'image' && pendingPreviewUrl ? (
                      <img
                        src={pendingPreviewUrl}
                        alt={pendingFile.name}
                        className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : detectFileKind(pendingFile) === 'video' ? (
                      <div className="w-12 h-12 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                        <Film className="w-5 h-5" />
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#0052FF] dark:text-blue-300 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[#070B14] dark:text-white truncate">
                        {pendingFile.name}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                        <span className="font-mono tabular-nums">{formatFileSize(pendingFile.size)}</span>
                        {uploading && (
                          <span className="inline-flex items-center gap-1 text-[#0052FF] font-semibold">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            Uploading…
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={uploading || sending}
                      onClick={() => setPendingFile(null)}
                      className="w-7 h-7 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 flex items-center justify-center cursor-pointer disabled:opacity-40 shrink-0"
                      aria-label="Remove attachment"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Message Composer */}
              <div className="px-3 sm:px-4 py-3 bg-white dark:bg-[#0B101B] border-t border-slate-200/70 dark:border-slate-800 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPT_MEDIA_TYPES}
                  onChange={handleFileInputChange}
                  className="hidden"
                />
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    disabled={uploading || sending}
                    onClick={() => fileInputRef.current?.click()}
                    title="Attach screenshot, video, or file (max 25 MB)"
                    aria-label="Attach screenshot, video, or file"
                    className="w-11 h-11 rounded-full bg-slate-100 hover:bg-slate-200/85 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Paperclip className="w-4.5 h-4.5" />
                  </button>
                  {isAdmin && messages.length > 0 && (
                    <button
                      type="button"
                      disabled={draftingAi}
                      onClick={handleAdminDraftAiReply}
                      title="Draft instant friendly AI reply"
                      aria-label="Draft instant friendly AI reply"
                      className="w-11 h-11 rounded-full bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/70 text-indigo-600 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/60 flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {draftingAi ? (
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
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onPaste={handleComposerPaste}
                    placeholder={
                      pendingFile
                        ? 'Add a caption (optional)…'
                        : isAdmin
                        ? isAiActive
                          ? `Reply manually to ${activeChatMeta?.clientName || 'client'} (pauses AI)…`
                          : `Reply to ${activeChatMeta?.clientName || 'client'}…`
                        : isHandoffPending
                        ? 'Add any details (TxID, Order ID) while we connect an agent…'
                        : 'Type a message or paste a screenshot…'
                    }
                    className="flex-1 min-h-[42px] max-h-28 px-4 py-2.5 rounded-2xl bg-slate-100/90 dark:bg-slate-800/80 border border-transparent focus:border-[#0052FF] focus:bg-white dark:focus:bg-slate-900 text-sm resize-none focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    disabled={(!draft.trim() && !pendingFile) || sending || uploading}
                    onClick={() => handleSend()}
                    aria-label="Send message"
                    className="w-11 h-11 rounded-full bg-[#0052FF] hover:bg-[#0044D4] disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed shadow-[0_8px_18px_-6px_rgba(0,82,255,0.6)] disabled:shadow-none"
                  >
                    {sending || uploading ? (
                      <Loader2 className="w-4.5 h-4.5 animate-spin" />
                    ) : (
                      <Send className="w-4.5 h-4.5" />
                    )}
                  </button>
                </div>
                <div className="flex items-center justify-between mt-1.5 px-1 text-[10.5px] text-slate-400">
                  <span>Enter to send · Paste or drop screenshots, videos & files (max 25 MB)</span>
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
            <span className="text-xs text-[#0052FF]">{showLegacyTickets ? 'Hide' : 'View'}</span>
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

      {/* Full-Screen Image Lightbox Viewer */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Image preview"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl flex items-center justify-between gap-3 mb-3 text-white"
          >
            <span className="text-sm font-semibold truncate">{lightboxImage.name}</span>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={lightboxImage.downloadUrl}
                download={lightboxImage.name}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold text-white transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </a>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="w-8.5 h-8.5 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer transition-colors"
                aria-label="Close image preview"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
          </div>
          <img
            src={lightboxImage.url}
            alt={lightboxImage.name}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-full rounded-xl shadow-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
