# App Flows

## Cash

1. User fills Cash form.
2. `buildCashPayload` creates a pending `cash_transactions` record.
3. Upload validates required fields and `amount > 0`.
4. Dashboard counts income/expense in cash flow and account balances.

## Investment Buy

1. User selects Asset Code from Investment Assets Catalog.
2. Asset name/type are filled from settings.
3. User selects Source Type: `Cash` or `Investment Cash`.
4. Source account dropdown follows Source Type.
5. Asset Holding Account identifies where the asset is held.
6. Amount / Cost is user-entered and stored in `total_amount`.
7. Calculated Amount is reference-only.
8. Dashboard deducts source cash and increases holdings at cost.

## Transfer

1. User opens Transfer tab.
2. User selects From Type/Account and To Type/Account.
3. Save creates a pending `account_movements` record with `movement_type = transfer`.
4. Validation blocks same type + same account transfers.
5. Dashboard deducts source account and adds destination account.
6. Transfer does not affect income, expense, or investment cost basis.

## Initial Data

Opening Balance:

- Stored in `account_movements` with `movement_type = opening_balance`
- Represents starting cash or platform cash

Opening Investment Holding:

- Stored in `investment_opening_holdings`
- Represents assets already owned before tracking began
- Adds units and cost basis without deducting cash

## Upload

1. Upload page renders local pending transactions.
2. `validateTransaction` runs per row.
3. `Confirm & Upload to Google Sheet` sends valid rows only.
4. Successful local send moves rows from pending to uploaded local history.

Known limitation: upload uses `no-cors`, so response body cannot confirm Apps Script success.

## History

- Shows local uploaded history.
- `Load Uploaded From Google Sheet` pulls rows through JSONP and merges by remote ID.
- Delete in History removes only local history, not Google Sheet rows.

## Settings Sync

- Settings are saved to localStorage first.
- If endpoint exists, settings are backed up to Google Sheet.
- On app startup, remote settings are pulled by JSONP if endpoint exists.
- Remote settings override local settings only when remote has actual list values.
