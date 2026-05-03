# Voca — Chrome Extension

Adds a "Add '…' to Voca" right-click menu to Chrome. The selected word is sent
to the same Supabase backend the [Voca PWA](https://voca-app-orcin.vercel.app)
uses, so it shows up in tomorrow's daily review queue.

Personal use only — not published to the Chrome Web Store.

## Loading the extension

1. Open `chrome://extensions` in Chrome (or any Chromium browser).
2. Toggle **Developer mode** on (top right).
3. Click **Load unpacked** and choose this folder (`voca-extension/`).
4. Pin the Voca icon to the toolbar (puzzle-piece icon → pin).
5. Click the Voca icon and sign in with the same email + password you use in
   the PWA.

## Daily use

1. Highlight an English word on any webpage.
2. Right-click → **Add "word" to Voca**.
3. A Chrome notification confirms the word was added (or shows an error).
4. The word appears in your daily review queue the next time you open the PWA.

## Files

- `manifest.json` — MV3 manifest, permissions, action/popup wiring.
- `background.js` — service worker. Registers the context menu and handles
  clicks: calls the `generate-word` Edge Function, then inserts into the
  `words` table.
- `popup.html` / `popup.js` / `popup.css` — sign-in + status UI shown when you
  click the toolbar icon.
- `lib/config.js` — Supabase URL + anon key (same as the PWA).
- `lib/auth.js` — sign-in, sign-out, session storage in `chrome.storage.local`,
  automatic access-token refresh.
- `lib/api.js` — wrappers around the `generate-word` Edge Function and the
  `words` REST endpoint.
- `icons/` — 16/48/128 PNGs generated from `voca-app/public/icons/icon.svg`.

## Regenerating the icons

The icons are regenerated from the PWA's master SVG using the `sharp` package
already installed in `voca-app/`:

```bash
cd ../voca-app
node -e "
  import('sharp').then(async ({ default: sharp }) => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const src = readFileSync(resolve('public/icons/icon.svg'));
    const outDir = resolve('..', 'voca-extension', 'icons');
    for (const size of [16, 48, 128]) {
      await sharp(src).resize(size, size).png()
        .toFile(resolve(outDir, 'icon-' + size + '.png'));
    }
  });
"
```

After making any change to extension files, click the **reload** (↻) button on
the extension's card in `chrome://extensions`.

## Permissions explained

- `contextMenus` — to add the right-click menu entry.
- `storage` — to persist the Supabase session in `chrome.storage.local`.
- `notifications` — to show success / error toasts after a word is added.
- `host_permissions: https://*.supabase.co/*` — to call the Supabase auth, REST,
  and Edge Function endpoints.

No content scripts, no broad page access — the extension only reads the text
the user has selected when they invoke the context menu.
