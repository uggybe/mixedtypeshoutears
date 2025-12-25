import type { VercelRequest, VercelResponse } from '@vercel/node';
import { syncMessages } from '../../lib/syncMessages';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Verify cron secret for security
  const authHeader = req.headers.authorization;

  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    console.log('[Cron] Starting scheduled sync...');
    const result = await syncMessages();

    console.log(`[Cron] Sync completed: ${result.messagesProcessed} messages`);

    res.json({
      success: true,
      messagesProcessed: result.messagesProcessed,
      errors: result.errors
    });
  } catch (error) {
    console.error('[Cron] Sync failed:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}
