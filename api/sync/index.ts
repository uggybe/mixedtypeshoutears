import type { VercelRequest, VercelResponse } from '@vercel/node';
import { syncMessages, syncBitrixMessages, syncHHMessages } from '../../lib/syncMessages';

let isSyncing = false;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'POST') {
    try {
      if (isSyncing) {
        return res.status(409).json({
          error: 'Sync already in progress',
          message: 'Please wait for the current sync to complete'
        });
      }

      const { source } = req.body || {};

      isSyncing = true;

      res.json({
        message: 'Sync started',
        status: 'running',
        source: source || 'all'
      });

      const syncFn = source === 'bitrix24'
        ? syncBitrixMessages
        : source === 'hhru'
          ? syncHHMessages
          : syncMessages;

      syncFn()
        .then(result => {
          console.log(`Sync completed: ${result.messagesProcessed} messages processed`);
          if (result.errors.length > 0) {
            console.error('Sync errors:', result.errors);
          }
        })
        .catch(error => {
          console.error('Sync failed:', error);
        })
        .finally(() => {
          isSyncing = false;
        });
    } catch (error) {
      isSyncing = false;
      console.error('Error starting sync:', error);
      res.status(500).json({ error: 'Failed to start sync' });
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}
