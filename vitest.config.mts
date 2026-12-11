import { configDefaults, defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    exclude: [...configDefaults.exclude, ".claude/**"],
    alias: {
      "@": path.resolve(import.meta.dirname, "./"),
    },
  },
});
