import {
  generateWord,
  saveWord,
  AuthRequiredError,
  DuplicateWordError,
} from './lib/api.js';

const MENU_ID = 'voca-add-selection';
const MAX_LENGTH = 64;

function ensureMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: 'Add "%s" to Voca',
      contexts: ['selection'],
    });
  });
}

chrome.runtime.onInstalled.addListener(ensureMenu);
chrome.runtime.onStartup.addListener(ensureMenu);

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== MENU_ID) return;

  const raw = (info.selectionText ?? '').trim().replace(/\s+/g, ' ');
  if (!raw) {
    notify('Voca', 'No text selected.');
    return;
  }
  if (raw.length > MAX_LENGTH) {
    notify('Voca', `Selection too long (max ${MAX_LENGTH} characters).`);
    return;
  }

  notify('Voca', `Adding "${raw}"…`);

  try {
    const generated = await generateWord(raw);
    await saveWord({
      english: raw,
      meanings: generated.meanings,
      examples: generated.examples,
    });
    notify('Voca', `Added "${raw}" to your list.`);
  } catch (err) {
    if (err instanceof AuthRequiredError) {
      notify(
        'Voca — sign in needed',
        'Click the Voca icon in the toolbar to sign in, then try again.',
      );
      return;
    }
    if (err instanceof DuplicateWordError) {
      notify('Voca', err.message);
      return;
    }
    console.error('Voca add failed', err);
    notify('Voca — failed', err.message ?? 'Something went wrong.');
  }
});

function notify(title, message) {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon-128.png',
    title,
    message,
  });
}
