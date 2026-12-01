import bcrypt from 'bcryptjs';
import { prisma } from './db.js';

async function main() {
  console.log('Seeding users and default settings (no fake accounts)...');

  await prisma.settings.upsert({
    where: { id: 'global' },
    update: {},
    create: {
      id: 'global',
      dailyTarget: 5,
      timezone: 'Asia/Kolkata',
      notifyCompletedManagers: true,
      superAdminNotifyMode: 'SEPARATE',
    },
  });

  const adminHash = await bcrypt.hash('admin123', 10);
  await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      name: 'Super Admin',
      passwordHash: adminHash,
      role: 'SUPER_ADMIN',
      mustChangePassword: true,
    },
  });

  const managerHash = await bcrypt.hash('pass123', 10);
  const managerDefs = [
    { username: 'giri', name: 'Giri' },
    { username: 'akash', name: 'Akash' },
    { username: 'sadhana', name: 'Sadhana' },
  ];

  for (const m of managerDefs) {
    await prisma.user.upsert({
      where: { username: m.username },
      update: {},
      create: {
        username: m.username,
        name: m.name,
        passwordHash: managerHash,
        role: 'MANAGER',
      },
    });
  }

  console.log('Seed completed. Connect live YouTube/Instagram accounts in Settings.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
