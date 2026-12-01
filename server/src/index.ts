import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import authRoutes from './routes/auth.js';
import accountsRoutes from './routes/accounts.js';
import teamRoutes from './routes/team.js';
import settingsRoutes from './routes/settings.js';
import summaryRoutes from './routes/summary.js';
import notificationsRoutes from './routes/notifications.js';
import { startScheduler } from './scheduler.js';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: [config.clientUrl, 'https://dashboard-socialmedia-1.onrender.com'].filter(Boolean),
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/accounts', accountsRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/summary', summaryRoutes);
app.use('/api/notifications', notificationsRoutes);

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[Server Error]', err?.message || err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(config.port, () => {
  console.log(`Super Admin Dashboard API listening on port ${config.port}`);
  console.log('[Startup Env Check]', {
    YOUTUBE_CLIENT_ID: config.youtube.clientId ? 'configured' : 'MISSING',
    YOUTUBE_CLIENT_SECRET: config.youtube.clientSecret ? 'configured' : 'MISSING',
    YOUTUBE_REDIRECT_URI: config.youtube.redirectUri,
    INSTAGRAM_CLIENT_ID: config.instagram.clientId ? 'configured' : 'MISSING',
    INSTAGRAM_CLIENT_SECRET: config.instagram.clientSecret ? 'configured' : 'MISSING',
    ENCRYPTION_KEY: config.encryptionKey ? 'configured' : 'MISSING',
  });
  startScheduler();
});
