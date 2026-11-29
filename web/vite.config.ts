import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const envDir = path.resolve(__dirname, '..');
  const env = loadEnv(mode, envDir, '');

  return {
    envDir,
    define: {
      'import.meta.env.VITE_NEON_AUTH_URL': JSON.stringify(
        env.VITE_NEON_AUTH_URL || env.NEON_AUTH_BASE_URL || '',
      ),
      'import.meta.env.VITE_NEON_REALTIME_URL': JSON.stringify(
        env.VITE_NEON_REALTIME_URL || env.NEON_REALTIME_URL || '',
      ),
      'import.meta.env.VITE_REALTIME_API_URL': JSON.stringify(
        env.VITE_REALTIME_API_URL || 'http://127.0.0.1:8001',
      ),
    },
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 3000,
      host: true,
    },
  };
});
