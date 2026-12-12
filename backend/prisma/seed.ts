import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function futureDate(daysFromNow: number, hour = 19): Date {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(hour, 0, 0, 0);
  return date;
}

async function main() {
  const adminPasswordHash = await bcrypt.hash('admin123', 10);
  const userPasswordHash = await bcrypt.hash('user123', 10);

  await prisma.user.upsert({
    where: { email: 'admin@eventpass.dev' },
    update: {},
    create: {
      name: 'EventPass Admin',
      email: 'admin@eventpass.dev',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
  });

  await prisma.user.upsert({
    where: { email: 'user@eventpass.dev' },
    update: {},
    create: {
      name: 'Demo Customer',
      email: 'user@eventpass.dev',
      passwordHash: userPasswordHash,
      role: 'USER',
    },
  });

  const sampleEvents = [
    {
      eventCode: 'CON-2026-01',
      name: 'Midnight Indie & Rock Live',
      venue: 'NSCI Dome, Mumbai',
      category: 'concert',
      dateTime: futureDate(5, 20),
      ticketPrice: 1499,
      seatsAvailable: 120,
    },
    {
      eventCode: 'CONF-2026-02',
      name: 'Full-Stack Craftsmanship Summit',
      venue: 'BIEC Convention Center, Bengaluru',
      category: 'conference',
      dateTime: futureDate(10, 10),
      ticketPrice: 2499,
      seatsAvailable: 85,
    },
    {
      eventCode: 'SPT-2026-03',
      name: 'Premier T20 Night Clash',
      venue: 'Narendra Modi Stadium, Ahmedabad',
      category: 'sports',
      dateTime: futureDate(14, 19),
      ticketPrice: 999,
      seatsAvailable: 250,
    },
    {
      eventCode: 'THT-2026-04',
      name: 'The Glass Stage — Classic Drama',
      venue: 'Prithvi Theatre, Mumbai',
      category: 'theatre',
      dateTime: futureDate(7, 18),
      ticketPrice: 650,
      seatsAvailable: 40,
    },
    {
      eventCode: 'CON-2026-05',
      name: 'Acoustic Unplugged Sessions',
      venue: 'Siri Fort Auditorium, New Delhi',
      category: 'concert',
      dateTime: futureDate(20, 19),
      ticketPrice: 1200,
      seatsAvailable: 0,
    },
  ];

  for (const evt of sampleEvents) {
    await prisma.event.upsert({
      where: { eventCode: evt.eventCode },
      update: {},
      create: evt,
    });
  }

  console.log('Seeded demo admin, user, and sample events.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
