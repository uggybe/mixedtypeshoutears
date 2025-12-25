import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getLastSyncStatus } from '../../lib/syncMessages';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const lastSync = await getLastSyncStatus();

    res.json({
      isSyncing: false,
      lastSync: lastSync ? {
        id: lastSync.id,
        status: lastSync.status,
        startedAt: lastSync.startedAt,
        completedAt: lastSync.completedAt,
        messagesCount: lastSync.messagesCount,
        error: lastSync.error
      } : null
    });
  } catch (error) {
    console.error('Error fetching sync status:', error);
    res.status(500).json({ error: 'Failed to fetch sync status' });
  }
}
