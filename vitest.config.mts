import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      // « server-only » refuse d'être importé hors de Next : neutralisé pour les tests.
      { find: /^server-only$/, replacement: path.resolve(import.meta.dirname, "tests/vide.ts") },
      { find: /^@\//, replacement: path.resolve(import.meta.dirname) + "/" },
    ],
  },
  test: { environment: "node", include: ["tests/**/*.test.ts"], testTimeout: 30_000 },
});
