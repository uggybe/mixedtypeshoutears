import express from 'express';
import cors from 'cors';
import cron from 'node-cron';
import { config } from './config/index.js';
import employeesRouter from './routes/employees.js';
import analyticsRouter from './routes/analytics.js';
import syncRouter from './routes/sync.js';
import { syncMessages } from './jobs/syncMessages.js';

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/employees', employeesRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/sync', syncRouter);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

cron.schedule(config.syncCron, async () => {
  console.log('[Cron] Starting scheduled sync...');
  try {
    const result = await syncMessages();
    console.log(`[Cron] Sync completed: ${result.messagesProcessed} messages`);
  } catch (error) {
    console.error('[Cron] Sync failed:', error);
  }
});

app.listen(config.port, () => {
  console.log(`Server running on http://localhost:${config.port}`);
  console.log(`Sync scheduled: ${config.syncCron}`);
});
