import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { authenticate } from '../middleware/auth';
import { rbac } from '../middleware/rbac';
import { withAuditContext } from '../middleware/audit';

const chartEntrySchema = z.object({
  toothNumber: z.number().int().min(1).max(32),
  surface: z.enum(['MESIAL', 'DISTAL', 'OCCLUSAL', 'BUCCAL', 'LINGUAL']),
  condition: z.enum(['HEALTHY', 'CARIES', 'FILLED', 'CROWN', 'MISSING', 'IMPLANT', 'WATCH']),
});

export async function chartRoutes(app: FastifyInstance) {
  // POST /patients/:id/chart — add or upsert a chart entry
  app.post('/patients/:id/chart', {
    preHandler: [authenticate, rbac('dental_chart', 'create')],
  }, async (request, reply) => {
    const { id: patientId } = request.params as { id: string };
    const body = chartEntrySchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const patient = await prisma.patient.findUnique({ where: { id: patientId }, select: { id: true } });
    if (!patient) return reply.status(404).send({ error: 'Patient not found' });

    const { toothNumber, surface, condition } = body.data;

    // Upsert: one entry per patient/tooth/surface
    const entry = await withAuditContext(request.user.sub, () =>
      prisma.dentalChartEntry.upsert({
        where: { patientId_toothNumber_surface: { patientId, toothNumber, surface } },
        create: {
          patientId,
          toothNumber,
          surface,
          condition,
          recordedById: request.user.sub,
        },
        update: {
          condition,
          recordedById: request.user.sub,
          recordedAt: new Date(),
        },
        include: { recordedBy: { select: { id: true, name: true } } },
      })
    );

    return reply.status(201).send(entry);
  });
}
