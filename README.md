# authfree

An open-source desktop TOTP authenticator — copy your MFA code straight to the clipboard.

authfree is a spiritual replacement for the retired **Authy Desktop** app. It stores your
time-based one-time password (TOTP) accounts locally, shows live codes, and lets you copy the
current code to your clipboard with one click (with an automatic clipboard clear for safety).

## Features

- **One-click copy to clipboard** with configurable auto-clear.
- **Local encrypted vault** — secrets never leave your machine and are never exposed to the UI layer.
- **OS keychain protection** (macOS Keychain / Windows DPAPI / Linux libsecret) via Electron
  `safeStorage`, with an **optional master passphrase** as a second factor.
- **Add accounts** by pasting an `otpauth://` URI or entering the secret manually.
- **Portable encrypted backup** (`.authfree` file) for manual multi-device sync via
  Dropbox / iCloud / Git.
- Light / dark / system themes.

> **Note on migrating from Authy:** Authy does not let you export your seeds, so existing Authy
> accounts must be re-enrolled from each website's security settings.

## Security model

- TOTP secrets live **only in the main process**; the renderer receives generated codes and
  account metadata (issuer/label) — never the seed.
- The vault (`vault.enc`) is encrypted with AES-256-GCM under a random master key. That master key
  is wrapped by the OS keychain by default, or by a scrypt-derived key when a passphrase is set.
- Backup files are always passphrase-encrypted (scrypt + AES-256-GCM) so they are portable across
  machines.
- Electron is hardened: `contextIsolation`, `sandbox`, no `nodeIntegration`, a minimal preload API,
  a strict Content-Security-Policy, and blocked navigation/window-open.

> On Linux without an active keyring, `safeStorage` degrades to weak storage — set a master
> passphrase in that case.

## Development

Requires Node 20+ (developed on Node 24).

```bash
npm install       # install dependencies
npm run dev       # launch the app with hot reload
npm test          # run unit tests (RFC 6238 vectors, crypto/backup/vault round-trips)
npm run typecheck # type-check main + renderer
npm run package   # build distributables via electron-builder
```

## Project layout

```
src/main/       Electron main process: vault, crypto, TOTP, IPC, clipboard, ticker
src/preload/    contextBridge API exposed to the renderer (window.authfree)
src/renderer/   React UI
src/shared/     Types and IPC channel names shared across processes
test/           Vitest unit tests
```

## License

[Apache License 2.0](./LICENSE)
