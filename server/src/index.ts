import path from 'path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { checkDbConnection } from './config/db';
import { env } from './config/env';
import { attachSessionUser, SESSION_COOKIE_NAME } from './middleware/auth';
import { errorHandler } from './middleware/errorHandler';
import { adminRouter } from './modules/admin/admin.routes';
import { assistanceRouter, schemesRouter } from './modules/assistance/assistance.routes';
import { authRouter } from './modules/auth/auth.routes';
import { bloodRouter } from './modules/blood/blood.routes';
import { consultsRouter } from './modules/consults/consults.routes';
import { copilotRouter } from './modules/copilot/copilot.routes';
import {
  carePlansRouter,
  costsRouter,
  quotationsRouter,
} from './modules/costs/costs.routes';
import { documentsRouter } from './modules/documents/documents.routes';
import {
  doctorsRouter,
  facilitiesRouter,
  servicesRouter,
} from './modules/facilities/facilities.routes';
import { familyRouter } from './modules/family/family.routes';
import { globalRouter } from './modules/global/global.routes';
import { notificationsRouter } from './modules/notifications/notifications.routes';
import { privacyRouter } from './modules/privacy/privacy.routes';
import { providerRouter } from './modules/provider/provider.routes';
import { reviewsRouter } from './modules/reviews/reviews.routes';
import { vaultRouter } from './modules/vault/vault.routes';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_ORIGIN,
    credentials: true,
  })
);
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

// CSRF defense-in-depth for cookie-authenticated state-changing requests
app.use((req, res, next) => {
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
  const hasSessionCookie = Boolean(req.cookies?.[SESSION_COOKIE_NAME]);
  const origin = req.get('origin');
  if (isMutation && hasSessionCookie && origin && origin !== env.CLIENT_ORIGIN) {
    res.status(403).json({
      error: 'CSRF_ORIGIN_MISMATCH',
      message: 'Cross-origin state-changing request with session cookie rejected.',
    });
    return;
  }
  next();
});

app.use(attachSessionUser);

// Health check works cleanly even before PostgreSQL is provisioned
app.get('/api/health', async (_req, res) => {
  const dbConnected = await checkDbConnection();
  res.json({
    ok: true,
    app: 'SehatRoute',
    dbConnected,
    phase: 0,
    nonDiagnosticNotice:
      'SehatRoute is a healthcare navigation and cost-intelligence platform, not a medical diagnostic tool. In a medical emergency, call 112 immediately.',
  });
});

// Phase 0 module route mounts (all return structured 501 stubs until their phase)
app.use('/api/auth', authRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/services', servicesRouter);
app.use('/api/doctors', doctorsRouter);
app.use('/api/facilities', facilitiesRouter);
app.use('/api/copilot', copilotRouter);
app.use('/api/costs', costsRouter);
app.use('/api/care-plans', carePlansRouter);
app.use('/api/quotations', quotationsRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/schemes', schemesRouter);
app.use('/api/assistance', assistanceRouter);
app.use('/api/consults', consultsRouter);
app.use('/api/consultations', consultsRouter);
app.use('/api/vault', vaultRouter);
app.use('/api/privacy', privacyRouter);
app.use('/api/family', familyRouter);
app.use('/api/global', globalRouter);
app.use('/api/blood', bloodRouter);
app.use('/api/blood-banks', bloodRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/provider', providerRouter);
app.use('/api/admin', adminRouter);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

const clientDistPath = path.resolve(__dirname, '../../client/dist');

app.use(express.static(clientDistPath));

app.get('*', (_req, res) => {
  res.sendFile(path.join(clientDistPath, 'index.html'));
});

app.use(errorHandler);

export { app };

process.on('unhandledRejection', (err) => {
  console.error('[UnhandledRejection]', err instanceof Error ? err.message : err);
});

if (require.main === module) {
  app.listen(env.PORT, () => {
    console.log(`SehatRoute API server listening on http://localhost:${env.PORT}`);
  });
}
