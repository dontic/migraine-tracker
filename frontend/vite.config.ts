import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import svgr from "vite-plugin-svgr";

// https://vite.dev/config/
export default defineConfig({
  plugins: [svgr(), tailwindcss(), react()],
  server: {
    host: true, // Listen on all interfaces so the published container port works
    port: 5173,
    strictPort: true, // Only 5173 is published and trusted by the backend's CSRF check
    // Same origin as in production, where Django serves both the app and /api
    proxy: { "/api": "http://django:8000" }
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src")
    }
  }
});
