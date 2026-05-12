import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import sanitizeHtml from 'sanitize-html';
import { prisma } from '../config/prisma';
import { authenticate } from '../middleware/auth';
import { rbac } from '../middleware/rbac';
import { withAuditContext } from '../middleware/audit';

const NO_HTML = { allowedTags: [], allowedAttributes: {} };
const clean = (s: string) => sanitizeHtml(s, NO_HTML);

const createNoteSchema = z.object({
  patientId: z.string(),
  content: z.string().min(1),
  toothNumbers: z.array(z.number().int().min(1).max(32)).default([]),
  procedureCodes: z.array(z.string().max(20)).default([]),
  isInternalOnly: z.boolean().default(false),
});

const updateNoteSchema = z.object({
  content: z.string().min(1).optional(),
  toothNumbers: z.array(z.number().int().min(1).max(32)).optional(),
  procedureCodes: z.array(z.string().max(20)).optional(),
  isInternalOnly: z.boolean().optional(),
});

export async function noteRoutes(app: FastifyInstance) {
  // POST /appointments/:appointmentId/notes — create treatment note
  app.post('/appointments/:appointmentId/notes', {
    preHandler: [authenticate, rbac('treatment_notes', 'create')],
  }, async (request, reply) => {
    const { appointmentId } = request.params as { appointmentId: string };
    const body = createNoteSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const d = body.data;

    // Verify appointment exists
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: { id: true, patientId: true },
    });
    if (!appointment) return reply.status(404).send({ error: 'Appointment not found' });

    const note = await withAuditContext(request.user.sub, () =>
      prisma.treatmentNote.create({
        data: {
          appointmentId,
          patientId: d.patientId || appointment.patientId,
          authoredById: request.user.sub,
          content: clean(d.content),
          toothNumbers: d.toothNumbers,
          procedureCodes: d.procedureCodes,
          isInternalOnly: d.isInternalOnly,
        },
        include: {
          authoredBy: { select: { id: true, name: true, role: true } },
        },
      })
    );

    return reply.status(201).send(note);
  });

  // PUT /notes/:id — update (blocked if signed off)
  app.put('/notes/:id', {
    preHandler: [authenticate, rbac('treatment_notes', 'update')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = updateNoteSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const existing = await prisma.treatmentNote.findUnique({ where: { id } });
    if (!existing) return reply.status(404).send({ error: 'Note not found' });

    // Signed-off notes are immutable
    if (existing.isSignedOff) {
      return reply.status(409).send({ error: 'Cannot edit a signed-off treatment note' });
    }

    const d = body.data;
    const data: any = {};
    if (d.content !== undefined) data.content = clean(d.content);
    if (d.toothNumbers !== undefined) data.toothNumbers = d.toothNumbers;
    if (d.procedureCodes !== undefined) data.procedureCodes = d.procedureCodes;
    if (d.isInternalOnly !== undefined) data.isInternalOnly = d.isInternalOnly;

    const updated = await withAuditContext(request.user.sub, () =>
      prisma.treatmentNote.update({ where: { id }, data })
    );
    return reply.send(updated);
  });

  // POST /notes/:id/sign-off — lock note (DENTIST only)
  app.post('/notes/:id/sign-off', {
    preHandler: [authenticate, rbac('treatment_notes', 'update')],
  }, async (request, reply) => {
    // Extra check: only DENTIST can sign off
    if (request.user.role !== 'DENTIST') {
      return reply.status(403).send({ error: 'Only dentists can sign off treatment notes' });
    }

    const { id } = request.params as { id: string };
    const existing = await prisma.treatmentNote.findUnique({ where: { id } });
    if (!existing) return reply.status(404).send({ error: 'Note not found' });

    if (existing.isSignedOff) {
      return reply.status(409).send({ error: 'Note is already signed off' });
    }

    const updated = await withAuditContext(request.user.sub, () =>
      prisma.treatmentNote.update({
        where: { id },
        data: { isSignedOff: true, signedOffAt: new Date() },
      })
    );
    return reply.send(updated);
  });
}
