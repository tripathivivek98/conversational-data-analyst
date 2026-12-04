import path from 'node:path';
import type { AddressInfo } from 'node:net';
import Database from 'better-sqlite3';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import type { ErrorRequestHandler } from 'express';
import { seedDatabase } from './db/seed';
import { validateQuestion, planIntent, executePlannedQuery, suggestQuestion } from './query/queryPlanner';

export function createApp(db: Database.Database, clientOrigin = 'http://localhost:5173') {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/ask', (req, res) => {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const validation = validateQuestion(question);
    const intent = validation.valid ? planIntent(question) : null;

    if (!intent) {
      res.status(400).json({
        error: {
          code: validation.valid ? 'UNSUPPORTED_QUESTION' : 'INVALID_QUESTION',
          message: validation.reason ?? 'I couldn’t identify a supported report for that question.',
          ...(validation.valid && { suggestedQuestion: suggestQuestion(question) }),
        },
      });
      return;
    }

    try {
      res.json({ question, plannedIntent: intent, result: executePlannedQuery(db, intent) });
    } catch (error) {
      console.error('Query execution error:', error);
      res.status(500).json({
        error: { code: 'QUERY_EXECUTION_FAILED', message: 'Unable to process your analytics question right now.' },
      });
    }
  });

  const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
      const tooLarge = error.type === 'entity.too.large';
      res.status(tooLarge ? 413 : 400).json({
        error: {
          code: tooLarge ? 'BODY_TOO_LARGE' : 'INVALID_JSON',
          message: tooLarge ? 'Request body exceeds 16 KB.' : 'Provide a valid JSON request body.',
        },
      });
      return;
    }

    console.error('Unhandled server error:', error);
    res.status(500).json({
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred.' },
    });
  };

  app.use(handleError);
  return app;
}

if (require.main === module) {
  dotenv.config();
  const port = Number(process.env.PORT || 4000);
  const dbPath = path.resolve(process.env.DB_PATH || 'data/banking.sqlite');
  seedDatabase(dbPath).close();
  const db = new Database(dbPath, { readonly: true, fileMustExist: true });

  const server = createApp(db, process.env.CLIENT_ORIGIN).listen(port, '127.0.0.1', () => {
    console.log(`Conversational Data Analyst API running on http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  });
}
