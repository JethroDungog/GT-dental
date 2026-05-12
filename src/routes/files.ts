import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { pipeline } from 'stream/promises';
import { prisma } from '../config/prisma';
import { authenticate } from '../middleware/auth';
import { rbac } from '../middleware/rbac';
import { withAuditContext } from '../middleware/audit';
import { storageService } from '../services/StorageService';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'application/pdf',
  'application/dicom', 'image/dicom',
]);
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

export async function fileRoutes(app: FastifyInstance) {
  // POST /patients/:id/files — multipart upload
  app.post('/patients/:id/files', {
    preHandler: [authenticate, rbac('files', 'create')],
  }, async (request, reply) => {
    const { id: patientId } = request.params as { id: string };

    const patient = await prisma.patient.findUnique({ where: { id: patientId }, select: { id: true } });
    if (!patient) return reply.status(404).send({ error: 'Patient not found' });

    const data = await request.file();
    if (!data) return reply.status(400).send({ error: 'No file provided' });

    // Validate MIME
    if (!ALLOWED_MIME_TYPES.has(data.mimetype)) {
      return reply.status(415).send({ error: `Unsupported file type: ${data.mimetype}` });
    }

    // Stream to buffer and check size
    const chunks: Buffer[] = [];
    for await (const chunk of data.file) {
      chunks.push(chunk);
    }
    const fileBuffer = Buffer.concat(chunks);

    if (fileBuffer.length > MAX_FILE_SIZE) {
      return reply.status(413).send({ error: 'File exceeds 50 MB limit' });
    }

    // Read multipart fields
    const fileTypeField = (data.fields?.fileType as any)?.value ?? 'OTHER';
    const appointmentId = (data.fields?.appointmentId as any)?.value ?? undefined;

    const validFileType = z.enum(['XRAY', 'CONSENT', 'REFERRAL', 'LAB', 'OTHER'])
      .safeParse(fileTypeField);
    if (!validFileType.success) {
      return reply.status(400).send({ error: 'Invalid file type' });
    }

    const { storagePath, sizeBytes } = await storageService.upload(
      fileBuffer,
      data.filename,
      patientId
    );

    const file = await withAuditContext(request.user.sub, () =>
      prisma.file.create({
        data: {
          patientId,
          appointmentId: appointmentId || undefined,
          fileType: validFileType.data,
          originalFilename: data.filename,
          storagePath,
          mimeType: data.mimetype,
          sizeBytes,
          uploadedById: request.user.sub,
        },
      })
    );

    return reply.status(201).send(file);
  });

  // GET /files/:id — stream file with auth check
  app.get('/files/:id', {
    preHandler: [authenticate, rbac('files', 'read')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const file = await prisma.file.findUnique({ where: { id } });
    if (!file) return reply.status(404).send({ error: 'File not found' });

    try {
      const stream = await storageService.download(file.storagePath);
      reply.header('Content-Type', file.mimeType);
      reply.header('Content-Disposition', `inline; filename="${file.originalFilename}"`);
      return reply.send(stream);
    } catch {
      return reply.status(404).send({ error: 'File data not found' });
    }
  });

  // DELETE /files/:id — DENTIST and ADMIN only
  app.delete('/files/:id', {
    preHandler: [authenticate, rbac('files', 'delete')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const file = await prisma.file.findUnique({ where: { id } });
    if (!file) return reply.status(404).send({ error: 'File not found' });

    await storageService.delete(file.storagePath);
    await withAuditContext(request.user.sub, () =>
      prisma.file.delete({ where: { id } })
    );

    return reply.send({ message: 'File deleted' });
  });
}
