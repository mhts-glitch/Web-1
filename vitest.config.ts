import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  // Component tests import .tsx files, which need the automatic JSX runtime.
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/test/setup.ts"]
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") }
  }
});