// Shared auth header helper + lightweight GET in-flight deduplication & TTL cache.

const _inflight = new Map();
const _cache = new Map();
const DEFAULT_TTL_MS = 12000;

export function getStoredToken() {
  if (typeof window === 'undefined') return '';
  return (
    localStorage.getItem('hipro_auth_token') ||
    localStorage.getItem('hipro_vendor_token') ||
    localStorage.getItem('hipro_admin_token') ||
    localStorage.getItem('vendor_token') ||
    localStorage.getItem('token') ||
    ''
  );
}

export function getStoredAuthHeaders(extra = {}) {
  const token = getStoredToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

export function clearFetchCache(matchPrefix) {
  if (!matchPrefix) {
    _cache.clear();
    return;
  }
  for (const key of _cache.keys()) {
    if (key.includes(matchPrefix)) _cache.delete(key);
  }
}

/**
 * Deduplicates simultaneous identical GET requests and caches JSON responses briefly.
 * Automatically bypassed for non-GET calls or cache: 'no-store'.
 */
export async function fastJsonFetch(url, options = {}, ttlMs = DEFAULT_TTL_MS) {
  const method = String(options.method || 'GET').toUpperCase();
  const skipCache = method !== 'GET' || options.cache === 'no-store' || options.forceRefresh;

  if (method !== 'GET') {
    const res = await fetch(url, options);
    clearFetchCache();
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }

  const cacheKey = `${url}::${getStoredToken().slice(-12)}`;
  if (!skipCache) {
    const hit = _cache.get(cacheKey);
    if (hit && Date.now() - hit.at < ttlMs) {
      return hit.value;
    }
    const pending = _inflight.get(cacheKey);
    if (pending) return pending;
  }

  const promise = (async () => {
    try {
      const res = await fetch(url, options);
      const data = await res.json().catch(() => ({}));
      const value = { ok: res.ok, status: res.status, data };
      if (res.ok && ttlMs > 0 && options.cache !== 'no-store') {
        _cache.set(cacheKey, { at: Date.now(), value });
      }
      return value;
    } finally {
      _inflight.delete(cacheKey);
    }
  })();

  if (!skipCache) _inflight.set(cacheKey, promise);
  return promise;
}
