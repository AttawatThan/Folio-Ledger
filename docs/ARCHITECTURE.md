# Architecture

## Overview

FolioLedger tracks cashflow, holdings, and net worth in one personal ledger.

It is a static HTML/CSS/JavaScript personal finance and investment ledger. It can run from a local static server or a static host such as GitHub Pages. It uses Google Apps Script as a thin endpoint for Google Sheets.

## Runtime Model

- The browser owns the primary working state.
- New records are saved as pending drafts in `localStorage`.
- The Upload page validates pending drafts before sending them to Apps Script.
- Apps Script appends rows to Google Sheet tabs.
- Local uploaded history is a browser cache, not the source of truth for all devices.
- Dashboard reads local `pending + uploaded` only.
- Dashboard surfaces this local-cache scope explicitly. A successful `getTransactions` read stores only a last-Sheet-refresh timestamp; no-cors writes never update that timestamp or claim confirmation.

## Apps Script Interface

`apps-script/Code.gs` supports:

- `POST action=append`: append one transaction row to a known sheet
- `POST action=upsertSetting`: backup settings JSON to the `settings` sheet
- `GET action=ping`: JSONP connection validation
- `GET action=getSettings`: JSONP settings sync
- `GET action=getTransactions`: JSONP read of uploaded transaction rows

The write path uses `fetch(..., mode: "no-cors")`, so the browser cannot inspect append response bodies. This is a known MVP limitation.

The UI therefore treats upload provenance as presentation state without changing the Sheet schema: pending rows are `Local draft`, locally marked no-cors sends are `Upload requested`, and rows read through `getTransactions` are `Loaded from Sheet`.

## Security Model

This is a personal MVP, not a production multi-user app.

- The Web App URL and write token are stored in browser localStorage.
- Real write tokens must be configured only in the Apps Script editor, not committed.
- JSONP read paths are protected only by bearer token.
- Future production use should move to a backend/proxy or proper auth flow.

## Public Repo Notes

- Keep `APP_CONFIG.writeToken` empty in committed `apps-script/Code.gs`.
- Do not commit deployed endpoint URLs, tokens, `.env`, logs, or machine-local files.
- `.gitignore` excludes common local/temp files.
