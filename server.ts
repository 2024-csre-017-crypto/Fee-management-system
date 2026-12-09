import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { extractText } from 'unpdf';
import { parseSyllabusTextFromPdf } from './src/utils/pdfTextSyllabusParser';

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
    if (decoded.email && decoded.email_verified === false) {
      return { ok: false, mode: 'live', error: 'Verified email is required.' };
    }
    return {
      ok: true,
      mode: 'live',
      uid: decoded.uid,
      email: decoded.email ?? '',
    };
  } catch (err) {
    console.warn('verifyIdToken failed:', err instanceof Error ? err.message : err);
    return { ok: false, mode: 'live', error: 'Invalid or expired Firebase authentication token.' };
  }
}

function roundMoney(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return -1;
  return Math.round(num * 100) / 100;
}

function mapGeminiError(err: unknown): { statusCode: number; userMessage: string } {
  const rawMessage = err instanceof Error ? err.message : 'Failed to query Gemini AI service.';

  let statusCode = 500;
  let userMessage = 'Unable to complete AI request right now. Please try again shortly.';

  try {
    const parsed = JSON.parse(rawMessage) as {
      error?: { code?: number; status?: string; message?: string };
    };
    const apiCode = parsed?.error?.code;
    const apiStatus = parsed?.error?.status;
    if (apiCode === 403 || apiStatus === 'PERMISSION_DENIED' || apiCode === 400 || apiStatus === 'API_KEY_INVALID') {
      statusCode = apiCode || 403;
      userMessage =
        'Gemini AI access is not enabled for the current API key. Please select a billing-enabled GEMINI_API_KEY in Settings > Secrets.';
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
        'Gemini AI access is not enabled for the current API key. Please select a billing-enabled GEMINI_API_KEY in Settings > Secrets.';
    } else if (/RESOURCE_EXHAUSTED|429/i.test(rawMessage)) {
      statusCode = 429;
      userMessage =
        'Gemini AI quota has been exceeded. Please wait a moment or check your billing quota in Settings > Secrets.';
    } else {
      userMessage = rawMessage;
    }
  }

  console.warn(`Gemini API (${statusCode}): ${userMessage}`);
  return { statusCode, userMessage };
}

