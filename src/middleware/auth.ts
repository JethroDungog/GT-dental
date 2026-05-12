import { FastifyRequest, FastifyReply } from 'fastify';
import { importSPKI, jwtVerify } from 'jose';
import { loadJwtKeys } from '../config/env';
import { prisma } from '../config/prisma';

export interface JwtPayload {
  sub: string;       // Staff ID
  role: string;      // StaffRole
  email: string;
  type: 'access';
}

// Extend FastifyRequest to carry the authenticated user
declare module 'fastify' {
  interface FastifyRequest {
    user: JwtPayload;
  }
}

let _publicKey: Awaited<ReturnType<typeof importSPKI>> | null = null;

async function getPublicKey() {
  if (_publicKey) return _publicKey;
  const { publicKey } = loadJwtKeys();
  _publicKey = await importSPKI(publicKey, 'RS256');
  return _publicKey;
}

/**
 * Authentication middleware — validates the Bearer JWT in Authorization header.
 * Attaches the decoded payload to request.user.
 */
export async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    const authHeader = request.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return reply.status(401).send({ error: 'Missing or invalid Authorization header' });
    }

    const token = authHeader.slice(7);
    const publicKey = await getPublicKey();

    const { payload } = await jwtVerify(token, publicKey, {
      algorithms: ['RS256'],
    });

    if (payload.type !== 'access') {
      return reply.status(401).send({ error: 'Invalid token type' });
    }

    // Verify the staff member is still active
    const staff = await prisma.staff.findUnique({
      where: { id: payload.sub as string },
      select: { id: true, isActive: true },
    });

    if (!staff || !staff.isActive) {
      return reply.status(401).send({ error: 'Account is inactive or not found' });
    }

    request.user = payload as unknown as JwtPayload;
  } catch {
    return reply.status(401).send({ error: 'Invalid or expired token' });
  }
}
