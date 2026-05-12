import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { authenticate } from '../middleware/auth';
import { rbac } from '../middleware/rbac';
import { invoiceService } from '../services/InvoiceService';

const lineItemSchema = z.object({
  description: z.string().min(1).max(200),
  quantity: z.number().int().positive(),
  unit_price: z.number().positive(),
});

const createInvoiceSchema = z.object({
  lineItems: z.array(lineItemSchema).min(1),
  currency: z.string().length(3).default('PHP'),
});

const updateInvoiceSchema = z.object({
  lineItems: z.array(lineItemSchema).optional(),
  status: z.enum(['DRAFT', 'ISSUED', 'PAID', 'CANCELLED']).optional(),
});

export async function invoiceRoutes(app: FastifyInstance) {
  // POST /appointments/:appointmentId/invoice — create draft
  app.post('/appointments/:appointmentId/invoice', {
    preHandler: [authenticate, rbac('invoices', 'create')],
  }, async (request, reply) => {
    const { appointmentId } = request.params as { appointmentId: string };
    const body = createInvoiceSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    try {
      const invoice = await invoiceService.createDraft(
        request.user.sub,
        appointmentId,
        body.data.lineItems,
        body.data.currency
      );
      return reply.status(201).send(invoice);
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  });

  // PUT /invoices/:id — update line items or status
  app.put('/invoices/:id', {
    preHandler: [authenticate, rbac('invoices', 'update')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = updateInvoiceSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    try {
      const invoice = await invoiceService.update(request.user.sub, id, body.data);
      return reply.send(invoice);
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  });

  // GET /invoices/:id — detail
  app.get('/invoices/:id', {
    preHandler: [authenticate, rbac('invoices', 'read')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        patient: { select: { id: true, firstName: true, lastName: true } },
        appointment: {
          select: { id: true, scheduledAt: true, appointmentType: true, dentist: { select: { id: true, name: true } } },
        },
        createdBy: { select: { id: true, name: true } },
      },
    });

    if (!invoice) return reply.status(404).send({ error: 'Invoice not found' });
    return reply.send(invoice);
  });
}
