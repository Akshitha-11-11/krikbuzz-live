import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

const backendUrl =
  process.env.VITE_DEV_BACKEND_URL ??
  "http://127.0.0.1:8788";

export default defineConfig({
  root: fileURLToPath(
    new URL("./src/client/", import.meta.url)
  ),

  plugins: [
    react(),
    tailwindcss()
  ],

  resolve: {
    alias: {
      "@": fileURLToPath(
        new URL("./src/client/", import.meta.url)
      )
    }
  },

  publicDir: "public",

  build: {
    outDir: fileURLToPath(
      new URL("./dist/client/", import.meta.url)
    ),
    emptyOutDir: true,
    sourcemap: false,
    target: "es2022"
  },

  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,

    proxy: {
      "/api": {
        target: backendUrl,
        changeOrigin: true
      },

      "/ws": {
        target: backendUrl.replace(/^http/, "ws"),
        ws: true,
        changeOrigin: true
      }
    }
  }
});
