const isLocalHost =
  typeof window !== 'undefined' &&
  ['localhost', '127.0.0.1'].includes(window.location.hostname);

const defaultBaseUrl = isLocalHost
  ? 'http://localhost:5000'
  : 'https://finforge-backend-dvlz.onrender.com';

const rawBaseUrl = import.meta.env.VITE_API_URL || defaultBaseUrl;
export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

const CACHE_KEYS = [
  'cached_trans',
  'cached_habits',
  'cached_goals',
  'cached_coach_chat',
  'cached_health_summary',
];

export function isTutorialCompleted(userId) {
  if (!userId || typeof window === 'undefined') return true;
  return localStorage.getItem(`finforge_tutorial_done_${userId}`) === '1';
}

export function markTutorialCompleted(userId) {
  if (typeof window === 'undefined') return;
  if (userId) {
    localStorage.setItem(`finforge_tutorial_done_${userId}`, '1');
  }
  sessionStorage.removeItem('pending_onboarding_user');
}

/**
 * Removes user auth credentials and cached user data from sessionStorage.
 */
export function clearUserSession() {
  sessionStorage.removeItem('token');
  sessionStorage.removeItem('user');
  sessionStorage.removeItem('pending_onboarding_user');
  CACHE_KEYS.forEach((key) => sessionStorage.removeItem(key));
}

/**
 * Safely reads a JSON object from sessionStorage without throwing on invalid JSON.
 */
export function readSessionJson(key, fallback = null) {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function getStoredUser() {
  return readSessionJson('user', null);
}

/**
 * Executes an authenticated JSON request against the FinForge backend.
 */
export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, tokenType = 'user' } = options;
  const tokenKey = tokenType === 'admin' ? 'adminToken' : 'token';
  const token = sessionStorage.getItem(tokenKey);

  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    if (response.status === 401 && tokenType === 'user') {
      clearUserSession();
    }
    const err = new Error(data?.message || `Request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }

  return data;
}
