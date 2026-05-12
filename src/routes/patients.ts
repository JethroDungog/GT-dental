import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import sanitizeHtml from 'sanitize-html';
import { prisma } from '../config/prisma';
import { authenticate } from '../middleware/auth';
import { rbac } from '../middleware/rbac';
import { withAuditContext } from '../middleware/audit';

const NO_HTML = { allowedTags: [], allowedAttributes: {} };
const clean = (s: string) => sanitizeHtml(s, NO_HTML);

const createPatientSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  dateOfBirth: z.string().refine((d) => !isNaN(Date.parse(d)), 'Invalid date'),
  sex: z.enum(['MALE', 'FEMALE', 'OTHER']),
  phone: z.string().min(1).max(30),
  email: z.string().email().optional(),
  address: z.string().max(500).optional(),
  emergencyContactName: z.string().max(100).optional(),
  emergencyContactPhone: z.string().max(30).optional(),
});

const updatePatientSchema = createPatientSchema.partial();

const listQuerySchema = z.object({
  search: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export async function patientRoutes(app: FastifyInstance) {
  // GET /patients
  app.get('/', {
    preHandler: [authenticate, rbac('patients:contacts', 'read')],
  }, async (request, reply) => {
    const query = listQuerySchema.safeParse(request.query);
    if (!query.success) return reply.status(400).send({ error: query.error.flatten() });

    const { search, page, limit } = query.data;
    const skip = (page - 1) * limit;

    const where = search
      ? {
          OR: [
            { firstName: { contains: search, mode: 'insensitive' as const } },
            { lastName: { contains: search, mode: 'insensitive' as const } },
            { phone: { contains: search } },
          ],
        }
      : {};

    const [patients, total] = await Promise.all([
      prisma.patient.findMany({
        where,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phone: true,
          email: true,
          dateOfBirth: true,
          sex: true,
          createdAt: true,
          _count: { select: { appointments: true } },
        },
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.patient.count({ where }),
    ]);

    return reply.send({ data: patients, total, page, limit });
  });

  // POST /patients
  app.post('/', {
    preHandler: [authenticate, rbac('patients:contacts', 'create')],
  }, async (request, reply) => {
    const body = createPatientSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const d = body.data;
    const patient = await withAuditContext(request.user.sub, () =>
      prisma.patient.create({
        data: {
          firstName: clean(d.firstName),
          lastName: clean(d.lastName),
          dateOfBirth: new Date(d.dateOfBirth),
          sex: d.sex,
          phone: clean(d.phone),
          email: d.email ? clean(d.email) : undefined,
          address: d.address ? clean(d.address) : undefined,
          emergencyContactName: d.emergencyContactName ? clean(d.emergencyContactName) : undefined,
          emergencyContactPhone: d.emergencyContactPhone ? clean(d.emergencyContactPhone) : undefined,
        },
      })
    );

    return reply.status(201).send(patient);
  });

  // GET /patients/:id
  app.get('/:id', {
    preHandler: [authenticate, rbac('patients:contacts', 'read')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const patient = await prisma.patient.findUnique({
      where: { id },
      include: {
        medicalHistory: true,
        _count: {
          select: {
            appointments: true,
            treatmentNotes: true,
            files: true,
          },
        },
      },
    });

    if (!patient) return reply.status(404).send({ error: 'Patient not found' });
    return reply.send(patient);
  });

  // PUT /patients/:id
  app.put('/:id', {
    preHandler: [authenticate, rbac('patients:contacts', 'update')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = updatePatientSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const d = body.data;
    const data: Record<string, unknown> = {};
    if (d.firstName) data.firstName = clean(d.firstName);
    if (d.lastName) data.lastName = clean(d.lastName);
    if (d.dateOfBirth) data.dateOfBirth = new Date(d.dateOfBirth);
    if (d.sex) data.sex = d.sex;
    if (d.phone) data.phone = clean(d.phone);
    if (d.email !== undefined) data.email = d.email ? clean(d.email) : null;
    if (d.address !== undefined) data.address = d.address ? clean(d.address) : null;
    if (d.emergencyContactName !== undefined) data.emergencyContactName = d.emergencyContactName ? clean(d.emergencyContactName) : null;
    if (d.emergencyContactPhone !== undefined) data.emergencyContactPhone = d.emergencyContactPhone ? clean(d.emergencyContactPhone) : null;

    try {
      const updated = await withAuditContext(request.user.sub, () =>
        prisma.patient.update({ where: { id }, data })
      );
      return reply.send(updated);
    } catch {
      return reply.status(404).send({ error: 'Patient not found' });
    }
  });

  // GET /patients/:id/appointments
  app.get('/:id/appointments', {
    preHandler: [authenticate, rbac('appointments', 'read')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const appointments = await prisma.appointment.findMany({
      where: { patientId: id },
      include: {
        dentist: { select: { id: true, name: true } },
        assistant: { select: { id: true, name: true } },
      },
      orderBy: { scheduledAt: 'desc' },
    });
    return reply.send(appointments);
  });

  // GET /patients/:id/treatment-notes
  app.get('/:id/treatment-notes', {
    preHandler: [authenticate, rbac('treatment_notes', 'read')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const notes = await prisma.treatmentNote.findMany({
      where: { patientId: id },
      include: {
        authoredBy: { select: { id: true, name: true, role: true } },
        appointment: { select: { id: true, scheduledAt: true, appointmentType: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return reply.send(notes);
  });

  // GET /patients/:id/files
  app.get('/:id/files', {
    preHandler: [authenticate, rbac('files', 'read')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const files = await prisma.file.findMany({
      where: { patientId: id },
      include: {
        uploadedBy: { select: { id: true, name: true } },
      },
      orderBy: { uploadedAt: 'desc' },
    });
    return reply.send(files);
  });

  // GET /patients/:id/invoices
  app.get('/:id/invoices', {
    preHandler: [authenticate, rbac('invoices', 'read')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const invoices = await prisma.invoice.findMany({
      where: { patientId: id },
      include: {
        appointment: { select: { id: true, scheduledAt: true, appointmentType: true } },
      },
      orderBy: { createdAt: 'desc' } as any,
    });
    return reply.send(invoices);
  });

  // GET /patients/:id/chart
  app.get('/:id/chart', {
    preHandler: [authenticate, rbac('dental_chart', 'read')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const entries = await prisma.dentalChartEntry.findMany({
      where: { patientId: id },
      include: {
        recordedBy: { select: { id: true, name: true } },
      },
      orderBy: [{ toothNumber: 'asc' }, { surface: 'asc' }],
    });
    return reply.send(entries);
  });
}
