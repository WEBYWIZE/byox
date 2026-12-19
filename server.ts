import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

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
