import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { initializeSchema, UPLOADS_DIR } from './server/db';
import { seedInitialData } from './server/seed';
import { verifyCsrfIfCookieAuth } from './server/auth';
import authRoutes from './server/routes/auth';
import profileRoutes from './server/routes/profiles';
import matchingRoutes from './server/routes/matching';
import adminRoutes from './server/routes/admin';
import publicRoutes from './server/routes/public';
import chatRoutes from './server/routes/chat';

async function startServer() {
  initializeSchema();
  seedInitialData();

  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());
  app.use(verifyCsrfIfCookieAuth);

  // Serve uploaded photographs safely from disk
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d', index: false }));

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/public', publicRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api', profileRoutes);
  app.use('/api', matchingRoutes);
  app.use('/api/admin', adminRoutes);

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Error handler for multer & malformed JSON
  app.use((err: Error, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Bad request.' });
    }
    next();
  });

  const distPath = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (isProd) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vivah server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
