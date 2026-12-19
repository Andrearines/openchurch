import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { openchurchPrisma?: PrismaClient };

export const prisma = globalForPrisma.openchurchPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.openchurchPrisma = prisma;
}
