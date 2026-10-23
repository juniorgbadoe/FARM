import 'dotenv/config';
import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEMO = {
  farmId: '11111111-1111-4111-8111-111111111111',
  houseId: '22222222-2222-4222-8222-222222222222',
  batchId: '33333333-3333-4333-8333-333333333333',
  feedStarterId: '44444444-4444-4444-8444-444444444444',
  feedGrowerId: '55555555-5555-4555-8555-555555555555',
  vaccine1Id: '66666666-6666-4666-8666-666666666666',
  vaccine2Id: '77777777-7777-4777-8777-777777777777'
};

function daysAgo(days: number): Date {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() - days);
  return date;
}

async function main() {
  const email = (process.env.SEED_EMAIL ?? 'demo@goliath.local').toLowerCase();
  const password = process.env.SEED_PASSWORD ?? 'changeme123';
  const passwordHash = await argon2.hash(password);

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, name: 'Éleveur Démo', passwordHash }
  });

  await prisma.farm.upsert({
    where: { id: DEMO.farmId },
    update: { name: 'Ma Ferme Ma Passion' },
    create: { id: DEMO.farmId, name: 'Ma Ferme Ma Passion' }
  });

  await prisma.farmMember.upsert({
    where: { farmId_userId: { farmId: DEMO.farmId, userId: user.id } },
    update: { role: 'OWNER' },
    create: { farmId: DEMO.farmId, userId: user.id, role: 'OWNER' }
  });

  await prisma.house.upsert({
    where: { id: DEMO.houseId },
    update: {},
    create: { id: DEMO.houseId, farmId: DEMO.farmId, name: 'Poulailler 1', surfaceSqm: 50 }
  });

  await prisma.feedInventory.upsert({
    where: { id: DEMO.feedStarterId },
    update: {},
    create: {
      id: DEMO.feedStarterId,
      farmId: DEMO.farmId,
      name: 'Démarrage Goliath',
      feedType: 'STARTER',
      stockKg: 300,
      minThresholdKg: 100,
      unitCostPerKg: 0.65
    }
  });

  await prisma.feedInventory.upsert({
    where: { id: DEMO.feedGrowerId },
    update: {},
    create: {
      id: DEMO.feedGrowerId,
      farmId: DEMO.farmId,
      name: 'Croissance Goliath',
      feedType: 'GROWER',
      stockKg: 200,
      minThresholdKg: 80,
      unitCostPerKg: 0.6
    }
  });

  await prisma.batch.upsert({
    where: { id: DEMO.batchId },
    update: {},
    create: {
      id: DEMO.batchId,
      farmId: DEMO.farmId,
      houseId: DEMO.houseId,
      code: 'GOL-2026-01',
      breed: 'Goliath',
      initialCount: 500,
      currentCount: 500,
      hatchDate: daysAgo(24),
      arrivalDate: daysAgo(21),
      status: 'BROODING'
    }
  });

  await prisma.vaccinationSchedule.upsert({
    where: { id: DEMO.vaccine1Id },
    update: {},
    create: {
      id: DEMO.vaccine1Id,
      batchId: DEMO.batchId,
      diseaseName: 'Newcastle (HB1)',
      treatmentType: 'VACCINE',
      dayAge: 7,
      scheduledDate: daysAgo(14),
      status: 'ADMINISTERED',
      administeredAt: daysAgo(14),
      notes: 'Eau de boisson'
    }
  });

  await prisma.vaccinationSchedule.upsert({
    where: { id: DEMO.vaccine2Id },
    update: {},
    create: {
      id: DEMO.vaccine2Id,
      batchId: DEMO.batchId,
      diseaseName: 'Gumboro',
      treatmentType: 'VACCINE',
      dayAge: 14,
      scheduledDate: daysAgo(7),
      status: 'SCHEDULED',
      notes: 'Prévoir 2h sans eau avant administration'
    }
  });

  console.log('Seed terminé.');
  console.log(`Compte démo : ${email} / ${password}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
