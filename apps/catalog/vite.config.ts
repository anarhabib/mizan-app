import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

// Two builds: the client assets (CSS, fonts and a small enhancement script)
// and the server renderer as a single Cloudflare Pages `_worker.js`.
export default defineConfig(({ isSsrBuild }) =>
  isSsrBuild
    ? {
        build: {
          ssr: true,
          outDir: "dist",
          emptyOutDir: false,
          copyPublicDir: false,
          rollupOptions: {
            input: "src/worker.tsx",
            output: { entryFileNames: "_worker.js", format: "es" },
          },
        },
        ssr: { noExternal: true, target: "webworker" },
      }
    : {
        plugins: [tailwindcss()],
        build: {
          outDir: "dist",
          manifest: true,
          rollupOptions: { input: "src/client.ts" },
        },
      },
);
