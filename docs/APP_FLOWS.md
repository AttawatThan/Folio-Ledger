# App Flows

## Cash

1. User fills Cash form.
2. `buildCashPayload` creates a pending `cash_transactions` record.
3. Upload validates required fields and `amount > 0`.
4. Dashboard counts income/expense in cash flow and account balances.

For an expense, the user can select `Payment Source = Credit Card`. The account dropdown then uses active cards from Credit Card Settings, the card currency is applied, expense increases immediately, and cash remains unchanged.

For `Purchase Mode = Installment`, the user enters 2-120 months and chooses `No Interest` or `Flat-rate Interest`. Flat interest requires a Monthly/Annual rate period and a percentage rate. Changing principal, months, rate period, or rate recalculates total interest, total repayable, and estimated monthly amount. Switching back to no interest or one-time clears stale interest metadata.

The app keeps `amount` as purchase principal. Monthly Flat Rate interest is `principal * rate% * months`; Annual Flat Rate interest is `principal * rate% * months / 12`. The full total repayable affects expense, card outstanding, available credit, and net worth immediately; later card payments remain aggregate and are not linked to a plan. Estimated monthly amount is rounded metadata, not a generated payment schedule.

## Credit Card

Setup:

1. User adds cards in Settings with separate Network and Card Product/Type fields, issuer, limit, currency, optional last four digits, and active status.
2. Settings save locally and back up under `credit_card_options` when an endpoint exists.

Payment:

1. User opens the Credit Card tab and selects a cash account, card, amount, and matching currency.
2. Save creates `account_movements` with `movement_type = credit_card_payment`.
3. Dashboard decreases cash and card outstanding by the same amount; expense does not change.

Opening debt:

1. User uses Opening Credit Card Balance under Initial Data.
2. Save creates `account_movements` with `movement_type = opening_credit_card_balance`.
3. Outstanding debt and net-worth liability increase without adding current-period expense.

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

Opening Credit Card Balance:

- Stored in `account_movements` with `movement_type = opening_credit_card_balance`
- Adds existing debt without adding expense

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

## Legacy Credit Card Cleanup

- Cash Account named exactly `Credit Card` is removed from defaults and normalized local cash settings.
- Local pending/uploaded transactions using that legacy cash account are deleted at startup, including cash rows, cash-funded buys, opening balances, transfers, and payment sources.
- Google Sheet rows are not deleted; matching legacy rows are filtered when uploaded history is loaded.
