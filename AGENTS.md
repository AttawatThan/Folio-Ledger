# Agent Guide

Start here before editing this project. The goal is to avoid rereading the whole codebase for every small change.

## Project Summary

FolioLedger tracks cashflow, holdings, and net worth in one personal ledger.

It is a static personal finance and investment ledger:

- Frontend: plain `index.html`, `styles.css`, `app.js`
- Backend/storage: Google Apps Script in `apps-script/Code.gs`
- Database: Google Sheets tabs created by Apps Script
- Runtime model: local-first drafts in browser `localStorage`, then append-only upload to Google Sheet

## Main Files

- `index.html`: navigation, forms, dashboard markup, settings page
- `app.js`: state, validation, draft flow, dashboard calculations, upload/read paths
- `styles.css`: layout and responsive UI styling
- `apps-script/Code.gs`: Apps Script endpoint, Sheet schema, append/read/settings actions
- `README.md`: human-facing overview, setup, formulas, public GitHub notes
- `docs/`: agent-facing architecture, data model, flows, tests, roadmap

## Core Rules

- Transactions are saved as local pending drafts first.
- Upload appends valid pending transactions to Google Sheet.
- Uploaded history delete is local-only in this MVP.
- Dashboard reads local `pending + uploaded`, not Google Sheet directly.
- Transfer is an internal cash movement, not income or expense.
- Investment buy converts cash/platform cash into investment holdings at cost.
- Investment holdings use cost basis, not market value.
- Credit card expenses increase expense and card debt without reducing cash.
- No-interest installment purchases recognize the full principal as expense and card debt immediately.
- Flat-interest installment purchases recognize the full total repayable (principal plus all interest) as expense and card debt immediately; months and estimated monthly amount are schedule metadata only.
- Credit card payments reduce cash and card debt without creating expense again.
- Net Asset Estimate subtracts credit card outstanding.
- `no-cors` upload can produce false-positive local upload success; this is documented as a known limitation.
- Real Apps Script write tokens must never be committed.

## Read This Before Editing

- Dashboard logic: read `docs/DATA_MODEL.md`, then inspect `renderDashboard`, `accountBalances`, `creditCardBalances`, `groupInvestments`, and `renderHoldingsList` in `app.js`.
- Sheet/schema changes: read `docs/DATA_MODEL.md`, then inspect `SHEET_HEADERS` in `apps-script/Code.gs`, plus `dataForGoogleSheet`, `transactionFromSheetRow`, and `normalizeSheetData` in `app.js`.
- UI form changes: read `docs/APP_FLOWS.md`, then inspect the relevant form in `index.html` and the matching `build*Payload`, `fill*Form`, `render*Dropdowns`, and `validateTransaction` branches in `app.js`.
- Settings changes: inspect `saveSettings`, `normalizeCashSettings`, `normalizeCreditCardSettings`, `normalizeInvestmentSettings`, `renderSettingsInputs`, and `syncSettingsFromSheet` in `app.js`.
- Upload/history changes: inspect `uploadValidPendingTransactions`, `sendToGoogleSheet`, `loadUploadedTransactionsFromSheet`, `renderUploadList`, and `renderHistory` in `app.js`.
- Apps Script/security/deploy changes: read `docs/ARCHITECTURE.md` and README public safety notes, then inspect `doGet`, `doPost`, `jsonOrJsonpResponse`, and token checks in `apps-script/Code.gs`.

## Example User Prompts

Use these prompt shapes when asking an agent to work on this repo:

Plan first, do not edit yet:

```text
Read AGENTS.md first and only inspect relevant docs/code.

I want to add Transfer support for FX/cross-currency transfers, for example:
Dime THB 3500 THB -> Dime USD 100 USD.

Discuss/plan first. Please consider data model, Dashboard formulas, Google Sheet schema,
validation, and tests.
```

Implement an approved plan:

```text
Read AGENTS.md first and only inspect relevant docs/code.

PLEASE IMPLEMENT THIS PLAN:
<paste the approved plan here>

Please also update documentation as part of the implementation when relevant:
- README.md for user-facing behavior, setup, formulas, testing/QA, or known limitations
- docs/* for architecture, data model, app flows, test scenarios, or roadmap
- AGENTS.md only if future agents need new routing instructions, prompt recipes, core rules, or warnings

In your final response, list the docs you updated, or say why no doc update was needed.
```

Add local-only E2E tests:

```text
Read AGENTS.md first and only inspect relevant docs/code.

ช่วยเพิ่ม Playwright E2E test สำหรับ FolioLedger โดยเริ่มจาก local-only flow:
1. ตั้งค่า cash/investment settings
2. เพิ่ม opening cash
3. ทำ transfer
4. เช็ก dashboard net asset
```

Prompt control keywords:

- `Discuss/plan first`: plan before editing.
- `ยังไม่ต้อง implement` or `ยังไม่ต้องแก้ code`: do not modify files.
- `PLEASE IMPLEMENT THIS PLAN:`: the plan is approved; implement it.
- `Read AGENTS.md first and only inspect relevant docs/code`: start from this guide and open only task-relevant docs/code.

For ordinary feature ideas, start with `Discuss/plan first` when the change affects money movement, formulas, schema, upload, or settings sync.

## Documentation Updates

When implementing a feature, check whether the change affects user-facing behavior,
setup, data model, dashboard formulas, Google Sheet schema, validation, tests,
roadmap, or known limitations.

Update documentation in the same change when relevant:

- `README.md`: user-facing behavior, setup, usage, formulas, testing/QA, public GitHub notes, known limitations
- `docs/`: architecture, data model, app flows, test scenarios, or roadmap details for future agent work
- `AGENTS.md`: only when future agents need new routing instructions, prompt recipes, core rules, or important warnings

In the final response, mention which docs were updated. If no docs were changed,
briefly say why no documentation update was needed.

## Verification

Run focused checks for the touched area:

- JavaScript syntax: `node --check app.js`
- Apps Script syntax approximation: copy `apps-script/Code.gs` to a temp `.js` file, then run `node --check` on that copy.
- UI changes: run a local static server and smoke test desktop/mobile for console errors and horizontal overflow.
- Dashboard changes: test at least one scenario from `docs/TEST_SCENARIOS.md`.
- Public GitHub readiness: search for real endpoint URLs, real tokens, private keys, `.DS_Store`, `.env`, and logs.

If `node` is not available on PATH in Codex desktop, call `load_workspace_dependencies` to find the bundled Node.js runtime.
