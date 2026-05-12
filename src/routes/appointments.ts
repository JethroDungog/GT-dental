import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import sanitizeHtml from 'sanitize-html';
import { prisma } from '../config/prisma';
import { authenticate } from '../middleware/auth';
import { rbac } from '../middleware/rbac';
import { withAuditContext } from '../middleware/audit';

const NO_HTML = { allowedTags: [], allowedAttributes: {} };
const clean = (s: string) => sanitizeHtml(s, NO_HTML);

const appointmentSchema = z.object({
  patientId: z.string(),
  dentistId: z.string(),
  assistantId: z.string().optional(),
  scheduledAt: z.string().refine((d) => !isNaN(Date.parse(d)), 'Invalid datetime'),
  durationMinutes: z.number().int().positive().default(30),
  appointmentType: z.enum([
    'CONSULTATION', 'CLEANING', 'EXTRACTION', 'FILLING', 'XRAY', 'FOLLOWUP', 'ROOT_CANAL', 'CROWN_BRIDGE', 'OTHER',
  ]),
  status: z.enum([
    'SCHEDULED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW',
  ]).optional(),
  room: z.string().max(50).optional(),
  notes: z.string().max(2000).optional(),
});

const updateAppointmentSchema = appointmentSchema.partial();

const listQuerySchema = z.object({
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  dentistId: z.string().optional(),
  status: z.enum([
    'SCHEDULED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW',
  ]).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(50),
});

export async function appointmentRoutes(app: FastifyInstance) {
  // GET /appointments
  app.get('/', {
    preHandler: [authenticate, rbac('appointments', 'read')],
  }, async (request, reply) => {
    const query = listQuerySchema.safeParse(request.query);
    if (!query.success) return reply.status(400).send({ error: query.error.flatten() });

    const { dateFrom, dateTo, dentistId, status, page, limit } = query.data;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (dateFrom || dateTo) {
      where.scheduledAt = {};
      if (dateFrom) where.scheduledAt.gte = new Date(dateFrom);
      if (dateTo) where.scheduledAt.lte = new Date(dateTo);
    }
    if (dentistId) where.dentistId = dentistId;
    if (status) where.status = status;

    const [appointments, total] = await Promise.all([
      prisma.appointment.findMany({
        where,
        include: {
          patient: { select: { id: true, firstName: true, lastName: true, phone: true } },
          dentist: { select: { id: true, name: true } },
          assistant: { select: { id: true, name: true } },
        },
        orderBy: { scheduledAt: 'asc' },
        skip,
        take: limit,
      }),
      prisma.appointment.count({ where }),
    ]);

    return reply.send({ data: appointments, total, page, limit });
  });

  // GET /appointments/calendar — grouped by date and dentist
  app.get('/calendar', {
    preHandler: [authenticate, rbac('appointments', 'read')],
  }, async (request, reply) => {
    const query = z.object({
      dateFrom: z.string().optional(),
      dateTo: z.string().optional(),
      dentistId: z.string().optional(),
    }).safeParse(request.query);

    if (!query.success) return reply.status(400).send({ error: query.error.flatten() });

    const { dateFrom, dateTo, dentistId } = query.data;

    // Default: current week
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    const where: any = {
      scheduledAt: {
        gte: dateFrom ? new Date(dateFrom) : startOfWeek,
        lte: dateTo ? new Date(dateTo) : endOfWeek,
      },
      status: { notIn: ['CANCELLED'] },
    };
    if (dentistId) where.dentistId = dentistId;

    const appointments = await prisma.appointment.findMany({
      where,
      include: {
        patient: { select: { id: true, firstName: true, lastName: true } },
        dentist: { select: { id: true, name: true } },
        assistant: { select: { id: true, name: true } },
      },
      orderBy: { scheduledAt: 'asc' },
    });

    // Group by date (YYYY-MM-DD) → dentistId → appointments
    const grouped: Record<string, Record<string, typeof appointments>> = {};
    for (const appt of appointments) {
      const date = appt.scheduledAt.toISOString().split('T')[0];
      if (!grouped[date]) grouped[date] = {};
      if (!grouped[date][appt.dentistId]) grouped[date][appt.dentistId] = [];
      grouped[date][appt.dentistId].push(appt);
    }

    return reply.send(grouped);
  });

  // POST /appointments
  app.post('/', {
    preHandler: [authenticate, rbac('appointments', 'create')],
  }, async (request, reply) => {
    const body = appointmentSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const d = body.data;
    const appointment = await withAuditContext(request.user.sub, () =>
      prisma.appointment.create({
        data: {
          patientId: d.patientId,
          dentistId: d.dentistId,
          assistantId: d.assistantId,
          scheduledAt: new Date(d.scheduledAt),
          durationMinutes: d.durationMinutes,
          appointmentType: d.appointmentType,
          status: d.status ?? 'SCHEDULED',
          room: d.room ? clean(d.room) : undefined,
          notes: d.notes ? clean(d.notes) : undefined,
          createdById: request.user.sub,
        },
        include: {
          patient: { select: { id: true, firstName: true, lastName: true } },
          dentist: { select: { id: true, name: true } },
        },
      })
    );

    return reply.status(201).send(appointment);
  });

  // GET /appointments/:id
  app.get('/:id', {
    preHandler: [authenticate, rbac('appointments', 'read')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const appointment = await prisma.appointment.findUnique({
      where: { id },
      include: {
        patient: {
          include: {
            medicalHistory: true,
          },
        },
        dentist: { select: { id: true, name: true } },
        assistant: { select: { id: true, name: true } },
        treatmentNotes: {
          include: { authoredBy: { select: { id: true, name: true } } },
        },
        files: { include: { uploadedBy: { select: { id: true, name: true } } } },
        invoice: true,
      },
    });

    if (!appointment) return reply.status(404).send({ error: 'Appointment not found' });
    return reply.send(appointment);
  });

  // PUT /appointments/:id
  app.put('/:id', {
    preHandler: [authenticate, rbac('appointments', 'update')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = updateAppointmentSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const d = body.data;
    const data: any = {};
    if (d.patientId) data.patientId = d.patientId;
    if (d.dentistId) data.dentistId = d.dentistId;
    if (d.assistantId !== undefined) data.assistantId = d.assistantId;
    if (d.scheduledAt) data.scheduledAt = new Date(d.scheduledAt);
    if (d.durationMinutes) data.durationMinutes = d.durationMinutes;
    if (d.appointmentType) data.appointmentType = d.appointmentType;
    if (d.status) data.status = d.status;
    if (d.room !== undefined) data.room = d.room ? clean(d.room) : null;
    if (d.notes !== undefined) data.notes = d.notes ? clean(d.notes) : null;

    try {
      const updated = await withAuditContext(request.user.sub, () =>
        prisma.appointment.update({ where: { id }, data })
      );
      return reply.send(updated);
    } catch {
      return reply.status(404).send({ error: 'Appointment not found' });
    }
  });

  // DELETE /appointments/:id — soft delete (set status = CANCELLED)
  app.delete('/:id', {
    preHandler: [authenticate, rbac('appointments', 'delete')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      await withAuditContext(request.user.sub, () =>
        prisma.appointment.update({
          where: { id },
          data: { status: 'CANCELLED' },
        })
      );
      return reply.send({ message: 'Appointment cancelled' });
    } catch {
      return reply.status(404).send({ error: 'Appointment not found' });
    }
  });
}
