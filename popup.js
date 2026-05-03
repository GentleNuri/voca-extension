import { getSession, signIn, signOut } from './lib/auth.js';
import {
  generateWord,
  saveWord,
  AuthRequiredError,
  DuplicateWordError,
} from './lib/api.js';

const views = {
  loading: document.getElementById('loading'),
  signedOut: document.getElementById('signed-out'),
  signedIn: document.getElementById('signed-in'),
};

const form = document.getElementById('signin-form');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const signinButton = document.getElementById('signin-button');
const signinError = document.getElementById('signin-error');
const signoutButton = document.getElementById('signout-button');
const userEmail = document.getElementById('user-email');
const addForm = document.getElementById('add-form');
const addInput = document.getElementById('add-input');
const addButton = document.getElementById('add-button');
const addStatus = document.getElementById('add-status');

function show(view) {
  for (const key of Object.keys(views)) {
    views[key].hidden = key !== view;
  }
}

async function refresh() {
  show('loading');
  hideAddStatus();
  const session = await getSession();
  if (session?.user?.email) {
    userEmail.textContent = session.user.email;
    show('signedIn');
    addInput.focus();
  } else {
    show('signedOut');
  }
}

function showAddStatus(text, kind) {
  addStatus.textContent = text;
  addStatus.className = `status ${kind}`;
  addStatus.hidden = false;
}

function hideAddStatus() {
  addStatus.hidden = true;
  addStatus.textContent = '';
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  signinError.hidden = true;
  signinButton.disabled = true;
  signinButton.textContent = 'Signing in…';
  try {
    await signIn(emailInput.value.trim(), passwordInput.value);
    await refresh();
  } catch (err) {
    signinError.textContent = err.message ?? 'Sign-in failed.';
    signinError.hidden = false;
  } finally {
    signinButton.disabled = false;
    signinButton.textContent = 'Sign in';
  }
});

addForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const raw = addInput.value.trim().replace(/\s+/g, ' ');
  if (!raw) return;

  hideAddStatus();
  addButton.disabled = true;
  addButton.textContent = 'Adding…';
  try {
    const generated = await generateWord(raw);
    await saveWord({
      english: raw,
      meanings: generated.meanings,
      examples: generated.examples,
    });
    addInput.value = '';
    addInput.focus();
    showAddStatus(`Added "${raw}" to your list.`, 'success');
  } catch (err) {
    if (err instanceof AuthRequiredError) {
      // Refresh-token failed mid-popup; the session has been cleared. Flip back
      // to the sign-in view so the user can re-authenticate.
      await refresh();
      return;
    }
    if (err instanceof DuplicateWordError) {
      showAddStatus(err.message, 'error');
      return;
    }
    showAddStatus(err.message ?? 'Something went wrong.', 'error');
  } finally {
    addButton.disabled = false;
    addButton.textContent = 'Add to Voca';
  }
});

signoutButton.addEventListener('click', async () => {
  signoutButton.disabled = true;
  try {
    await signOut();
    await refresh();
  } finally {
    signoutButton.disabled = false;
  }
});

refresh();
