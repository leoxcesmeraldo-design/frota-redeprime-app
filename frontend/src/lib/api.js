import { enqueue, replayQueue } from './offlineQueue';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const TOKEN_KEY = 'frota_token';
const CACHE_PREFIX = 'frota_cache_';

function getToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; }
}
function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch (e) { /* ignore */ }
}

function cacheKey(path) { return CACHE_PREFIX + path; }
function readCache(path) {
  try {
    const raw = localStorage.getItem(cacheKey(path));
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}
function writeCache(path, data) {
  try { localStorage.setItem(cacheKey(path), JSON.stringify(data)); } catch (e) { /* ignore */ }
}

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// The single fetch call every other function goes through. Not offline-aware by itself —
// callers decide whether a failure should be queued (see request() below).
async function rawRequest(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) return null;
  let data = null;
  try { data = await res.json(); } catch (e) { /* empty body */ }

  if (!res.ok) {
    throw new ApiError((data && data.error) || `Erro ${res.status}`, res.status);
  }
  return data;
}

function isNetworkError(e) {
  // A fetch() that never reached the server (offline, DNS failure, CORS-blocked-by-being-
  // offline) throws a TypeError, distinct from an ApiError the server itself returned.
  return e instanceof TypeError || e.message === 'Failed to fetch' || e.message === 'Network request failed';
}

// GET: serve from cache immediately if we're already known to be offline, otherwise try
// the network and fall back to cache on failure. Every successful GET refreshes the cache.
async function get(path) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const cached = readCache(path);
    if (cached) return cached;
  }
  try {
    const data = await rawRequest('GET', path);
    writeCache(path, data);
    return data;
  } catch (e) {
    if (isNetworkError(e)) {
      const cached = readCache(path);
      if (cached) return cached;
    }
    throw e;
  }
}

// Mutations: try the network; if it's a genuine connectivity failure (not a validation/
// conflict error from the server), queue it for replay and let the caller apply an
// optimistic UI update instead of losing the change.
async function mutate(method, path, body) {
  try {
    return await rawRequest(method, path, body);
  } catch (e) {
    if (isNetworkError(e)) {
      enqueue({ method, path, body });
      const err = new Error('offline-queued');
      err.offlineQueued = true;
      throw err;
    }
    throw e;
  }
}

async function login(userId, pin) {
  const data = await rawRequest('POST', '/auth/login', { userId, pin });
  setToken(data.token);
  return data.user;
}

function logout() {
  setToken(null);
}

async function syncOfflineQueue() {
  return replayQueue(rawRequest);
}

const api = {
  get,
  post: (path, body) => mutate('POST', path, body),
  put: (path, body) => mutate('PUT', path, body),
  del: (path) => mutate('DELETE', path),
  login,
  logout,
  getToken,
  syncOfflineQueue,
};

export default api;
export { ApiError };
