import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import {
  DocumentExtractionError,
  MAX_FILE_SIZE_BYTES,
  SUPPORTED_EXTENSIONS,
  extractDocument,
} from './server/extractor.ts';
import {
  GeminiServiceError,
  analyzeDocumentsWithGemini,
  chatWithDocumentsUsingGemini,
} from './server/gemini.ts';
import type { ChatMessage, UploadedDocument } from './src/types/analysis.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Server-side in-memory session storage for extracted document context
const sessionStore = new Map<string, UploadedDocument[]>();

function getOrCreateSession(sessionId?: string): { id: string; docs: UploadedDocument[] } {
  if (sessionId && sessionStore.has(sessionId)) {
    return { id: sessionId, docs: sessionStore.get(sessionId)! };
  }
  const newId = sessionId && /^[a-zA-Z0-9_-]{8,64}$/.test(sessionId) ? sessionId : crypto.randomUUID();
  const docs: UploadedDocument[] = [];
  sessionStore.set(newId, docs);
  return { id: newId, docs };
}

function resolveDocumentsForRequest(
  sessionId?: unknown,
  payloadDocs?: unknown,
): UploadedDocument[] {
  if (typeof sessionId === 'string' && sessionStore.has(sessionId)) {
    const stored = sessionStore.get(sessionId)!;
    if (stored.length > 0) {
      return stored;
    }
  }
  if (Array.isArray(payloadDocs) && payloadDocs.length > 0) {
    return payloadDocs
      .filter(
        (d): d is UploadedDocument =>
          Boolean(d && typeof d === 'object' && typeof (d as UploadedDocument).extractedText === 'string' && (d as UploadedDocument).extractedText.trim().length > 0),
      )
      .map((d) => ({
        ...d,
        name: String(d.name || 'document'),
        extension: d.extension || 'txt',
        wordCount: Number(d.wordCount || d.extractedText.split(/\s+/).filter(Boolean).length),
      }));
  }
  return [];
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 10,
  },
});

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    const aiConfigured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
    res.json({
      status: 'ok',
      service: 'Year-in-Review Analyst',
      timestamp: new Date().toISOString(),
      aiConfigured,
      supportedTypes: SUPPORTED_EXTENSIONS,
      maxFileSizeBytes: MAX_FILE_SIZE_BYTES,
    });
  });

  app.post('/api/upload', upload.any(), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      if (files.length === 0) {
        res.status(400).json({
          error: 'No files were attached. Please select at least one PDF, DOCX, TXT, CSV, or XLSX file.',
          code: 'NO_FILES',
        });
        return;
      }

      const requestedSessionId =
        typeof req.body?.sessionId === 'string' ? req.body.sessionId : undefined;
      const session = getOrCreateSession(requestedSessionId);

      const extractedDocs: UploadedDocument[] = [];
      const errors: Array<{ fileName: string; error: string; statusCode: number }> = [];

      for (const file of files) {
        try {
          const doc = await extractDocument({
            originalname: file.originalname,
            mimetype: file.mimetype,
            size: file.size,
            buffer: file.buffer,
          });
          extractedDocs.push(doc);
        } catch (err) {
          if (err instanceof DocumentExtractionError) {
            errors.push({ fileName: file.originalname, error: err.message, statusCode: err.statusCode });
          } else {
            errors.push({
              fileName: file.originalname,
              error: err instanceof Error ? err.message : 'Failed to parse document.',
              statusCode: 422,
            });
          }
        }
      }

      if (extractedDocs.length === 0) {
        const firstStatus = errors[0]?.statusCode || 400;
        res.status(firstStatus).json({
          error: errors.map((e) => e.error).join(' '),
          errors,
        });
        return;
      }

      session.docs.push(...extractedDocs);

      res.json({
        sessionId: session.id,
        documents: extractedDocs,
        totalDocuments: session.docs.length,
        errors,
      });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/documents/:id', (req: Request, res: Response) => {
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : undefined;
    if (sessionId && sessionStore.has(sessionId)) {
      const filtered = sessionStore.get(sessionId)!.filter((d) => d.id !== req.params.id);
      sessionStore.set(sessionId, filtered);
    }
    res.json({ deleted: true, id: req.params.id });
  });

  app.post('/api/analyze', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { sessionId, documents: payloadDocs, focus } = req.body ?? {};
      const documents = resolveDocumentsForRequest(sessionId, payloadDocs);

      if (documents.length === 0) {
        res.status(400).json({
          error: 'No uploaded documents found to analyze. Please upload at least one document first.',
          code: 'NO_DOCUMENTS',
        });
        return;
      }

      if (typeof sessionId === 'string' && sessionId.length >= 8) {
        sessionStore.set(sessionId, documents);
      }

      const analysis = await analyzeDocumentsWithGemini(
        documents,
        typeof focus === 'string' ? focus : undefined,
      );

      res.json({
        sessionId: typeof sessionId === 'string' ? sessionId : undefined,
        documentCount: documents.length,
        analysis,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/chat', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { sessionId, documents: payloadDocs, messages, question } = req.body ?? {};

      if (typeof question !== 'string' || question.trim().length === 0) {
        res.status(400).json({
          error: 'Please enter a non-empty question.',
          code: 'EMPTY_QUESTION',
        });
        return;
      }

      const documents = resolveDocumentsForRequest(sessionId, payloadDocs);
      if (documents.length === 0) {
        res.status(400).json({
          error: 'Upload at least one document before asking questions.',
          code: 'NO_DOCUMENTS',
        });
        return;
      }

      if (typeof sessionId === 'string' && sessionId.length >= 8) {
        sessionStore.set(sessionId, documents);
      }

      const safeMessages: Array<Pick<ChatMessage, 'role' | 'content'>> = Array.isArray(messages)
        ? messages
            .filter(
              (m): m is Pick<ChatMessage, 'role' | 'content'> =>
                Boolean(m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'),
            )
            .slice(-12)
        : [];

      const result = await chatWithDocumentsUsingGemini({
        documents,
        messages: safeMessages,
        question: question.trim(),
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // Ensure unmatched /api/* routes always return JSON instead of falling through to SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Express error middleware (catches Multer size/count errors & service errors cleanly as JSON)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({
          error: 'File exceeds the 10 MB maximum file size limit.',
          code: 'FILE_TOO_LARGE',
        });
        return;
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        res.status(400).json({
          error: 'Too many files uploaded at once (maximum 10 files per batch).',
          code: 'TOO_MANY_FILES',
        });
        return;
      }
      res.status(400).json({ error: err.message, code: err.code });
      return;
    }

    if (err instanceof DocumentExtractionError || err instanceof GeminiServiceError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }

    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(500).json({ error: message });
  });

  if (IS_PRODUCTION) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Year-in-Review Analyst server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
