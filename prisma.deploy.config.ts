import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Configuración de `pnpm db:deploy` y `db:status` (bases compartidas). Usa el usuario de
// migraciones: MIGRATE_DATABASE_URL del entorno o, en una máquina local, de .env.migrate.local.
config({ path: ".env.migrate.local", quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["MIGRATE_DATABASE_URL"],
  },
});
