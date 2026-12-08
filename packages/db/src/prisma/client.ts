import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "../generated/client"

export type { PrismaClient }

/**
 * A Prisma client over node-postgres. In the app `url` is Supabase's pooled
 * (transaction mode) URL; migrations use the direct URL through prisma.config.ts.
 */
export function createPrismaClient(url: string, options: { maxConnections?: number } = {}): PrismaClient {
  const adapter = new PrismaPg({ connectionString: url, max: options.maxConnections ?? 5 })
  return new PrismaClient({ adapter })
}
