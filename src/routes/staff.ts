import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import bcrypt from 'bcrypt';
import sanitizeHtml from 'sanitize-html';
import { prisma } from '../config/prisma';
import { authenticate } from '../middleware/auth';
import { rbac } from '../middleware/rbac';
import { withAuditContext } from '../middleware/audit';

const NO_HTML = { allowedTags: [], allowedAttributes: {} };
const clean = (s: string) => sanitizeHtml(s, NO_HTML);

const BCRYPT_ROUNDS = 12;

const createStaffSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  role: z.enum(['RECEPTIONIST', 'ASSISTANT', 'DENTIST', 'ADMIN']),
});

const updateStaffSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  email: z.string().email().optional(),
  role: z.enum(['RECEPTIONIST', 'ASSISTANT', 'DENTIST', 'ADMIN']).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).max(128).optional(),
});

export async function staffRoutes(app: FastifyInstance) {
  // GET /staff — list all (ADMIN only)
  app.get('/', {
    preHandler: [authenticate, rbac('staff', 'read')],
  }, async (request, reply) => {
    const { role, isActive } = request.query as { role?: string; isActive?: string };
    console.log('[Staff API] Query:', { role, isActive });
    
    const where: any = {};
    if (role) where.role = role as any;
    if (isActive !== undefined) {
      where.isActive = isActive === 'true';
    }

    const staff = await prisma.staff.findMany({
      where,
      select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true, updatedAt: true },
      orderBy: { name: 'asc' },
    });
    console.log('[Staff API] Found:', staff.length);
    return reply.send(staff);
  });

  // POST /staff — create account (ADMIN only)
  app.post('/', {
    preHandler: [authenticate, rbac('staff', 'create')],
  }, async (request, reply) => {
    const body = createStaffSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const existing = await prisma.staff.findUnique({ where: { email: body.data.email } });
    if (existing) return reply.status(409).send({ error: 'Email already in use' });

    const passwordHash = await bcrypt.hash(body.data.password, BCRYPT_ROUNDS);

    const staff = await withAuditContext(request.user.sub, () =>
      prisma.staff.create({
        data: {
          name: clean(body.data.name),
          email: body.data.email.toLowerCase(),
          passwordHash,
          role: body.data.role,
        },
        select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
      })
    );

    return reply.status(201).send(staff);
  });

  // PUT /staff/:id — update role, deactivate (ADMIN only)
  app.put('/:id', {
    preHandler: [authenticate, rbac('staff', 'update')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = updateStaffSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const data: any = {};
    if (body.data.name) data.name = clean(body.data.name);
    if (body.data.email) data.email = body.data.email.toLowerCase();
    if (body.data.role) data.role = body.data.role;
    if (body.data.isActive !== undefined) data.isActive = body.data.isActive;
    if (body.data.password) {
      data.passwordHash = await bcrypt.hash(body.data.password, BCRYPT_ROUNDS);
    }

    try {
      const updated = await withAuditContext(request.user.sub, () =>
        prisma.staff.update({
          where: { id },
          data,
          select: { id: true, name: true, email: true, role: true, isActive: true, updatedAt: true },
        })
      );
      return reply.send(updated);
    } catch {
      return reply.status(404).send({ error: 'Staff member not found' });
    }
  });

  // DELETE /staff/:id — soft delete (set isActive = false)
  app.delete('/:id', {
    preHandler: [authenticate, rbac('staff', 'delete')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    // Prevent self-deletion
    if (id === request.user.sub) {
      return reply.status(400).send({ error: 'Cannot deactivate your own account' });
    }

    try {
      await withAuditContext(request.user.sub, () =>
        prisma.staff.update({ where: { id }, data: { isActive: false } })
      );
      return reply.send({ message: 'Staff member deactivated' });
    } catch {
      return reply.status(404).send({ error: 'Staff member not found' });
    }
  });
}
