import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { authenticate } from '../middleware/auth';
import { rbac } from '../middleware/rbac';
import { withAuditContext } from '../middleware/audit';

const settingsSchema = z.object({
  clinicName: z.string().min(1).max(100),
  timezone: z.string().min(1),
  slotDuration: z.number().int().min(5).max(120),
});

export async function settingsRoutes(app: FastifyInstance) {
  // GET /settings
  app.get('/', {
    preHandler: [authenticate], // Any authenticated user can READ settings
  }, async (request, reply) => {
    let settings = await prisma.systemSettings.findUnique({
      where: { id: 'global' },
    });

    // Seed defaults if it doesn't exist yet
    if (!settings) {
      settings = await prisma.systemSettings.create({
        data: {
          id: 'global',
          clinicName: process.env.VITE_CLINIC_NAME || 'Dental Clinic',
          timezone: 'Asia/Manila',
          slotDuration: 30,
        },
      });
    }

    return reply.send(settings);
  });

  // PUT /settings
  app.put('/', {
    preHandler: [authenticate, rbac('system_config', 'update')], // Only ADMIN
  }, async (request, reply) => {
    const body = settingsSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const settings = await withAuditContext(request, async () => {
      return prisma.systemSettings.upsert({
        where: { id: 'global' },
        update: body.data,
        create: {
          id: 'global',
          ...body.data,
        },
      });
    }, 'SystemSettings', 'global', 'UPDATE');

    return reply.send(settings);
  });
}
