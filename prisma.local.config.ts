import { defineConfig } from "prisma/config";

// Configuración de `pnpm db:migrate`, `db:push` y `db:studio`. La URL es fija a propósito:
// estos comandos pueden borrar datos y nunca deben apuntar a una base compartida.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: "mysql://root:local-only@127.0.0.1:33306/wifi_comunidad_local",
  },
});
