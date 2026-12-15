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
  const pickEnvWithKey = (keys) => {
    for (const key of keys) {
      const val = env[key] || process.env[key];
      if (val && String(val).trim()) return { key, value: String(val).trim() };
    }
    return { key: '', value: '' };
  };

  const apiPick = pickEnvWithKey([
    'VITE_API_BASE_URL',
    'VITE_BACKEND_URL',
    'VITE_BACKEND_ENDPOINT',
    'VITE_API_URL',
    'VITE_API_ENDPOINT',
    'VITE_SERVER_URL',
    'VITE_BASE_URL',
    'VITE_APP_API_URL',
    'VITE_BACKEND',
    'VITE_API',
    'API_BASE_URL',
    'BACKEND_URL',
    'BACKEND_ENDPOINT',
    'BACKEND_API_URL',
    'API_ENDPOINT',
    'API_URL',
    'SERVER_URL',
    'BASE_URL',
    'RENDER_BACKEND_URL',
    'REACT_APP_API_URL',
    'REACT_APP_BACKEND_URL',
    'NEXT_PUBLIC_API_URL',
    'NEXT_PUBLIC_BACKEND_URL',
    'NEXT_PUBLIC_API_BASE_URL',
  ]);
  const resolvedApiBase = normalizeOrigin(apiPick.value);
  const resolvedSocketUrl = normalizeOrigin(pickEnvWithKey(['VITE_SOCKET_URL', 'SOCKET_URL']).value);
  const resolvedHiproWebUrl = normalizeOrigin(pickEnvWithKey(['VITE_HIPRO_WEB_API_URL', 'HIPRO_WEB_API_URL']).value);
  const proxyTarget = normalizeOrigin(pickEnvWithKey(['VITE_DEV_API_PROXY']).value) || resolvedApiBase || 'http://127.0.0.1:5005';

  if (mode === 'production') {
    console.log(
      resolvedApiBase
        ? `[vite] Using backend API from ${apiPick.key}: ${resolvedApiBase}`
        : '[vite] No backend API env var found at build time (set VITE_API_BASE_URL in Vercel Environment Variables)'
    );
  }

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
