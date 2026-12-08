# @easyq/db

Data access for easyQ. Services in `@easyq/core` depend only on the repository
interfaces in `packages/core/src/ports.ts`; this package provides the implementations.

- **Now (session 1):** re-exports the in-memory repositories and seeds the demo queues.
- **Session 5:** Prisma schema, migrations and Prisma repositories against Supabase
  Postgres, switched in with one line in `apps/web/lib/server/services.ts`.
- **Session 8:** `pnpm db:seed:demo`, the two-month demo history.
