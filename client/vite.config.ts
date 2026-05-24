import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Proxy /api -> Express server so the React app can call relative URLs.
    proxy: {
      "/api": "http://127.0.0.1:5174",
    },
  },
});
