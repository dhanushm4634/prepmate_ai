import 'dotenv/config';
import express from 'express';
import { getDatabaseMode, initializeDatabase } from '../db/index.ts';
import { ensureSeedData } from '../db/seed.ts';
import authAndProfileRoutes from './routes/authAndProfile.ts';
import englishTutorRoutes from './routes/englishTutor.ts';
import mockInterviewRoutes from './routes/mockInterview.ts';
import groupDiscussionRoutes from './routes/groupDiscussion.ts';
import practiceAndToolsRoutes from './routes/practiceAndTools.ts';

/** Creates the Express application with all /api middleware and route handlers. */
export function createApiApp() {
  const app = express();
  app.set('trust proxy', true);

  app.use(express.json({ limit: '6mb' }));
  app.use(express.urlencoded({ extended: true, limit: '6mb' }));

  // Simple in-memory rate limiting for API routes
  const rateBuckets = new Map<string, { count: number; resetAt: number }>();
  app.use('/api', (req, res, next) => {
    const key = req.ip || 'global';
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    } else {
      bucket.count++;
      if (bucket.count > 240) {
        res.status(429).json({ error: 'Too many requests. Please slow down.' });
        return;
      }
    }
    next();
  });

  // Ensure DB schema/pool and initial curriculum seed exist (needed for serverless cold starts)
  app.use('/api', async (_req, res, next) => {
    try {
      await initializeDatabase();
      await ensureSeedData();
      next();
    } catch (error) {
      console.error('Database initialization failed:', error);
      res.status(503).json({
        error: 'Database is not initialized or unreachable. Verify DATABASE_URL in server environment.',
      });
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      database: getDatabaseMode(),
      geminiConfigured: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY',
      ),
    });
  });

  app.use('/api/auth', authAndProfileRoutes);
  app.use('/api/tutor', englishTutorRoutes);
  app.use('/api/interview', mockInterviewRoutes);
  app.use('/api/gd', groupDiscussionRoutes);
  app.use('/api', practiceAndToolsRoutes);

  return app;
}
