import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  // Relative asset paths, so the build works under any host or sub-folder.
  base: "./",
  plugins: [react(), tailwindcss()],
  server: { host: "127.0.0.1", port: 3005 },
});
