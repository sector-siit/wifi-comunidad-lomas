import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(
        new URL("./tests/stubs/server-only.ts", import.meta.url)
      ),
    },
  },
  test: {
    environment: "node",
    // Aunque el entorno traiga NODE_ENV=production (CI, imagen de build): con el React
    // de producción no existe act() y fallan las pruebas de componentes.
    env: { NODE_ENV: "test" },
    include: ["tests/**/*.test.{ts,tsx}"],
  },
});
