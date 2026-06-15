# Data Model

## Local Storage

- `assetTrackerPendingTransactions`: local draft transactions waiting for upload
- `assetTrackerUploadedTransactions`: local uploaded history cache
- `assetTrackerCashSettings`: cash category/account dropdown settings
- `assetTrackerInvestmentSettings`: investment asset/account dropdown settings
- `assetTrackerEndpoint`: Apps Script Web App URL for this browser
- `assetTrackerWriteToken`: Apps Script write token for this browser

## Transaction Wrapper

Local transactions use a wrapper shape:

- `id`: local UUID or sheet-derived ID
- `table`: target sheet/table key
- `createdAt`, `updatedAt`, `uploadedAt`
- `status`: `pending` or `uploaded`
- `data`: table-specific payload
- `summary`: compact display metadata for Upload/History rows

## Google Sheet Tabs

- `cash_transactions`: income and expense records
- `investment_transactions`: investment buy records
- `account_movements`: opening cash balances and cash transfers
- `investment_opening_holdings`: investment holdings owned before tracking started
- `settings`: JSON backups for dropdown settings

## Cash Transactions

Cash transactions represent true income or expense in cash accounts.

- Income increases cash balance.
- Expense decreases cash balance.
- Transfer is not stored here.

## Account Movements

`account_movements` supports:

- `opening_balance`: starting cash/platform cash balance
- `transfer`: internal movement between `Cash` and `Investment Cash`

Account groups:

- `cash`: normal cash wallet/bank accounts
- `investment_cash`: cash or buying power inside broker/exchange/fund platforms

Transfer changes account balances only. It does not affect cash inflow, cash outflow, or investment holdings at cost.

## Investment Transactions

Current MVP supports only `Buy`.

- `source_cash_group`: `cash` or `investment_cash`
- `source_cash_account`: account/platform where cash is deducted
- `destination_investment_account`: asset holding account
- `total_amount`: user-entered Amount / Cost
- `calculated_amount`: formula reference from `units * NAV/price + fee`

Investment buy decreases the selected source cash bucket and increases investment holdings at cost.

## Opening Investment Holdings

Use `investment_opening_holdings` for assets already owned before tracking started.

- Adds units to Holdings Estimate
- Adds cost basis to Investment Holdings at Cost
- Does not deduct cash, because it predates the tracked period

## Dashboard Formulas

Dashboard source is local `pending + uploaded`.

- `Opening Cash = opening_balance where account_group = cash`
- `Opening Platform Cash = opening_balance where account_group = investment_cash`
- `Cash Inflow = cash_transactions income`
- `Cash Outflow = cash_transactions expense`
- `Buy from Cash = investment buy where source_cash_group = cash`
- `Buy from Platform Cash = investment buy where source_cash_group = investment_cash`
- `Cash Balance = accountBalances.cash total`
- `Platform Cash Balance = accountBalances.investmentCash total`
- `Investment Holdings at Cost = opening holding cost_basis + all investment buy total_amount`
- `Net Asset Estimate = Cash Balance + Platform Cash Balance + Investment Holdings at Cost`

Holdings units are aggregated with 8-decimal fixed scaling to avoid floating-point display errors for assets like BTC.

## Schema Touchpoints

When changing schema, update all of these:

- `SHEET_HEADERS` in `apps-script/Code.gs`
- payload builder in `app.js`
- `dataForGoogleSheet` in `app.js`
- `normalizeSheetData` and `transactionFromSheetRow` in `app.js`
- validation branch in `validateTransaction`
- README/docs if user-facing
