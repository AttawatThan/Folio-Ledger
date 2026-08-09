# App Flows

## Navigation and Responsive Shell

- Desktop navigation uses a full-height app sidebar with restrained outline icons and groups the existing destinations as Overview, Record, Liabilities, Activity, and Manage. The original `data-tab` / `data-panel` names remain the routing contract.
- On narrow screens, the same destinations use a horizontally scrollable navigation strip with non-overlapping labels.
- Dashboard `New transaction` opens Cash entry, `Review drafts` opens Upload, and `View history` opens History.
- Pending draft totals are part of Dashboard instead of appearing above every form.
- Dashboard calculations are unchanged. Net Asset Estimate is the primary visual metric; Total Assets is Cash + Platform Cash + Holdings at Cost and Total Liabilities combines cards and loans.
- Asset composition shows Cash, Platform Cash, and Holdings at Cost only when all three balances are non-negative. If any component is negative, the percentage bar is suppressed instead of displaying misleading proportions.
- Recent activity combines pending and uploaded local transactions, sorts by transaction date and local timestamps, and displays the latest five records.
- Starting positions and the formula reference are collapsed disclosures by default so the operational summary remains compact.
- Dashboard trust context states that calculations use the browser cache, shows latest ledger activity, distinguishes the last locally marked upload from a successful Sheet-history refresh, and never claims a live Sheet read.
- The setup guide derives three essential steps from existing state: cash accounts available, a starting position recorded, and a non-opening transaction recorded. Google Sheet remains optional.
- Dashboard drilldowns use buttons and delegated navigation to focus asset/liability details or open the existing Cash, Investment, Upload, History, Settings, and Initial Data panels.
- Empty operational sections explain why they are empty and offer a contextual next action.
- Safe account defaults are derived from recent local transactions only. They may preselect a valid cash/source/holding account, but never silently choose transfer destinations, cards, loans, tickers, amounts, or payment types.
- A single recorded currency is shown beside Net Asset. Mixed currencies show a warning and suppress asset composition because the app has no FX conversion.

## Clearing entry forms

- Cash, Investment, Transfer, Credit Card Payment, and Loan Payment forms include a `Clear` action.
- Clear resets only the active form to its defaults, including today's date and any safe account defaults. It does not remove pending drafts, uploaded history, or Dashboard data.
- When used while editing a pending draft, Clear leaves the saved draft unchanged and returns the form to create mode.

## Local trust states

- `Local draft`: saved in this browser, editable, and already included in Dashboard totals.
- `Upload requested`: the browser sent the no-cors request and moved the record to local uploaded history, but Sheet acceptance could not be verified.
- `Loaded from Sheet`: the record came from a successful Google Sheet history read.
- Removing uploaded history affects this browser only and does not delete a Google Sheet row.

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

## Personal Loan

Create/configure a loan:

1. User adds a fixed-term personal loan to Loan Catalog in Settings.
2. User selects annual or monthly rate unit and supplies the fixed reducing-balance monthly forecast inputs.
3. Settings save locally and sync to the Google Sheet `settings` key `loan_options` when an endpoint is configured.
4. A new loan starts with either a `disbursement` event (cash received now) or an `opening_balance` event (existing debt, no cash receipt).

Estimate a regular payment:

1. App converts an annual rate to a monthly rate when necessary.
2. App calculates the scheduled payment and estimated principal/interest split from current outstanding principal and remaining installments.
3. Estimate is a preview only; it does not create future transactions.

Record a payment:

1. User selects a cash account and enters the total paid.
2. If the lender app/statement shows principal, interest, fee, and/or resulting outstanding balance, user records those values with allocation mode `exact`.
3. Otherwise, the app stores the cash total with allocation mode `estimate`, derives an estimated split, and keeps the liability visibly estimated.
4. Save creates a pending `loan_transactions` event with `event_type = regular_payment`.
5. Dashboard reduces cash by the actual total, reduces liability by principal, and counts interest/fee as expense.

Make an extra payment:

1. User records `event_type = extra_payment` with allocation mode `exact` when lender figures are available.
2. Principal reduces immediately; interest and fee, if any, remain expenses.
3. User may preview either “keep payment, shorten term” or “keep term, lower payment.” The new schedule remains an estimate and does not rewrite past events.

Settle a loan:

1. User obtains a dated settlement quote from the lender.
2. User records `event_type = settlement` with the exact total and allocation shown by the lender, a reported remaining balance of zero, and the lender quote/reference in Note.
3. App deducts cash and treats the loan as closed/no balance only when the reconciled outstanding principal reaches zero. The catalog item remains available for history and can be marked inactive manually.
4. The app must not close a loan solely from a formula estimate because the quote may include daily interest, fees, or discounts.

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
- Loan Catalog uses the `loan_options` settings key and follows the same non-empty remote override rule.

## Legacy Credit Card Cleanup

- Cash Account named exactly `Credit Card` is removed from defaults and normalized local cash settings.
- Local pending/uploaded transactions using that legacy cash account are deleted at startup, including cash rows, cash-funded buys, opening balances, transfers, and payment sources.
- Google Sheet rows are not deleted; matching legacy rows are filtered when uploaded history is loaded.
