import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiProxyTarget = env.VITE_API_PROXY_TARGET || `http://localhost:${env.PORT || 4000}`;

  return {
    plugins: [react(), tailwindcss()],
    server: {
      // Semua request /api dari browser diteruskan ke server Express agar cookie
      // HttpOnly tetap same-origin (tidak perlu CORS di lingkungan development).
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: false,
        },
      },
    },
  };
});
