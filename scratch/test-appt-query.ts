import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function test() {
  const r = await prisma.appointment.findUnique({
    where: { id: 'cmorzwish0001klbo6g40jml6' },
    include: {
      patient: { include: { medicalHistory: true } },
      dentist: { select: { id: true, name: true } },
      assistant: { select: { id: true, name: true } },
      treatmentNotes: { include: { authoredBy: { select: { id: true, name: true } } } },
      files: { include: { uploadedBy: { select: { id: true, name: true } } } },
      invoice: true,
    }
  });
  console.log('SUCCESS:', r?.patient?.firstName, r?.patient?.lastName, '| type:', r?.appointmentType);
  await prisma.$disconnect();
}
test().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
