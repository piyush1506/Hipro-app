import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const normalizeOrigin = (raw) => {
  let clean = String(raw || '').trim().replace(/^['"]|['"]$/g, '').replace(/\/+$/, '');
  if (!clean) return '';
  if (!/^https?:\/\//i.test(clean) && !clean.startsWith('/') && clean.includes('.')) {
    clean = `https://${clean}`;
  }
  return clean.replace(/\/api(\/v1)?$/i, '').replace(/\/+$/, '');
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const pickEnv = (keys) => {
    for (const key of keys) {
      const val = env[key] || process.env[key];
      if (val && String(val).trim()) return String(val).trim();
    }
    return '';
  };

  const resolvedApiBase = normalizeOrigin(
    pickEnv([
      'VITE_API_BASE_URL',
      'VITE_BACKEND_URL',
      'VITE_BACKEND_ENDPOINT',
      'VITE_API_URL',
      'VITE_API_ENDPOINT',
      'API_BASE_URL',
      'BACKEND_URL',
      'BACKEND_ENDPOINT',
      'API_ENDPOINT',
      'REACT_APP_API_URL',
      'REACT_APP_BACKEND_URL',
      'NEXT_PUBLIC_API_URL',
      'NEXT_PUBLIC_BACKEND_URL',
    ])
  );
  const resolvedSocketUrl = normalizeOrigin(pickEnv(['VITE_SOCKET_URL', 'SOCKET_URL']));
  const resolvedHiproWebUrl = normalizeOrigin(pickEnv(['VITE_HIPRO_WEB_API_URL', 'HIPRO_WEB_API_URL']));
  const proxyTarget = normalizeOrigin(pickEnv(['VITE_DEV_API_PROXY'])) || resolvedApiBase || 'http://127.0.0.1:5005';

  return {
    plugins: [react()],
    define: {
      ...(resolvedApiBase ? { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify(resolvedApiBase) } : {}),
      ...(resolvedSocketUrl ? { 'import.meta.env.VITE_SOCKET_URL': JSON.stringify(resolvedSocketUrl) } : {}),
      ...(resolvedHiproWebUrl ? { 'import.meta.env.VITE_HIPRO_WEB_API_URL': JSON.stringify(resolvedHiproWebUrl) } : {}),
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      open: false,
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          secure: false,
          configure: (proxy) => {
            proxy.on('error', (err) => {
              if (err.code === 'ECONNRESET' || err.code === 'ECONNABORTED' || err.code === 'EPIPE') return;
              console.error('[vite] api proxy error:', err.message);
            });
          }
        },
        '/socket.io': {
          target: proxyTarget,
          ws: true,
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on('error', (err) => {
              if (err.code === 'ECONNRESET' || err.code === 'ECONNABORTED' || err.code === 'EPIPE') return;
              console.error('[vite] ws proxy error:', err.message);
            });
          }
        }
      }
    }
  };
});
