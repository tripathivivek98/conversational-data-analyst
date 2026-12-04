import path from 'node:path';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { seedDatabase } from './db/seed';
import { validateQuestion, planIntent, executePlannedQuery } from './query/queryPlanner';

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 4000);
const dbPath = process.env.DB_PATH || path.resolve(__dirname, '../data/banking.sqlite');
const db = seedDatabase(dbPath);

app.use(cors());
app.use(express.json({ limit: '16kb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

app.post('/api/ask', (req: Request, res: Response) => {
  const question = typeof req.body?.question === 'string' ? req.body.question : '';
  const validation = validateQuestion(question);

  if (!validation.valid) {
    res.status(400).json({
      error: {
        code: 'INVALID_QUESTION',
        message: validation.reason,
      },
    });
    return;
  }

  try {
    const intent = planIntent(question);
    const result = executePlannedQuery(db, intent);
    res.json({
      question: question.trim(),
      plannedIntent: intent,
      result,
    });
  } catch (err) {
    console.error('Query execution error:', err);
    res.status(500).json({
      error: {
        code: 'QUERY_EXECUTION_FAILED',
        message: 'Unable to process your analytics question right now.',
      },
    });
  }
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
    },
  });
});

if (require.main === module) {
  app.listen(port, () => {
    console.log(`Conversational Data Analyst API running on http://localhost:${port}`);
  });
}

export { app };