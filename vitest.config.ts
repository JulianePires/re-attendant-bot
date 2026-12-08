import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { resolve } from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    // Com um worker por núcleo, os ambientes jsdom disputam CPU e testes de UI
    // passavam do timeout de 5 s de forma intermitente na máquina local.
    maxWorkers: "50%",
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.d.ts",
        "src/app/**", // Exclui rotas e layouts do Next.js
        "src/types/**",
        "src/lib/prisma.ts", // Singleton com efeitos colaterais
      ],
    },
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
});
