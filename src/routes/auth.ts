import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import bcrypt from 'bcrypt';
import {
  importPKCS8,
  importSPKI,
  SignJWT,
  jwtVerify,
} from 'jose';
import { prisma } from '../config/prisma';
import { loadJwtKeys, env } from '../config/env';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

let _privateKey: any = null;
let _publicKey: any = null;

async function getKeys() {
  if (_privateKey && _publicKey) return { privateKey: _privateKey, publicKey: _publicKey };
  const keys = loadJwtKeys();
  _privateKey = await importPKCS8(keys.privateKey, 'RS256');
  _publicKey = await importSPKI(keys.publicKey, 'RS256');
  return { privateKey: _privateKey, publicKey: _publicKey };
}

async function signAccessToken(staffId: string, role: string, email: string) {
  const { privateKey } = await getKeys();
  return new SignJWT({ sub: staffId, role, email, type: 'access' })
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuedAt()
    .setExpirationTime(`${env.ACCESS_TOKEN_TTL}s`)
    .sign(privateKey);
}

async function signRefreshToken(staffId: string) {
  const { privateKey } = await getKeys();
  return new SignJWT({ sub: staffId, type: 'refresh' })
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuedAt()
    .setExpirationTime(`${env.REFRESH_TOKEN_TTL}s`)
    .sign(privateKey);
}

export async function authRoutes(app: FastifyInstance) {
  // POST /auth/login
  app.post('/login', {
    config: { rateLimit: { max: env.RATE_LIMIT_MAX, timeWindow: env.RATE_LIMIT_TIME_WINDOW } },
  }, async (request, reply) => {
    const body = loginSchema.safeParse(request.body);
    if (!body.success) {
      return reply.status(400).send({ error: 'Invalid input', details: body.error.flatten() });
    }

    const staff = await prisma.staff.findUnique({
      where: { email: body.data.email },
      select: { id: true, name: true, email: true, role: true, passwordHash: true, isActive: true },
    });

    if (!staff || !staff.isActive) {
      // Constant-time rejection to prevent user enumeration
      await bcrypt.compare('dummy', '$2b$12$invalid.hash.padding.here.1234567890');
      return reply.status(401).send({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(body.data.password, staff.passwordHash);
    if (!valid) {
      return reply.status(401).send({ error: 'Invalid credentials' });
    }

    const accessToken = await signAccessToken(staff.id, staff.role, staff.email);
    const refreshToken = await signRefreshToken(staff.id);

    reply.setCookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/api/v1/auth/refresh',
      maxAge: env.REFRESH_TOKEN_TTL,
    });

    return reply.send({
      accessToken,
      user: { id: staff.id, name: staff.name, email: staff.email, role: staff.role },
    });
  });

  // POST /auth/refresh
  app.post('/refresh', async (request, reply) => {
    const token = request.cookies?.refreshToken;
    if (!token) {
      return reply.status(401).send({ error: 'No refresh token' });
    }

    try {
      const { publicKey } = await getKeys();
      const { payload } = await jwtVerify(token, publicKey, { algorithms: ['RS256'] });

      if (payload.type !== 'refresh') {
        return reply.status(401).send({ error: 'Invalid token type' });
      }

      const staff = await prisma.staff.findUnique({
        where: { id: payload.sub as string },
        select: { id: true, name: true, email: true, role: true, isActive: true },
      });

      if (!staff || !staff.isActive) {
        return reply.status(401).send({ error: 'Account not found or inactive' });
      }

      const accessToken = await signAccessToken(staff.id, staff.role, staff.email);
      return reply.send({ accessToken });
    } catch {
      return reply.status(401).send({ error: 'Invalid or expired refresh token' });
    }
  });

  // POST /auth/logout
  app.post('/logout', async (request, reply) => {
    reply.clearCookie('refreshToken', { path: '/api/v1/auth/refresh' });
    return reply.send({ message: 'Logged out successfully' });
  });
}
