import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { authenticate } from '../middleware/auth';
import { rbac } from '../middleware/rbac';

const auditQuerySchema = z.object({
  tableName: z.string().optional(),
  recordId: z.string().optional(),
  performedBy: z.string().optional(),
  action: z.enum(['CREATE', 'UPDATE', 'DELETE']).optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(50),
});

export async function auditRoutes(app: FastifyInstance) {
  // GET /audit-log — filterable (ADMIN only)
  app.get('/', {
    preHandler: [authenticate, rbac('audit_log', 'read')],
  }, async (request, reply) => {
    const query = auditQuerySchema.safeParse(request.query);
    if (!query.success) return reply.status(400).send({ error: query.error.flatten() });

    const { tableName, recordId, performedBy, action, dateFrom, dateTo, page, limit } = query.data;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (tableName) where.tableName = tableName;
    if (recordId) where.recordId = recordId;
    if (performedBy) where.performedById = performedBy;
    if (action) where.action = action;
    if (dateFrom || dateTo) {
      where.performedAt = {};
      if (dateFrom) where.performedAt.gte = new Date(dateFrom);
      if (dateTo) where.performedAt.lte = new Date(dateTo);
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: {
          performedBy: { select: { id: true, name: true, role: true } },
        },
        orderBy: { performedAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ]);

    return reply.send({ data: logs, total, page, limit });
  });
}
