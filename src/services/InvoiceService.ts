import { prisma } from '../config/prisma';
import { withAuditContext } from '../middleware/audit';
import { Prisma } from '@prisma/client';

export type LineItem = {
  description: string;
  quantity: number;
  unit_price: number;
};

// ─── Invoice Service ───────────────────────────────────────────────────────────

export class InvoiceService {
  /**
   * Calculates the total amount from an array of line items.
   */
  calculateTotal(lineItems: LineItem[]): number {
    return lineItems.reduce((sum, item) => {
      return sum + item.quantity * item.unit_price;
    }, 0);
  }

  /**
   * Creates a draft invoice for an appointment.
   */
  async createDraft(
    staffId: string,
    appointmentId: string,
    lineItems: LineItem[],
    currency = 'PHP'
  ) {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: { patientId: true, invoice: { select: { id: true } } },
    });

    if (!appointment) {
      throw new Error('Appointment not found');
    }
    if (appointment.invoice) {
      throw new Error('An invoice already exists for this appointment');
    }

    const total = this.calculateTotal(lineItems);

    return withAuditContext(staffId, () =>
      prisma.invoice.create({
        data: {
          patientId: appointment.patientId,
          appointmentId,
          lineItems: lineItems as unknown as Prisma.InputJsonValue,
          totalAmount: total,
          currency,
          status: 'DRAFT',
          createdById: staffId,
        },
      })
    );
  }

  /**
   * Updates an invoice's line items (recalculates total) and/or status.
   */
  async update(
    staffId: string,
    invoiceId: string,
    updates: {
      lineItems?: LineItem[];
      status?: 'DRAFT' | 'ISSUED' | 'PAID' | 'CANCELLED';
    }
  ) {
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
    });
    if (!invoice) throw new Error('Invoice not found');

    const data: Prisma.InvoiceUpdateInput = {};

    if (updates.lineItems !== undefined) {
      data.lineItems = updates.lineItems as unknown as Prisma.InputJsonValue;
      data.totalAmount = this.calculateTotal(updates.lineItems);
    }

    if (updates.status) {
      data.status = updates.status;
      if (updates.status === 'ISSUED') data.issuedAt = new Date();
      if (updates.status === 'PAID') data.paidAt = new Date();
    }

    return withAuditContext(staffId, () =>
      prisma.invoice.update({ where: { id: invoiceId }, data })
    );
  }
}

export const invoiceService = new InvoiceService();
