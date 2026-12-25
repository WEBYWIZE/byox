import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';
const ROOT_ADMIN_EMAIL = 'riteshkmar2005@gmail.com';

interface FirebaseConfig {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
}

let firebaseCfg: FirebaseConfig = {};
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  firebaseCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FirebaseConfig;
} catch {
  firebaseCfg = {};
}

const adminAuthCache = new Map<
  string,
  { uid: string; isAdmin: boolean; expiresAt: number }
>();

async function verifyAdminBearerToken(
  req: Request
): Promise<{ uid: string; isAdmin: boolean } | null> {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) return null;

  const cached = adminAuthCache.get(idToken);
  if (cached && cached.expiresAt > Date.now()) {
    return { uid: cached.uid, isAdmin: cached.isAdmin };
  }

  if (!firebaseCfg.apiKey) return null;

  try {
    const lookupResp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseCfg.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!lookupResp.ok) return null;
    const lookupData = (await lookupResp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = lookupData.users?.[0];
    if (!user?.localId) return null;

    let isAdmin =
      typeof user.email === 'string' &&
      user.email.toLowerCase() === ROOT_ADMIN_EMAIL &&
      user.emailVerified === true;

    if (!isAdmin && firebaseCfg.projectId && firebaseCfg.firestoreDatabaseId) {
      const markerUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseCfg.projectId)}/databases/${encodeURIComponent(firebaseCfg.firestoreDatabaseId)}/documents/admins/${encodeURIComponent(user.localId)}`;
      const markerResp = await fetch(markerUrl, {
        method: 'GET',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (markerResp.ok) {
        isAdmin = true;
      }
    }

    adminAuthCache.set(idToken, {
      uid: user.localId,
      isAdmin,
      expiresAt: Date.now() + 60_000,
    });
    return { uid: user.localId, isAdmin };
  } catch {
    return null;
  }
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const BYOX_DRAFT_SYSTEM_INSTRUCTION = `You are an expert reply writer for human support agents on the BYOX ("Be Your Own Brand") team.
Your ONLY job is to write a ready-to-send WhatsApp-style reply that the agent can send directly to the client with zero editing.

STRICT OUTPUT RULES:
- Return ONLY the exact message text to send to the client. No surrounding quotation marks, no labels like "Reply:", no bullet lists, no markdown headers, no notes to the agent.
- Write like a real, friendly, trustworthy human agent replying on WhatsApp — warm, crisp, natural, 1–3 sentences (use max 1 casual emoji when it fits).
- Never say "As an AI", "automated system", or sound scripted/corporate. No formal email sign-offs ("Best regards", "Dear customer").
- Follow the requested style strictly:
  * "match": mirror the customer's exact language (Hinglish → Hinglish, Hindi → Hindi, English → English).
  * "hinglish": write natural casual Hinglish (Roman Hindi + English).
  * "english": write crisp, friendly English.
  * "short": write 1 ultra-short, clear reply sentence matching the customer's language.
- If the agent provides a short rough note (hint), turn that note into a polite, clear, complete message matching the chat context and requested style.
- Be 100% honest about money & orders: NEVER invent fake order IDs, fake TxIDs, or falsely claim a deposit/withdrawal/account is already verified or active unless the agent's note explicitly says so.
- Never ask for passwords, OTPs, seed phrases, or private keys.

BYOX OFFICIAL PRICING & INFO:
- Meta Black Hat Agency Ad Account: $20 USDT per line (1 active account + 3 free replacements = 4 total accounts). Supports Trading, Stock market, Forex, Games, Health & more. Up to 3 BM IDs per line. Setup: ~10–20 min.
- FB Account with Mail: $10 USDT (verified Facebook profile + original email access). Delivery: under 15 min.
- FB Page: $10 USDT (clean policy status, ready to launch). Delivery: under 15 min.
- Business Managers (BM):
  * Standard BM: $10 USDT
  * 250 Limit BM ($250/day cap): $20 USDT
  * 2K Verified BM ($2,000/day cap, business-verified): $50 USDT
