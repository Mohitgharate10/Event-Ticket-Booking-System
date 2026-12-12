import { afterAll, beforeEach } from 'vitest';

// Configure test environment before PrismaClient is instantiated
process.env.DATABASE_URL = 'file:./test.db';
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.JWT_EXPIRES_IN = '1d';
process.env.ADMIN_INVITE_CODE = 'TEST_ADMIN_CODE';

import { prisma } from '../src/config/prisma';

beforeEach(async () => {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});
