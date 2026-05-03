import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { getValidAccessToken, getSession } from './auth.js';

export class AuthRequiredError extends Error {
  constructor() {
    super('Please sign in to Voca first.');
    this.name = 'AuthRequiredError';
  }
}

export class DuplicateWordError extends Error {
  constructor(english) {
    super(`"${english}" is already in your list.`);
    this.name = 'DuplicateWordError';
  }
}

async function authHeaders() {
  const accessToken = await getValidAccessToken();
  if (!accessToken) throw new AuthRequiredError();
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  };
}

export async function generateWord(english) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/generate-word`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ english }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `generate-word failed (${res.status})`);
  }
  return data;
}

export async function saveWord({ english, meanings, examples }) {
  const session = await getSession();
  if (!session?.user?.id) throw new AuthRequiredError();

  const res = await fetch(`${SUPABASE_URL}/rest/v1/words`, {
    method: 'POST',
    headers: {
      ...(await authHeaders()),
      Prefer: 'return=representation',
    },
    body: JSON.stringify({
      user_id: session.user.id,
      english: english.trim().toLowerCase(),
      meanings,
      examples,
      status: 'learning',
      stage: 0,
      correct_streak: 0,
      next_review_at: new Date().toISOString(),
    }),
  });

  if (res.status === 409) {
    throw new DuplicateWordError(english);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (data.code === '23505') throw new DuplicateWordError(english);
    throw new Error(data.message || `Save failed (${res.status})`);
  }
  return Array.isArray(data) ? data[0] : data;
}
