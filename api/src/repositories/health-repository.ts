import { prisma } from './prisma'

/** Falha se o banco não responder. */
export async function pingDatabase() {
  await prisma.$queryRaw`SELECT 1`
}
