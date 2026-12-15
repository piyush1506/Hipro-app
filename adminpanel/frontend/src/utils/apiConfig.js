const normalizeOrigin = (url) => {
  let clean = String(url || '').trim().replace(/^['"]|['"]$/g, '').replace(/\/+$/, '');
  if (!clean) return '';
  if (!/^https?:\/\//i.test(clean) && !clean.startsWith('/') && clean.includes('.')) {
    clean = `https://${clean}`;
  }
  return clean.replace(/\/api(\/v1)?$/i, '').replace(/\/+$/, '');
};

function isLocalHostname() {
  if (typeof window === 'undefined') return false;
  const h = window.location.hostname;
  return (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h.startsWith('192.168.') ||
    h.startsWith('10.') ||
    h.startsWith('172.') ||
    h.endsWith('.local')
  );
}

export function getApiBaseUrl() {
  const envUrl = normalizeOrigin(import.meta.env.VITE_API_BASE_URL);
  if (envUrl) return envUrl;
  const fallbackUrl = normalizeOrigin(import.meta.env.VITE_FALLBACK_API_BASE_URL);
  if (fallbackUrl) return fallbackUrl;
  if (typeof window !== 'undefined' && !isLocalHostname()) {
    console.warn('[Hipro] VITE_API_BASE_URL is not configured. Set VITE_API_BASE_URL in Vercel Environment Variables and redeploy.');
  }
  return '';
}

export const API_BASE = getApiBaseUrl();

export function getSocketUrl() {
  const socketEnv = normalizeOrigin(import.meta.env.VITE_SOCKET_URL);
  if (socketEnv) return socketEnv;
  return API_BASE || '';
}

export const HIPRO_WEB_API_BASE = normalizeOrigin(
  import.meta.env.VITE_HIPRO_WEB_API_URL || 'https://hindustanprojects.in'
);

export function apiUrl(path) {
  const cleanPath = String(path || '');
  if (/^https?:\/\//i.test(cleanPath)) return cleanPath;
  const normalized = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
  return `${API_BASE}${normalized}`;
}
