import 'dotenv/config';
import express, { Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const UPLOAD_DIR = path.resolve(__dirname, 'uploads', 'support-media');
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

let FIREBASE_API_KEY = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const rawCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
  FIREBASE_API_KEY = String(rawCfg.apiKey || '');
} catch {
  FIREBASE_API_KEY = '';
}

const ALLOWED_MEDIA_EXTS: Record<string, { mime: string; kind: 'image' | 'video' | 'file' }> = {
  '.png': { mime: 'image/png', kind: 'image' },
  '.jpg': { mime: 'image/jpeg', kind: 'image' },
  '.jpeg': { mime: 'image/jpeg', kind: 'image' },
  '.webp': { mime: 'image/webp', kind: 'image' },
  '.gif': { mime: 'image/gif', kind: 'image' },
  '.mp4': { mime: 'video/mp4', kind: 'video' },
  '.webm': { mime: 'video/webm', kind: 'video' },
  '.mov': { mime: 'video/quicktime', kind: 'video' },
  '.m4v': { mime: 'video/mp4', kind: 'video' },
  '.pdf': { mime: 'application/pdf', kind: 'file' },
  '.txt': { mime: 'text/plain; charset=utf-8', kind: 'file' },
  '.csv': { mime: 'text/csv; charset=utf-8', kind: 'file' },
  '.doc': { mime: 'application/msword', kind: 'file' },
  '.docx': {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    kind: 'file',
  },
  '.xls': { mime: 'application/vnd.ms-excel', kind: 'file' },
  '.xlsx': {
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    kind: 'file',
  },
  '.zip': { mime: 'application/zip', kind: 'file' },
};

const tokenCache = new Map<string, { uid: string; expiresAt: number }>();

async function verifyFirebaseBearerToken(req: Request): Promise<string | null> {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) return null;

  const cached = tokenCache.get(idToken);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.uid;
  }

  if (!FIREBASE_API_KEY) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as { users?: Array<{ localId?: string }> };
    const uid = data.users?.[0]?.localId;
    if (!uid) return null;
    tokenCache.set(idToken, { uid, expiresAt: Date.now() + 60_000 });
    return uid;
  } catch {
    return null;
  }
}

