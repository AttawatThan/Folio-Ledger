# Data Model

## Local Storage

- `assetTrackerPendingTransactions`: local draft transactions waiting for upload
- `assetTrackerUploadedTransactions`: local uploaded history cache
- `assetTrackerCashSettings`: cash category/account dropdown settings
- `assetTrackerInvestmentSettings`: investment asset/account dropdown settings
- `assetTrackerLoanSettings`: personal-loan catalog and calculation settings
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
- `loan_transactions`: personal-loan disbursements, opening liabilities, payments, extra principal, and settlements
- `settings`: JSON backups for dropdown settings

The Loan Catalog is synced through the `settings` row whose key is `loan_options`.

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

## Personal Loans

The MVP supports fixed-term personal loans using a fixed reducing-balance monthly estimate. The rate unit may be `annual` or `monthly`; an annual rate is divided by 12 before the monthly amortization formula is applied. The rate unit is distinct from the calculation method. For monthly rate `r`, remaining principal `P`, and remaining term `n`, payment is `P × r × (1+r)^n / ((1+r)^n - 1)`; when `r = 0`, payment is `P / n`.

Loan Catalog records define the contract and forecast inputs, including loan ID/name, lender, currency, rate, rate unit, term/installment count, start/due-date metadata, optional scheduled payment, and status. Cash accounts and principal amounts belong to financial events rather than the catalog. The catalog is settings data; financial events are append-only records in `loan_transactions`.

Supported `event_type` values:

- `disbursement`: increases the linked cash account and outstanding loan principal by the disbursed principal
- `opening_balance`: establishes an existing outstanding principal without adding cash
- `regular_payment`: deducts the cash actually paid and allocates it across principal, interest, and fee
- `extra_payment`: deducts cash and applies the principal portion as an additional principal reduction
- `settlement`: records the lender-provided closing payment/allocation and closes the loan when the reconciled outstanding principal reaches zero

Payment records distinguish the cash amount paid from its allocation mode:

- `exact`: principal, interest, fee, and optionally post-payment outstanding balance come from the lender app/statement
- `estimate`: FolioLedger derives an allocation from the contract formula because the lender provided only the total payment

`balance_source` distinguishes a formula-derived `balance_after` from a lender-reported checkpoint. A reported checkpoint is authoritative and may move the tracked balance up or down when it reconciles earlier estimates.

Estimated allocation must remain visibly marked as estimated. A lender-reported outstanding balance can reconcile accumulated estimates and becomes the authoritative liability balance from that event forward. A settlement must use a lender quote rather than only the monthly forecast, record a zero lender-reported balance, and keep the quote/reference in `note`.

Extra-payment forecasting supports two scenarios without creating future ledger transactions:

- keep the scheduled payment and estimate a shorter remaining term
- keep the remaining term and estimate a lower scheduled payment

These schedules are calculated views, not uploaded rows. Flat-rate, daily accrual, variable-rate, revolving credit, and secured home/auto loans are outside the MVP.

Dashboard totals do not perform FX conversion. Loan Catalog therefore accepts only one shared loan currency, and users should keep that currency consistent with the cash/investment values included in the same Dashboard.

## Dashboard Formulas

Dashboard source is local `pending + uploaded`.

- `Opening Cash = opening_balance where account_group = cash`
- `Opening Platform Cash = opening_balance where account_group = investment_cash`
- `Cash Inflow = cash_transactions income`
- `Base Cash Expense = cash_transactions expense`
- `Loan Payment Cash Outflow = total_amount from regular_payment + extra_payment + settlement`
- `Cash Outflow = Base Cash Expense + Loan Payment Cash Outflow`
- `Buy from Cash = investment buy where source_cash_group = cash`
- `Buy from Platform Cash = investment buy where source_cash_group = investment_cash`
- `Cash Balance = accountBalances.cash total`
- `Platform Cash Balance = accountBalances.investmentCash total`
- `Investment Holdings at Cost = opening holding cost_basis + all investment buy total_amount`
- `Loan Principal Outstanding = disbursement principal + opening principal - allocated/reconciled principal reductions`, floored at zero
- `Loan Interest Expense = interest allocation from regular_payment + extra_payment + settlement`
- `Loan Fee Expense = fee allocation from regular_payment + extra_payment + settlement`
- `Total Recognized Expense = Base Cash Expense + Loan Interest Expense + Loan Fee Expense`; loan principal repayment is not expense
- `Net Asset Estimate = Cash Balance + Platform Cash Balance + Investment Holdings at Cost - Loan Principal Outstanding`

Loan cash/liability effects:

- Disbursement: cash `+P`, liability `+P`, net asset unchanged
- Opening balance: liability `+P`, cash unchanged, net asset `-P`
- Principal payment: cash `-P`, liability `-P`, net asset unchanged
- Interest/fee payment: cash decreases and expense increases, so net asset decreases
- Extra principal: same asset/liability effect as a principal payment
- Settlement: uses the lender's `exact` allocation, reduces cash, reconciles liability, and closes the loan

No Other Assets model exists yet. Home and auto loans remain deferred because recording only their liabilities without the corresponding house/car assets would misstate net assets.

Holdings units are aggregated with 8-decimal fixed scaling to avoid floating-point display errors for assets like BTC.

## Schema Touchpoints

When changing schema, update all of these:

- `SHEET_HEADERS` in `apps-script/Code.gs`
- payload builder in `app.js`
- `dataForGoogleSheet` in `app.js`
- `normalizeSheetData` and `transactionFromSheetRow` in `app.js`
- validation branch in `validateTransaction`
- README/docs if user-facing
