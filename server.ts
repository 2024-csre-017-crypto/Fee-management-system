import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

let firebaseProjectId = '';
try {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    firebaseProjectId = typeof raw.projectId === 'string' ? raw.projectId : '';
  }
} catch (err) {
  console.error('Failed to read firebase-applet-config.json:', err);
}

const adminApp =
  firebaseProjectId && firebaseProjectId !== 'remixed-project-id'
    ? getApps().length
      ? getApp()
      : initializeApp({ projectId: firebaseProjectId })
    : null;

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function verifyCaller(req: express.Request): Promise<{
  ok: boolean;
  uid?: string;
  email?: string;
  mode: 'live' | 'sandbox';
  error?: string;
}> {
  const modeHeader = req.headers['x-monarch-mode'];
  const authHeader = req.headers.authorization;

  if (modeHeader === 'sandbox' && !authHeader) {
    return { ok: true, mode: 'sandbox' };
  }

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, mode: 'live', error: 'Authentication token is required.' };
  }

  if (!adminApp) {
    return { ok: false, mode: 'live', error: 'Firebase project is not configured.' };
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return { ok: false, mode: 'live', error: 'Empty authentication token.' };
  }

  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    if (!decoded.email_verified) {
      return { ok: false, mode: 'live', error: 'Verified email is required.' };
    }
    return {
      ok: true,
      mode: 'live',
      uid: decoded.uid,
      email: decoded.email ?? '',
    };
  } catch {
    return { ok: false, mode: 'live', error: 'Invalid or expired Firebase authentication token.' };
  }
}

