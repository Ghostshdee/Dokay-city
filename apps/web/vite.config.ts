import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const headers = {
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
};

export default defineConfig({
  plugins: [react()],
  preview: { headers },
  server: {
    headers,
    port: Number(process.env.DOKAY_WEB_PORT ?? 3000),
    host: '127.0.0.1',
    strictPort: true,
    cors: false,
    fs: {
      strict: true,
      allow: ['./','../../node_modules'].map(dir => fileURLToPath(new URL(dir,import.meta.url))),
    },
    proxy: { '/api': { target: 'http://127.0.0.1:' + (process.env.DOKAY_PORT ?? 4319), changeOrigin: false } },
  },
});
