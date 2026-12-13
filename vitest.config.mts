import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests live next to the code they test (*.test.ts / *.test.tsx).
// They run in Node by default; a file that needs a browser DOM starts with
// `// @vitest-environment jsdom`.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      // Next resolves "server-only" itself; in tests a server-only module imports fine,
      // as it would in a server component.
      "server-only": fileURLToPath(new URL("./node_modules/next/dist/compiled/server-only/empty.js", import.meta.url)),
    },
  },
  test: {
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**"],
    environment: "node",
    restoreMocks: true,
    // A placeholder Supabase project. lib/photos/storageUrls.ts reads it to decide which
    // photo URLs go through the image optimiser, so test photos use this host.
    // NEXT_PUBLIC_API_BASE_URL is pinned empty so tests see relative API paths whatever
    // the shell or CI sets (CI sets it to http://localhost:4000 for the build).
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_API_BASE_URL: "",
    },
  },
});
