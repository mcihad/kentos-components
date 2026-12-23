import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The showcase of @kentos/components: every component and token on one site.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5320, strictPort: true },
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      output: {
        // The bundler's own helpers in a file of their own. In the entry, ECharts would take them from there: its chunk
        // would change with every change of the site, and scripts/bundle-check.mjs could not run it by itself.
        codeSplitting: { groups: [{ name: "rolldown-runtime", test: /rolldown\/runtime/ }] },
      },
    },
  },
});