function roundMoney(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return -1;
  return Math.round(num * 100) / 100;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      academy: 'MONARCH ACADEMY',
      campus: 'PATTOKI CAMPUS',
    });
  });

  app.post('/api/finance/verify-voucher', async (req, res) => {
    const caller = await verifyCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: caller.error });
      return;
    }

    const body = req.body ?? {};
    const monthlyFee = roundMoney(body.monthlyFee);
    const admissionFee = roundMoney(body.admissionFee ?? 0);
    const registrationFee = roundMoney(body.registrationFee ?? 0);
    const examFee = roundMoney(body.examFee ?? 0);
    const computerFee = roundMoney(body.computerFee ?? 0);
    const miscCharges = roundMoney(body.miscCharges ?? 0);
    const previousArrears = roundMoney(body.previousArrears ?? 0);
    const fine = roundMoney(body.fine ?? 0);
    const discount = roundMoney(body.discount ?? 0);
    const amountPaid = roundMoney(body.amountPaid ?? 0);

    if (
      [
        monthlyFee,
        admissionFee,
        registrationFee,
        examFee,
        computerFee,
        miscCharges,
        previousArrears,
        fine,
        discount,
        amountPaid,
      ].some((n) => n < 0)
    ) {
      res.status(400).json({ error: 'All fee components must be valid non-negative numbers.' });
      return;
    }

    const otherCharges =
      Math.round((admissionFee + registrationFee + examFee + computerFee + miscCharges) * 100) / 100;
    const grossPayable =
      Math.round((monthlyFee + otherCharges + previousArrears + fine) * 100) / 100;
    const totalPayable = Math.max(0, Math.round((grossPayable - discount) * 100) / 100);

    if (amountPaid > totalPayable) {
      res.status(400).json({ error: 'Amount paid cannot exceed total payable.' });
      return;
    }

    const remainingBalance = Math.max(0, Math.round((totalPayable - amountPaid) * 100) / 100);
    const status = remainingBalance === 0 ? 'Paid' : amountPaid > 0 ? 'Partial' : 'Unpaid';

    res.json({
      verified: true,
      otherCharges,
      totalPayable,
      amountPaid,
      remainingBalance,
      status,
      verifiedAt: new Date().toISOString(),
    });
  });

  app.post('/api/finance/verify-payment', async (req, res) => {
    const caller = await verifyCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: caller.error });
      return;
    }

    const body = req.body ?? {};
    const amount = roundMoney(body.amount);
    const remainingBalance = roundMoney(body.remainingBalance);
    const method = body.method;
    const paymentDate = body.paymentDate;

    if (amount <= 0) {
      res.status(400).json({ error: 'Payment amount must be greater than PKR 0.' });
      return;
    }
    if (remainingBalance < 0 || amount > remainingBalance) {
      res.status(400).json({ error: 'Payment amount cannot exceed remaining voucher balance.' });
      return;
    }
    if (!['Cash', 'Bank Transfer', 'Online Payment'].includes(method)) {
      res.status(400).json({ error: 'Invalid payment method.' });
      return;
    }
    if (typeof paymentDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(paymentDate)) {
      res.status(400).json({ error: 'Valid YYYY-MM-DD payment date is required.' });
      return;
    }

    res.json({
      verified: true,
      amount,
      newRemainingBalance: Math.round((remainingBalance - amount) * 100) / 100,
      verifiedAt: new Date().toISOString(),
    });
  });

  app.post('/api/ai/assistant', async (req, res) => {
    const caller = await verifyCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: caller.error });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini AI key is not configured on the server. Please configure GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { question, history, financialContext } = req.body ?? {};
    if (typeof question !== 'string' || !question.trim() || question.length > 2000) {
      res.status(400).json({ error: 'Please enter a valid question (max 2000 characters).' });
      return;
    }

    const safeHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .filter(
            (m) =>
              m &&
              (m.role === 'user' || m.role === 'model') &&
              typeof m.text === 'string' &&
              m.text.length <= 4000
          )
      : [];

    const contextString = JSON.stringify(financialContext ?? {}, null, 2).slice(0, 60000);

    const systemInstruction = `You are the Financial Intelligence Assistant for MONARCH ACADEMY – PATTOKI CAMPUS (Street No. 5, Asif Colony, Hallah Road, Pattoki).
Currency is Pakistani Rupees (PKR).

STRICT RULES:
1. Analyze ONLY the authorized database records provided in the JSON context below.
2. NEVER invent, estimate, fabricate, or extrapolate any financial figure, student name, roll number, class total, or payment amount that is not explicitly present in the JSON context.
3. If the user is a Teacher (scope indicates Teacher), DO NOT disclose or invent fee totals or payment records—state clearly that financial data is restricted to Administrator and Accountant roles and answer only about authorized students.
4. You are strictly read-only. You cannot create, modify, or delete payments or vouchers. If asked to alter a record, instruct the user to use the Fee Collection or Payment History correction workflow.
5. Format PKR figures clearly (e.g., PKR 15,400) and keep answers concise, accurate, and executive-ready.

AUTHORIZED DATABASE CONTEXT:
${contextString}`;

    try {
      const contents = [
        ...safeHistory.map((m) => ({
          role: m.role === 'model' ? 'model' : 'user',
          parts: [{ text: m.text }],
        })),
        {
          role: 'user',
          parts: [{ text: question.trim() }],
        },
      ];

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
        },
      });

      const answer = response.text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'AI service returned an empty response.' });
        return;
      }

      res.json({
        answer,
        analyzedAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : 'Failed to query Gemini AI service.';
      console.error('Gemini AI error:', rawMessage);

      let statusCode = 500;
      let userMessage = 'Unable to complete AI analysis right now. Please try again shortly.';

      try {
        const parsed = JSON.parse(rawMessage) as {
          error?: { code?: number; status?: string; message?: string };
        };
        const apiCode = parsed?.error?.code;
        const apiStatus = parsed?.error?.status;
        if (apiCode === 403 || apiStatus === 'PERMISSION_DENIED' || apiCode === 400 || apiStatus === 'API_KEY_INVALID') {
          statusCode = apiCode || 403;
          userMessage =
            'Gemini AI access is not enabled for the current API key. Please check or select a billing-enabled GEMINI_API_KEY in Settings > Secrets.';
        } else if (apiCode === 429 || apiStatus === 'RESOURCE_EXHAUSTED') {
          statusCode = 429;
          userMessage =
            'Gemini AI quota has been exceeded. Please wait a moment or check your billing quota in Settings > Secrets.';
        } else if (parsed?.error?.message) {
          statusCode = apiCode && apiCode >= 400 && apiCode < 600 ? apiCode : 502;
          userMessage = parsed.error.message;
        }
      } catch {
        if (/PERMISSION_DENIED|API_KEY_INVALID|free tier is not available/i.test(rawMessage)) {
          statusCode = 403;
          userMessage =
            'Gemini AI access is not enabled for the current API key. Please check or select a billing-enabled GEMINI_API_KEY in Settings > Secrets.';
        } else if (/RESOURCE_EXHAUSTED|429/i.test(rawMessage)) {
          statusCode = 429;
          userMessage =
            'Gemini AI quota has been exceeded. Please wait a moment or check your billing quota in Settings > Secrets.';
        } else {
          userMessage = rawMessage;
        }
      }

      res.status(statusCode).json({ error: userMessage });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Monarch Academy Fee Management Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
