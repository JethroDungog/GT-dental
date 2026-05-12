import { PrismaClient, AuditAction } from '@prisma/client';
import { prisma } from '../config/prisma';

// Tables to track — add or remove as needed
const AUDITED_TABLES = new Set([
  'patients',
  'medical_history',
  'appointments',
  'treatment_notes',
  'dental_chart_entries',
  'files',
  'invoices',
  'staff',
]);

// The context key we use to pass staffId through Prisma middleware
export type AuditContext = { staffId: string };

/**
 * Registers a Prisma middleware that writes to audit_log for every
 * CREATE / UPDATE / DELETE mutation on audited tables.
 *
 * Call this once after the Prisma client is instantiated.
 *
 * To pass the staffId into the middleware, use:
 *   prisma.$use(auditMiddleware)
 *   ... and call prisma as a transaction with ctx:
 *   prisma.$transaction(fn, { ctx: { staffId } })  — not available yet in all versions.
 *
 * For broad compatibility we use a thread-local AsyncLocalStorage pattern.
 */
import { AsyncLocalStorage } from 'async_hooks';

export const auditContextStorage = new AsyncLocalStorage<AuditContext>();

/**
 * Run a block of Prisma operations with an audit context.
 * Any mutations inside fn will be attributed to staffId.
 */
export function withAuditContext<T>(
  staffId: string,
  fn: () => Promise<T>
): Promise<T> {
  return auditContextStorage.run({ staffId }, fn);
}

// Map Prisma action strings to AuditAction enum
function mapAction(prismaAction: string): AuditAction | null {
  switch (prismaAction) {
    case 'create':
    case 'createMany':
      return 'CREATE';
    case 'update':
    case 'updateMany':
    case 'upsert':
      return 'UPDATE';
    case 'delete':
    case 'deleteMany':
      return 'DELETE';
    default:
      return null;
  }
}

// Map Prisma model name to table name
function modelToTable(model: string | undefined): string | null {
  const map: Record<string, string> = {
    Patient: 'patients',
    MedicalHistory: 'medical_history',
    Appointment: 'appointments',
    TreatmentNote: 'treatment_notes',
    DentalChartEntry: 'dental_chart_entries',
    File: 'files',
    Invoice: 'invoices',
    Staff: 'staff',
  };
  return model ? map[model] ?? null : null;
}

/**
 * Registers the Prisma audit middleware on the given client.
 */
export function registerAuditMiddleware(client: PrismaClient): void {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (client as any).$use(async (params: any, next: (p: any) => Promise<any>) => {
    const tableName = modelToTable(params.model);
    const action = mapAction(params.action);

    if (!tableName || !action || !AUDITED_TABLES.has(tableName)) {
      return next(params);
    }

    const ctx = auditContextStorage.getStore();
    if (!ctx) {
      // No audit context — proceed without logging (e.g. seed scripts)
      return next(params);
    }

    // Capture before-state for UPDATE and DELETE
    let beforeData: Record<string, unknown> | null = null;
    if ((action === 'UPDATE' || action === 'DELETE') && params.args?.where) {
      try {
        // Dynamic model access for pre-capture
        beforeData = await (prisma as any)[params.model.charAt(0).toLowerCase() + params.model.slice(1)].findUnique({
          where: params.args.where,
        });
      } catch {
        // non-fatal — proceed
      }
    }

    const result = await next(params);

    // Determine the record ID
    const recordId =
      result?.id ??
      (typeof params.args?.where?.id === 'string' ? params.args.where.id : 'unknown');

    try {
      await prisma.auditLog.create({
        data: {
          tableName,
          recordId: String(recordId),
          action,
          performedById: ctx.staffId,
          beforeData: beforeData ? (beforeData as any) : undefined,
          afterData: action !== 'DELETE' && result ? (result as any) : undefined,
        },
      });
    } catch (err) {
      // Audit failure must never break the main operation
      console.error('[Audit] Failed to write audit log:', err);
    }

    return result;
  });
}