- Wallet & Deposits: USDT only (TRC20 or BEP20). Minimum deposit: $100 USDT. Gateway fee: 5%. Team checks submitted TxIDs manually (~5–15 min).
- Replacements: Click "Request Replacement" inside Agency Ad Accounts tab, or share account details here.
- Ordering: Use the Order button inside Agency Ad Accounts, FB Accounts, FB Pages, or Business Managers.`;

interface DraftHistoryMessage {
  senderRole: 'user' | 'admin';
  senderName?: string;
  text: string;
}

type DraftStyle = 'match' | 'hinglish' | 'english' | 'short';

interface AdminAiDraftBody {
  clientName?: string;
  userMessage?: string;
  history?: DraftHistoryMessage[];
  walletUsd?: number;
  accountsIssued?: number;
  style?: DraftStyle;
  agentNote?: string;
}

async function generateAgentDraft(body: AdminAiDraftBody): Promise<string> {
  const clientName = String(body.clientName || 'there').trim().slice(0, 60);
  const userMessage = String(body.userMessage || '').trim().slice(0, 1200);
  const agentNote = String(body.agentNote || '').trim().slice(0, 400);
  const style: DraftStyle =
    body.style === 'hinglish' || body.style === 'english' || body.style === 'short'
      ? body.style
      : 'match';
  const history = Array.isArray(body.history) ? body.history.slice(-12) : [];

  const transcriptLines: string[] = [];
  for (const item of history) {
    const clean = String(item?.text || '').trim().slice(0, 600);
    if (!clean) continue;
    if (item.senderRole === 'user') {
      transcriptLines.push(`Customer (${clientName}): ${clean}`);
    } else {
      transcriptLines.push(`Support Agent (${String(item.senderName || 'Team').slice(0, 40)}): ${clean}`);
    }
  }

  const contextParts: string[] = [`Customer name: ${clientName}`];
  if (typeof body.walletUsd === 'number' && Number.isFinite(body.walletUsd)) {
    contextParts.push(`Wallet balance: $${body.walletUsd.toFixed(2)} USDT`);
  }
  if (typeof body.accountsIssued === 'number' && Number.isFinite(body.accountsIssued)) {
    contextParts.push(`Orders issued: ${Math.max(0, Math.round(body.accountsIssued))}`);
  }

  const promptParts = [
    contextParts.join(' | '),
    `Requested reply style: ${style}`,
    transcriptLines.length > 0 ? `Recent conversation:\n${transcriptLines.join('\n')}` : '',
    userMessage ? `Latest customer message to answer: "${userMessage}"` : '',
    agentNote
      ? `Agent's rough note to rewrite/include cleanly: "${agentNote}"`
      : 'Write the best ready-to-send reply directly addressing the customer message.',
  ].filter(Boolean);

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: promptParts.join('\n\n'),
        system_instruction: BYOX_DRAFT_SYSTEM_INSTRUCTION,
        store: false,
      });

      const raw = interaction.output_text?.trim() || '';
      const cleaned = raw.replace(/^["'`]+|["'`]+$/g, '').trim().slice(0, 1150);
      if (!cleaned) {
        throw new Error('Empty draft returned by AI.');
      }
      return cleaned;
    } catch (err) {
      lastErr = err;
      const errText = err instanceof Error ? err.message : String(err);
      if (attempt === 0 && !errText.includes('400') && !errText.includes('403') && !errText.includes('401')) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
      break;
    }
  }

  throw lastErr;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/admin/ai-draft', async (req: Request, res: Response) => {
    const authResult = await verifyAdminBearerToken(req);
    if (!authResult) {
      res.status(401).json({ error: 'Please sign in again to use AI Msg Maker.' });
      return;
    }
    if (!authResult.isAdmin) {
      res.status(403).json({ error: 'AI Msg Maker is available to admins only.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'AI Msg Maker needs GEMINI_API_KEY configured in Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as AdminAiDraftBody;
    const userMessage = String(body.userMessage || '').trim();
    const agentNote = String(body.agentNote || '').trim();
    if (!userMessage && !agentNote) {
      res.status(400).json({ error: 'Wait for a customer message or enter a short note first.' });
      return;
    }

    try {
      const draft = await generateAgentDraft(body);
      res.json({ draft });
    } catch (err: unknown) {
      const sdkErr = err as { message?: string; body?: unknown; statusCode?: number; status?: number } | null;
      const bodyStr =
        typeof sdkErr?.body === 'string'
          ? sdkErr.body
          : sdkErr?.body
            ? JSON.stringify(sdkErr.body)
            : '';
      const rawMsg = sdkErr?.message || 'Unable to generate reply draft right now.';
      const combined = `${rawMsg} ${bodyStr}`;
      console.error('Admin AI draft error:', bodyStr || rawMsg);

      if (
        combined.includes('API_KEY_INVALID') ||
        combined.includes('API key not valid') ||
        combined.includes('PERMISSION_DENIED') ||
        sdkErr?.statusCode === 403 ||
        sdkErr?.status === 403
      ) {
        res.status(502).json({
          error: 'Invalid or restricted GEMINI_API_KEY. Please update or select a valid key in Settings > Secrets.',
        });
        return;
      }
      if (
        combined.includes('RESOURCE_EXHAUSTED') ||
        sdkErr?.statusCode === 429 ||
        sdkErr?.status === 429
      ) {
        res.status(429).json({
          error: 'AI draft quota reached. Please wait a moment or check your billing key in Settings > Secrets.',
        });
        return;
      }
      res.status(502).json({ error: rawMsg });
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
