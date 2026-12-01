import cors from 'cors';
import express from 'express';
import { getDb } from './db';
import { analyticsRouter } from './routes/analytics';
import { authRouter } from './routes/auth';
import { complaintsRouter } from './routes/complaints';
import { escalationRouter, runEscalationSweep } from './routes/escalation';
import { notificationsRouter } from './routes/notifications';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, backend: 'express-sqlite' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/complaints', complaintsRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/escalations', escalationRouter);

  return app;
}

const isMain =
  process.argv[1]?.endsWith('server/index.ts') ||
  process.argv[1]?.endsWith('server\\index.ts');

if (isMain) {
  getDb();
  const app = createApp();
  const port = Number(process.env.PORT || 4000);
  app.listen(port, () => {
    console.log(`Swachtta API server running at http://localhost:${port}`);
  });

  // Hourly automatic overdue escalation sweep
  setInterval(() => {
    try {
      const res = runEscalationSweep();
      if (res.escalated > 0) {
        console.log(`[Escalation] Escalated ${res.escalated} overdue complaint(s).`);
      }
    } catch (err) {
      console.error('[Escalation] Sweep error:', err);
    }
  }, 60 * 60 * 1000);
}
