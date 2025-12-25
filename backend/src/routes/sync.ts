import { Router } from 'express';
import { syncMessages, getLastSyncStatus } from '../jobs/syncMessages.js';

const router = Router();

let isSyncing = false;

router.post('/', async (req, res) => {
  try {
    if (isSyncing) {
      return res.status(409).json({
        error: 'Sync already in progress',
        message: 'Please wait for the current sync to complete'
      });
    }

    isSyncing = true;

    res.json({
      message: 'Sync started',
      status: 'running'
    });

    syncMessages()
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
});

router.get('/status', async (req, res) => {
  try {
    const lastSync = await getLastSyncStatus();

    res.json({
      isSyncing,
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
});

export default router;
