import { Prisma, PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
  prismaProfileFields?: string
}

// Hot reload can retain a client created before the Profile schema changed.
const profileFields = Object.keys(Prisma.ProfileScalarFieldEnum).sort().join(',')
export const db =
  (globalForPrisma.prismaProfileFields === profileFields ? globalForPrisma.prisma : undefined) ??
  new PrismaClient({
    log: ['query'],
  })

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = db
  globalForPrisma.prismaProfileFields = profileFields
}