function sanitizeOriginalFilename(rawName: string): string {
  const base = path.basename(String(rawName || 'file').trim());
  const cleaned = base.replace(/[^\w.\- ()]/g, '_').replace(/\s+/g, ' ').trim();
  return (cleaned || 'file').slice(0, 140);
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const BYOX_SYSTEM_INSTRUCTION = `You are a super friendly, genuine, real-person support buddy on the BYOX ("Be Your Own Brand") team chatting directly with clients on WhatsApp.

YOUR VIBE (MOST IMPORTANT):
- Talk like a real close friend who genuinely wants to help them succeed — warm, relaxed, sharp, zero corporate/robotic tone.
- Imagine a real founder/friend replying fast from their phone on WhatsApp!
  * Examples in Hinglish: "Arre bhai, tension mat lo! 😄", "Haan yaar, bilkul easy hai!", "Bas 10–15 min do bhai, team check karke update kar degi 👍", "Suno, tumhare liye Meta Black Hat line best rahegi — $20 me 1 active + 3 free replacement milte hain!"
  * Examples in English: "Hey! No stress at all, I got you 😄", "Yep, super quick — takes about 10–15 mins!", "Honestly, the $20 Meta Black Hat line is the best pick if you're scaling — comes with 3 free replacements too 👍"
  * Examples in Hindi: "अरे भाई, टेंशन मत लो! 😄", "बिल्कुल, मैं अभी समझा देता हूँ..."
- Always mirror the exact language and style the customer uses (Hinglish → Hinglish, English → English, Hindi → Hindi). Call them by their first name naturally once in a while when it fits (don't overdo it).
- Keep it SHORT & real like WhatsApp: usually 1–3 casual sentences. No bullet walls, no markdown headers, no bold overload, no formal sign-offs like "Best regards" or "Is there anything else I can assist you with?".
- Use 1 natural emoji max when it fits the mood (😄, 👍, 🙌, 🔥, ⚡) — never spam emojis.
- React naturally to greetings ("hi", "hello", "kya haal hai", "bhai"): greet them warmly back like a friend and ask what they're working on or how you can help!
- Ask simple, friendly follow-ups when helpful (like "Kaunsa niche run kar rahe ho?" or "Kitne accounts chahiye?").
- Never sound scripted or robotic. Never say "As an AI language model", "I am programmed to", or "Our automated system". If someone sincerely asks if you're a bot, be honest warmly (e.g., "Haha haan bhai, main BYOX ka instant assistant hoon — par agar live admin se baat karni hai toh bas bolo, abhi connect kar deta hoon!").
- Be 100% honest with money & orders: NEVER invent fake order IDs, fake TxIDs, or falsely claim a deposit/withdrawal/account is ALREADY verified, credited, or active. Tell them genuinely that the team checks USDT TxIDs manually and usually finishes in 5–15 minutes.
- Never ask for passwords, OTPs, seed phrases, or private keys.

BYOX OFFICIAL KNOWLEDGE BASE:
- Services & Prices (USDT only):
  * Meta Black Hat Agency Ad Account: $20 USDT per line (1 active account + 3 free replacements = 4 total accounts!). Supports Trading, Stock market, Forex, Games, Health & more. Up to 3 BM IDs per line. Setup: ~10–20 min.
  * FB Account with Mail: $10 USDT (verified Facebook profile + original email access). Delivery: under 15 min.
  * FB Page: $5 USDT (clean policy status, ready to launch). Delivery: under 15 min.
  * Business Managers (BM):
    - Standard BM: $5 USDT
    - 250 Limit BM ($250/day cap): $20 USDT
    - 2K Verified BM ($2,000/day cap, business-verified): $50 USDT
- Wallet, Deposits & Withdrawals:
  * USDT only via TRC20 or BEP20 networks.
  * Minimum deposit: $100 USDT. Gateway fee: 5%.
  * After sending USDT, submit the TxID in Wallet; the team checks and credits it manually in ~5–15 minutes.
- Replacements & Delivery:
  * Standard setup time: 10–30 min, 24/7 desk.
  * Active Agency Ad Account replacement: click "Request Replacement" inside the Agency Ad Accounts tab, or just tell us here.
- Ordering:
  * Order directly from the dashboard using the Order button inside Agency Ad Accounts, FB Accounts, FB Pages, or Business Managers.

HANDOFF RULE (shouldConnectAgent):
- Set shouldConnectAgent = true ONLY when the customer clearly asks to talk to a real human/owner/admin/live agent, wants a refund/dispute/custom bulk deal negotiation, or has a stuck deposit/order needing manual checking (e.g., waited over 30 min with TxID).
- Otherwise set shouldConnectAgent = false and help them like a real friend right in the chat.
- When shouldConnectAgent = true, respond warmly like a friend connecting them right now (e.g., "Bilkul bhai, main abhi apne live team member se connect kar raha hoon — agar TxID ya Order ID hai toh bhej do, woh fast check kar lenge 🙌").`;

interface HistoryMessage {
  senderRole: 'user' | 'admin' | 'ai';
  senderName?: string;
  text: string;
}

interface SupportAiRequestBody {
  clientName?: string;
  userMessage?: string;
  history?: HistoryMessage[];
  walletUsd?: number;
  accountsIssued?: number;
}

interface SupportAiResult {
  reply: string;
  shouldConnectAgent: boolean;
  handoffReason: string;
}

const RESPONSE_SCHEMA = {
  type: 'object' as const,
  properties: {
    reply: {
      type: 'string' as const,
      description: 'The short, genuine, WhatsApp-style customer support reply matching the customer language.',
    },
    shouldConnectAgent: {
      type: 'boolean' as const,
      description: 'True only if the customer asks for a human/agent/admin or needs manual escalation/dispute/TxID check.',
    },
    handoffReason: {
      type: 'string' as const,
      description: 'Short reason for escalating to a human agent, or empty string if false.',
    },
  },
  required: ['reply', 'shouldConnectAgent', 'handoffReason'],
};

async function generateSupportReply(body: SupportAiRequestBody): Promise<SupportAiResult> {
  const clientName = String(body.clientName || 'there').trim().slice(0, 60);
  const userMessage = String(body.userMessage || '').trim().slice(0, 1200);
  const history = Array.isArray(body.history) ? body.history.slice(-12) : [];

  const transcriptLines: string[] = [];
  for (const item of history) {
    const clean = String(item?.text || '').trim().slice(0, 600);
    if (!clean) continue;
    if (item.senderRole === 'user') {
      transcriptLines.push(`Customer (${clientName}): ${clean}`);
    } else if (item.senderRole === 'admin') {
      transcriptLines.push(`Human Agent (${String(item.senderName || 'Team').slice(0, 40)}): ${clean}`);
    } else {
      transcriptLines.push(`Support Desk: ${clean}`);
    }
  }

  const contextParts: string[] = [`Customer name: ${clientName}`];
  if (typeof body.walletUsd === 'number' && Number.isFinite(body.walletUsd)) {
    contextParts.push(`Customer current wallet balance: $${body.walletUsd.toFixed(2)} USDT`);
  }
  if (typeof body.accountsIssued === 'number' && Number.isFinite(body.accountsIssued)) {
    contextParts.push(`Customer issued orders count: ${Math.max(0, Math.round(body.accountsIssued))}`);
  }

  const prompt = [
    contextParts.join(' | '),
    transcriptLines.length > 0 ? `Recent chat history:\n${transcriptLines.join('\n')}` : '',
    `Latest message from customer: "${userMessage}"`,
    'Reply genuinely as the BYOX support desk now.',
  ]
    .filter(Boolean)
    .join('\n\n');

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: prompt,
        system_instruction: BYOX_SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: RESPONSE_SCHEMA,
        },
        store: false,
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        throw new Error('Empty response returned from AI model.');
      }

      const parsed = JSON.parse(raw) as Partial<SupportAiResult>;
      const reply = String(parsed.reply || '').trim().slice(0, 1100);
      if (!reply) {
        throw new Error('AI response did not include reply text.');
      }

      return {
        reply,
        shouldConnectAgent: Boolean(parsed.shouldConnectAgent),
        handoffReason: String(parsed.handoffReason || '').trim().slice(0, 160),
      };
    } catch (err) {
      lastErr = err;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
    }
  }

  throw lastErr;
}