function extractJsonObject(rawText: string): unknown {
  const cleaned = rawText.trim();
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : cleaned;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
  }
  return JSON.parse(candidate);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      academy: 'MONARCH ACADEMY',
      campus: 'PATTOKI CAMPUS',
    });
  });

  // ============================================================================
  // Fee Management Verification & Financial AI Routes
  // ============================================================================

  app.post('/api/finance/verify-voucher', async (req, res) => {
    const caller = await verifyCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: caller.error });
      return;
    }

    const body = req.body ?? {};
    const monthlyFee = roundMoney(body.monthlyFee ?? 0);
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
      const { statusCode, userMessage } = mapGeminiError(err);
      res.status(statusCode).json({ error: userMessage });
    }
  });

  // ============================================================================
  // Smart Test Series Scheduler — Official Punjab Syllabus & PDF Extraction
  // ============================================================================

  app.post('/api/syllabus/retrieve', async (req, res) => {
    const caller = await verifyCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: caller.error });
      return;
    }

    const { classLevel, group, academicYear, board, subjectNames } = req.body ?? {};
    if (
      typeof classLevel !== 'string' ||
      typeof group !== 'string' ||
      typeof academicYear !== 'string' ||
      !Array.isArray(subjectNames) ||
      subjectNames.length === 0
    ) {
      res.status(400).json({
        error: 'classLevel, group, academicYear, and a non-empty subjectNames array are required.',
      });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Please set GEMINI_API_KEY in Settings > Secrets, or upload your official PCTB/PECTAA PDF syllabus directly.',
      });
      return;
    }

    const cleanSubjects = subjectNames
      .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      .slice(0, 12);

    const prompt = `You are retrieving OFFICIAL curriculum & syllabus records for Pakistani Punjab Board schools.
Target Board: ${typeof board === 'string' ? board : 'BISE Lahore'}
Class: ${classLevel}
Study Group: ${group}
Academic Session: ${academicYear}
Subjects requested: ${cleanSubjects.join(', ')}

SEARCH INSTRUCTIONS:
Use Google Search to verify official syllabi from:
1. Punjab Curriculum and Textbook Board (pctb.punjab.gov.pk)
2. Punjab Education, Curriculum, Training and Assessment Authority (pectaa.punjab.gov.pk)
3. BISE Lahore (biselahore.com) — including any official Smart Syllabus, ALP, or pairing scheme notices applicable for ${academicYear}.

STRICT ANTI-HALLUCINATION RULES:
- NEVER invent, guess, or fabricate chapter numbers, chapter titles, or topics if they are not verified in search results.
- NEVER mix old and new Punjab textbook editions. State the exact edition verified.
- If official syllabus information for a subject cannot be reliably confirmed from PCTB, PECTAA, or BISE Lahore search results, set "verifiedStatus": "unavailable", leave "units": [], and explain in "unavailableReason" that the official PDF/textbook should be uploaded by the administrator.
- Include practicals and deleted/excluded smart syllabus portions whenever officially issued.

Return ONLY valid JSON inside a single \`\`\`json fenced block matching this exact structure:
{
  "subjects": [
    {
      "subjectName": "Mathematics",
      "verifiedStatus": "grounded" | "unavailable",
      "sourceLabel": "PCTB / PECTAA Official Textbook & BISE Lahore Syllabus",
      "editionNote": "New Edition 2025-26 / Official Edition ...",
      "smartSyllabusApplied": false,
      "excludedSummary": "None or exact excluded exercises/topics",
      "unavailableReason": "",
      "units": [
        {
          "unitNumber": "Chapter 1",
          "title": "Exact Chapter Name",
          "topics": ["Topic 1", "Topic 2"],
          "practicals": ["Optional practical if science"],
          "excludedPortions": [],
          "estimatedWeight": 1
        }
      ]
    }
  ]
}`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const rawText = response.text?.trim() ?? '';
      if (!rawText) {
        res.status(502).json({
          error: 'AI search returned an empty response. Please upload the official syllabus PDF instead.',
        });
        return;
      }

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const groundingSources = chunks
        .map((c) => {
          const web = (c as { web?: { uri?: string; title?: string } }).web;
          if (!web?.uri) return null;
          return {
            title: web.title || web.uri,
            url: web.uri,
          };
        })
        .filter((item): item is { title: string; url: string } => item !== null)
        .slice(0, 10);

      let parsed: { subjects?: unknown[] };
      try {
        parsed = extractJsonObject(rawText) as { subjects?: unknown[] };
      } catch {
        res.status(502).json({
          error:
            'Retrieved syllabus output could not be parsed cleanly. Please retry or upload the official PCTB/PECTAA PDF.',
        });
        return;
      }

      res.json({
        subjects: Array.isArray(parsed.subjects) ? parsed.subjects : [],
        groundingSources,
        retrievedAt: new Date().toISOString(),
      });
    } catch (err) {
      const { statusCode, userMessage } = mapGeminiError(err);
      res.status(statusCode).json({ error: userMessage });
    }
  });

  app.post('/api/syllabus/parse-pdf', async (req, res) => {
    const caller = await verifyCaller(req);
    if (!caller.ok) {
      res.status(401).json({ error: caller.error });
      return;
    }

    const { pdfBase64, fileName, classLevel, group, subjectName, academicYear } = req.body ?? {};
    if (
      typeof pdfBase64 !== 'string' ||
      pdfBase64.length < 100 ||
      typeof subjectName !== 'string' ||
      !subjectName.trim()
    ) {
      res.status(400).json({ error: 'Valid PDF file content and subjectName are required.' });
      return;
    }

    const ai = createGeminiClient();
    if (ai) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: 'application/pdf',
                  data: pdfBase64,
                },
              },
              {
                text: `Extract the exact syllabus chapters, unit numbers, topics, subtopics, practicals, and any deleted/excluded portions from this uploaded PDF (${typeof fileName === 'string' ? fileName : 'official syllabus'}) for Class ${classLevel ?? ''} (${group ?? ''}), Subject: ${subjectName}, Academic Year: ${academicYear ?? ''}.
STRICT RULE: Extract ONLY what is explicitly present in the attached PDF. Do not invent missing chapters or topics. Mark estimatedWeight=2 for long chapters with many topics/exercises, else 1.`,
              },
            ],
          },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                editionNote: { type: Type.STRING },
                smartSyllabusApplied: { type: Type.BOOLEAN },
                excludedSummary: { type: Type.STRING },
                units: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      unitNumber: { type: Type.STRING },
                      title: { type: Type.STRING },
                      topics: { type: Type.ARRAY, items: { type: Type.STRING } },
                      practicals: { type: Type.ARRAY, items: { type: Type.STRING } },
                      excludedPortions: { type: Type.ARRAY, items: { type: Type.STRING } },
                      estimatedWeight: { type: Type.INTEGER },
                    },
                  },
                },
              },
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim());
        res.json({
          ...parsed,
          extractedAt: new Date().toISOString(),
        });
        return;
      } catch (err) {
        const { statusCode, userMessage } = mapGeminiError(err);
        if (statusCode !== 403 && statusCode !== 429) {
          res.status(statusCode).json({ error: userMessage });
          return;
        }
        // Fall through to deterministic selectable-text PDF extraction when Gemini billing/quota is unavailable
      }
    }

    try {
      const pdfBytes = new Uint8Array(Buffer.from(pdfBase64, 'base64'));
      const extracted = await extractText(pdfBytes, { mergePages: true });
      const rawText = typeof extracted.text === 'string' ? extracted.text : '';
      const parsed = parseSyllabusTextFromPdf(rawText);

      if (parsed.units.length === 0) {
        res.status(422).json({
          error:
            'No selectable chapter headings were found in this PDF (it may be a scanned image). Please attach a billing-enabled GEMINI_API_KEY in Settings > Secrets for OCR, or paste chapters via "Edit Chapters".',
        });
        return;
      }

      res.json({
        editionNote: `Extracted directly from PDF text (${typeof fileName === 'string' ? fileName : 'uploaded document'})`,
        smartSyllabusApplied: parsed.smartSyllabusApplied,
        excludedSummary: parsed.excludedSummary,
        units: parsed.units,
        extractedAt: new Date().toISOString(),
      });
    } catch (pdfErr) {
      console.warn('Local PDF parse error:', pdfErr instanceof Error ? pdfErr.message : pdfErr);
      res.status(422).json({
        error:
          'Unable to extract text from this PDF. Please verify the PDF is valid or paste chapters manually via "Edit Chapters".',
      });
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
    console.log(`Monarch Academy Fee & Scheduler Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
