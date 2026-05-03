import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const SESSION_KEY = 'voca.session';
const REFRESH_THRESHOLD_SECONDS = 60;

let pendingRefresh = null;

export async function getSession() {
  const result = await chrome.storage.local.get(SESSION_KEY);
  return result[SESSION_KEY] ?? null;
}

async function saveSession(session) {
  await chrome.storage.local.set({ [SESSION_KEY]: session });
}

export async function clearSession() {
  await chrome.storage.local.remove(SESSION_KEY);
}

export async function signIn(email, password) {
  const res = await fetch(
    `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
    {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    },
  );

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const message =
      data.error_description ||
      data.msg ||
      data.error ||
      `Sign-in failed (${res.status})`;
    throw new Error(message);
  }

  const session = normalizeSession(data);
  await saveSession(session);
  return session;
}

export async function signOut() {
  const session = await getSession();
  if (session?.access_token) {
    // Best-effort revoke. Server will clear the refresh token; we ignore errors.
    fetch(`${SUPABASE_URL}/auth/v1/logout`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${session.access_token}`,
      },
    }).catch(() => {});
  }
  await clearSession();
}

export async function getValidAccessToken() {
  const session = await getSession();
  if (!session) return null;

  const now = Math.floor(Date.now() / 1000);
  if (session.expires_at - now > REFRESH_THRESHOLD_SECONDS) {
    return session.access_token;
  }

  const refreshed = await refreshSession(session.refresh_token);
  return refreshed?.access_token ?? null;
}

async function refreshSession(refreshToken) {
  if (pendingRefresh) return pendingRefresh;

  pendingRefresh = (async () => {
    try {
      const res = await fetch(
        `${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`,
        {
          method: 'POST',
          headers: {
            apikey: SUPABASE_ANON_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ refresh_token: refreshToken }),
        },
      );

      if (!res.ok) {
        await clearSession();
        return null;
      }

      const data = await res.json();
      const session = normalizeSession(data);
      await saveSession(session);
      return session;
    } finally {
      pendingRefresh = null;
    }
  })();

  return pendingRefresh;
}

function normalizeSession(data) {
  // Supabase returns expires_at when grant_type=password, but for
  // grant_type=refresh_token some versions only return expires_in. Compute it
  // from expires_in if needed so the rest of the code can rely on expires_at.
  const expires_at =
    typeof data.expires_at === 'number'
      ? data.expires_at
      : Math.floor(Date.now() / 1000) + (data.expires_in ?? 3600);

  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at,
    user: {
      id: data.user?.id,
      email: data.user?.email,
    },
  };
}
