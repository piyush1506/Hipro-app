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

function isLoopbackUrl(url) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(String(url || '').trim());
}

export function getApiBaseUrl() {
  const envUrl = normalizeOrigin(import.meta.env.VITE_API_BASE_URL);
  if (import.meta.env.DEV && (!envUrl || isLoopbackUrl(envUrl))) {
    return '';
  }
  if (envUrl) return envUrl;
  if (typeof window !== 'undefined' && !isLocalHostname()) {
    console.warn('[Hipro] VITE_API_BASE_URL is not configured. Set VITE_API_BASE_URL in Vercel Environment Variables and redeploy.');
  }
  return '';
}

export const API_BASE = getApiBaseUrl();

export function getSocketUrl() {
  return API_BASE || '';
}

export const HIPRO_WEB_API_BASE = 'https://hindustanprojects.in';

export function apiUrl(path) {
  const cleanPath = String(path || '');
  if (/^https?:\/\//i.test(cleanPath)) return cleanPath;
  const normalized = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
  return `${API_BASE}${normalized}`;
}
