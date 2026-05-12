import 'dotenv/config';
import Fastify from 'fastify';
import fastifyCookie from '@fastify/cookie';
import fastifyCors from '@fastify/cors';
import fastifyMultipart from '@fastify/multipart';
import fastifyRateLimit from '@fastify/rate-limit';

import { env, getAllowedOrigins } from './config/env';
import { prisma } from './config/prisma';
import { getEnforcer } from './config/casbin';
import { registerAuditMiddleware } from './middleware/audit';

import { authRoutes } from './routes/auth';
import { patientRoutes } from './routes/patients';
import { appointmentRoutes } from './routes/appointments';
import { noteRoutes } from './routes/notes';
import { chartRoutes } from './routes/chart';
import { settingsRoutes } from './routes/settings';
import { fileRoutes } from './routes/files';
import { invoiceRoutes } from './routes/invoices';
import { staffRoutes } from './routes/staff';
import { auditRoutes } from './routes/audit';

async function bootstrap() {
  const app = Fastify({
    logger: {
      level: env.NODE_ENV === 'production' ? 'warn' : 'info',
      transport:
        env.NODE_ENV !== 'production'
          ? { target: 'pino-pretty', options: { colorize: true } }
          : undefined,
    },
  });

  // ─── Plugins ────────────────────────────────────────────────────────────────

  await app.register(fastifyCookie, { secret: env.COOKIE_SECRET });

  await app.register(fastifyCors, {
    origin: (origin, cb) => {
      // No origin = same-origin server request, always allow
      if (!origin) return cb(null, true);

      // Allow localhost in any form
      if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
        return cb(null, true);
      }

      // Allow ALL private LAN IP ranges automatically
      // so any device on the clinic Wi-Fi works without manual whitelisting
      const isPrivateNetwork =
        /^https?:\/\/192\.168\.\d+\.\d+/.test(origin) ||
        /^https?:\/\/172\.(1[6-9]|2\d|3[01])\.\d+\.\d+/.test(origin) ||
        /^https?:\/\/10\.\d+\.\d+\.\d+/.test(origin);

      if (isPrivateNetwork) return cb(null, true);

      // Fallback: check explicit allowlist from .env
      const allowed = getAllowedOrigins();
      if (allowed.some((o) => origin.startsWith(o))) return cb(null, true);

      cb(new Error('Not allowed by CORS'), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  });

  await app.register(fastifyMultipart, {
    limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
  });

  // Global rate limiting — auth endpoints get tighter limits via per-route config
  await app.register(fastifyRateLimit, {
    global: false, // Apply only where explicitly configured
    max: 200,
    timeWindow: '1 minute',
  });

  // ─── Prisma Audit Middleware ─────────────────────────────────────────────────
  registerAuditMiddleware(prisma as any);

  // ─── Casbin: pre-warm enforcer ───────────────────────────────────────────────
  await getEnforcer();

  // ─── Health check (unauthenticated) ─────────────────────────────────────────
  app.get('/health', async () => ({ status: 'ok', ts: new Date().toISOString() }));

  // ─── API v1 Routes ───────────────────────────────────────────────────────────
  await app.register(
    async (v1) => {
      await v1.register(authRoutes, { prefix: '/auth' });
      await v1.register(patientRoutes, { prefix: '/patients' });
      await v1.register(appointmentRoutes, { prefix: '/appointments' });

      // Notes routes are mixed: /appointments/:id/notes and /notes/:id
      await v1.register(noteRoutes, { prefix: '/' });

      // Chart is sub-route under patients (registered directly in patients.ts)
      // but also has its own chart POST
      await v1.register(chartRoutes, { prefix: '/' });

      // Files: POST /patients/:id/files and GET/DELETE /files/:id
      await v1.register(fileRoutes, { prefix: '/' });

      // Invoices: /appointments/:id/invoice and /invoices/:id
      await v1.register(invoiceRoutes, { prefix: '/' });

      await v1.register(staffRoutes, { prefix: '/staff' });
      await v1.register(auditRoutes, { prefix: '/audit-log' });
      await v1.register(settingsRoutes, { prefix: '/settings' });

      // ── Phase 5: Patient Portal Router stub ──────────────────────────────
      // This router will be activated with OAuth2 patient tokens in Phase 5.
      // Do NOT add auth middleware here until portal is launched.
      await v1.register(async (portalRouter) => {
        portalRouter.get('/', async () => ({
          message: 'Patient portal — Phase 5 (not yet active)',
        }));
      }, { prefix: '/patient' });
    },
    { prefix: '/api/v1' }
  );

  // ─── Global Error Handler ────────────────────────────────────────────────────
  app.setErrorHandler((error, request, reply) => {
    app.log.error(error);
    if (error.validation) {
      return reply.status(400).send({ error: 'Validation error', details: error.validation });
    }
    const statusCode = error.statusCode ?? 500;
    return reply.status(statusCode).send({
      error: statusCode === 500 ? 'Internal server error' : error.message,
    });
  });

  // ─── Start ───────────────────────────────────────────────────────────────────
  try {
    await app.listen({ port: env.PORT, host: env.HOST });
    console.log(`🚀 Server running at http://${env.HOST}:${env.PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }

  // ─── Graceful Shutdown ───────────────────────────────────────────────────────
  const shutdown = async (signal: string) => {
    console.log(`\n${signal} received — shutting down gracefully...`);
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap();
