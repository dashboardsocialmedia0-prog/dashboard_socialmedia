import cron from 'node-cron';
import { syncAllAccounts } from './services/syncService.js';
import { runScheduledCheck } from './services/notificationService.js';

export function startScheduler() {
  // Daily snapshot job at 00:05
  cron.schedule('5 0 * * *', async () => {
    console.log('[Scheduler] Running daily 00:05 sync...');
    await syncAllAccounts();
  });

  // Refresh every 1 hour
  cron.schedule('0 * * * *', async () => {
    console.log('[Scheduler] Running hourly refresh...');
    await syncAllAccounts();
  });

  // 9:00 AM manager reminder
  cron.schedule('0 9 * * *', async () => {
    console.log('[Scheduler] Running 09:00 check...');
    await runScheduledCheck('09:00');
  });

  // 12:00 PM check (managers + Super Admin)
  cron.schedule('0 12 * * *', async () => {
    console.log('[Scheduler] Running 12:00 check...');
    await runScheduledCheck('12:00');
  });

  // 6:00 PM final check (managers + Super Admin)
  cron.schedule('0 18 * * *', async () => {
    console.log('[Scheduler] Running 18:00 final check...');
    await runScheduledCheck('18:00');
  });
}
