import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  const password = await bcrypt.hash('Admin@1234', 12);

  const admin = await prisma.staff.upsert({
    where: { email: 'admin@dental.clinic' },
    update: {},
    create: {
      name: 'System Administrator',
      email: 'admin@dental.clinic',
      passwordHash: password,
      role: 'ADMIN',
    },
  });

  const dentist = await prisma.staff.upsert({
    where: { email: 'drdoe@dental.clinic' },
    update: {},
    create: {
      name: 'Dr. Jane Doe',
      email: 'drdoe@dental.clinic',
      passwordHash: await bcrypt.hash('Dentist@1234', 12),
      role: 'DENTIST',
    },
  });

  const receptionist = await prisma.staff.upsert({
    where: { email: 'reception@dental.clinic' },
    update: {},
    create: {
      name: 'Maria Santos',
      email: 'reception@dental.clinic',
      passwordHash: await bcrypt.hash('Recept@1234', 12),
      role: 'RECEPTIONIST',
    },
  });

  const assistant = await prisma.staff.upsert({
    where: { email: 'assistant@dental.clinic' },
    update: {},
    create: {
      name: 'Ana Reyes',
      email: 'assistant@dental.clinic',
      passwordHash: await bcrypt.hash('Assist@1234', 12),
      role: 'ASSISTANT',
    },
  });

  console.log('✅ Staff seeded:', { admin: admin.email, dentist: dentist.email });

  // Sample patient
  const patient = await prisma.patient.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      firstName: 'Juan',
      lastName: 'Dela Cruz',
      dateOfBirth: new Date('1985-03-15'),
      sex: 'MALE',
      phone: '+63-917-000-0001',
      email: 'juan@example.com',
      address: '123 Rizal St, Manila',
      emergencyContactName: 'Maria Dela Cruz',
      emergencyContactPhone: '+63-917-000-0002',
    },
  });

  await prisma.medicalHistory.upsert({
    where: { patientId: patient.id },
    update: {},
    create: {
      patientId: patient.id,
      allergies: ['Penicillin', 'Latex'],
      currentMedications: ['Metformin 500mg'],
      chronicConditions: ['Type 2 Diabetes'],
      notes: 'Patient requires antibiotic prophylaxis. Glucose check before procedures.',
      lastUpdatedById: dentist.id,
    },
  });

  console.log('✅ Patient seeded:', patient.firstName, patient.lastName);
  console.log('\n📋 Default credentials:');
  console.log('   Admin:       admin@dental.clinic / Admin@1234');
  console.log('   Dentist:     drdoe@dental.clinic / Dentist@1234');
  console.log('   Receptionist: reception@dental.clinic / Recept@1234');
  console.log('   Assistant:   assistant@dental.clinic / Assist@1234');
  console.log('\n⚠️  Change all passwords immediately in production!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