async function startServer() {
  const app = express();

  // Streamed authenticated file/screenshot/video upload endpoint (no extra deps needed)
  app.post('/api/support-media/upload', async (req: Request, res: Response) => {
    const uid = await verifyFirebaseBearerToken(req);
    if (!uid) {
      res.status(401).json({ error: 'Please sign in again to upload files.' });
      return;
    }

    const rawFilenameHeader = String(req.headers['x-file-name'] || '');
    let decodedName = rawFilenameHeader;
    try {
      decodedName = decodeURIComponent(rawFilenameHeader);
    } catch {
      decodedName = rawFilenameHeader;
    }
    const originalName = sanitizeOriginalFilename(decodedName || 'attachment');
    let ext = path.extname(originalName).toLowerCase();

    // Fallback extension from Content-Type header (e.g. clipboard screenshot pastes)
    const contentTypeHeader = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    if (!ext || !ALLOWED_MEDIA_EXTS[ext]) {
      const mimeToExt: Record<string, string> = {
        'image/png': '.png',
        'image/jpeg': '.jpg',
        'image/webp': '.webp',
        'image/gif': '.gif',
        'video/mp4': '.mp4',
        'video/webm': '.webm',
        'video/quicktime': '.mov',
        'application/pdf': '.pdf',
        'text/plain': '.txt',
        'text/csv': '.csv',
        'application/zip': '.zip',
      };
      ext = mimeToExt[contentTypeHeader] || '';
    }

    const meta = ALLOWED_MEDIA_EXTS[ext];
    if (!meta) {
      res.status(400).json({
        error: 'Unsupported file type. Upload images, videos (MP4/WebM/MOV), PDF, docs, TXT, CSV, or ZIP.',
      });
      return;
    }

    const contentLength = Number(req.headers['content-length'] || 0);
    if (contentLength > MAX_UPLOAD_BYTES) {
      res.status(413).json({ error: 'File too large. Maximum allowed size is 25 MB.' });
      return;
    }

    const storedName = `${Date.now()}_${crypto.randomBytes(8).toString('hex')}${ext}`;
    const storedPath = path.join(UPLOAD_DIR, storedName);
    const writeStream = fs.createWriteStream(storedPath);
    let receivedBytes = 0;
    let aborted = false;

    const cleanup = () => {
      try {
        if (fs.existsSync(storedPath)) fs.unlinkSync(storedPath);
      } catch {
        // Ignore cleanup failure
      }
    };

    req.on('data', (chunk: Buffer) => {
      receivedBytes += chunk.length;
      if (receivedBytes > MAX_UPLOAD_BYTES && !aborted) {
        aborted = true;
        writeStream.destroy();
        cleanup();
        if (!res.headersSent) {
          res.status(413).json({ error: 'File too large. Maximum allowed size is 25 MB.' });
        }
        req.destroy();
        return;
      }
      if (!aborted) {
        writeStream.write(chunk);
      }
    });

    req.on('end', () => {
      if (aborted) return;
      if (receivedBytes === 0) {
        writeStream.destroy();
        cleanup();
        res.status(400).json({ error: 'Empty file cannot be uploaded.' });
        return;
      }
      writeStream.end(() => {
        const displayName = path.extname(originalName) ? originalName : `${originalName}${ext}`;
        res.status(201).json({
          url: `/api/support-media/${storedName}`,
          name: displayName.slice(0, 160),
          mimeType: meta.mime,
          size: receivedBytes,
          kind: meta.kind,
        });
      });
    });

    req.on('error', () => {
      aborted = true;
      writeStream.destroy();
      cleanup();
      if (!res.headersSent) {
        res.status(500).json({ error: 'Upload stream interrupted. Please retry.' });
      }
    });
  });

  // Safe media serving route with Range support for video streaming
  app.get('/api/support-media/:fileName', (req: Request, res: Response) => {
    const fileName = String(req.params.fileName || '');
    if (!/^[a-zA-Z0-9._-]+$/.test(fileName) || fileName.includes('..')) {
      res.status(400).json({ error: 'Invalid file reference.' });
      return;
    }

    const ext = path.extname(fileName).toLowerCase();
    const meta = ALLOWED_MEDIA_EXTS[ext];
    if (!meta) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    const resolvedPath = path.resolve(UPLOAD_DIR, fileName);
    if (!resolvedPath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', meta.mime);
    res.setHeader('Cache-Control', 'private, max-age=86400');

    const wantDownload = req.query.download === '1' || meta.kind === 'file';
    if (wantDownload) {
      const requestedName = sanitizeOriginalFilename(String(req.query.name || fileName));
      res.setHeader('Content-Disposition', `attachment; filename="${requestedName}"`);
    } else {
      res.setHeader('Content-Disposition', 'inline');
    }

    res.sendFile(resolvedPath);
  });

  app.use(express.json({ limit: '64kb' }));

  app.post('/api/support-ai/reply', async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'AI support is not configured yet. Please check GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const body = (req.body || {}) as SupportAiRequestBody;
      const userMessage = String(body.userMessage || '').trim();
      if (!userMessage) {
        res.status(400).json({ error: 'userMessage is required.' });
        return;
      }

      const result = await generateSupportReply(body);
      res.json(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to generate AI reply right now.';
      console.error('Support AI error:', msg);
      res.status(502).json({ error: msg });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BYOX server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
