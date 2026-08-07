# Test Scenarios

Use these focused scenarios when changing logic.

## Transfer Does Not Change Net Asset

Setup:

- Opening Cash: Dime = 1000
- Opening Platform Cash: Binance = 500
- Transfer: Dime -> Binance = 300

Expected:

- Cash Balance = 700
- Platform Cash Balance = 800
- Net Asset Estimate = 1500
- Cash Inflow/Outflow unchanged

## Investment Buy From Cash

Setup:

- Opening Cash: Cash = 1000
- Buy BTC from Cash = 50

Expected:

- Cash Balance = 950
- Investment Holdings at Cost increases by 50
- Net Asset Estimate remains 1000 if no other changes

## Investment Buy From Platform Cash

Setup:

- Opening Platform Cash: Binance = 500
- Buy BTC from Binance = 100

Expected:

- Platform Cash Balance = 400
- Investment Holdings at Cost increases by 100
- Net Asset Estimate remains 500 if no other changes

## Opening Investment Holding

Setup:

- Opening Holding: BTC, 0.01 units, cost basis 10000

Expected:

- Opening Holdings at Cost = 10000
- Investment Holdings at Cost = 10000
- Holdings Estimate includes BTC 0.01 units
- Cash/platform cash unchanged

## Credit Card Purchase And Payment

Setup:

- Opening Cash: Cash = 50000
- Credit Card: KBank Platinum, limit = 100000 THB
- Card expense = 3000

Expected before payment:

- Cash Balance = 50000
- Total Expense = 3000
- Cash Outflow = 0
- Credit Card Outstanding = 3000
- Available Credit = 97000
- Net Asset Estimate = 47000

Then pay the card 2000 from Cash.

Expected after payment:

- Cash Balance = 48000
- Total Expense remains 3000
- Cash Outflow = 2000
- Credit Card Outstanding = 1000
- Available Credit = 99000
- Net Asset Estimate remains 47000

## Opening Credit Card Balance

Setup:

- Opening Cash = 50000
- Opening Credit Card Balance = 10000

Expected:

- Credit Card Outstanding = 10000
- Total Expense unchanged
- Cash unchanged
- Net Asset Estimate = 40000

## Credit Card Installment Purchase

Setup:

- Opening Cash = 50000
- Credit Card limit = 100000 THB
- Installment purchase = 12000 THB over 12 months

Expected:

- Estimated Amount / Month = 1000
- Total Expense increases by 12000 immediately
- Credit Card Outstanding increases by 12000 immediately
- Available Credit decreases to 88000
- Cash remains 50000
- Net Asset Estimate = 38000
- Credit Card page lists `12 months × 1000 THB estimated`

## Credit Card Installment With Flat Interest

Monthly-rate setup:

- Opening Cash = 50000 THB
- Credit Card limit = 100000 THB
- Principal = 12000 THB over 12 months
- Flat Interest = 1% monthly

Expected:

- Total Interest = 1440
- Total Repayable = 13440
- Estimated Amount / Month = 1120
- Total Expense and Credit Card Outstanding increase by 13440 immediately
- Available Credit = 86560, Cash = 50000, Net Asset Estimate = 36560
- A 1120 card payment makes Cash = 48880 and Outstanding = 12320; Expense and Net Asset stay unchanged

Annual-rate setup:

- Principal = 12000 THB over 6 months
- Flat Interest = 12% annual

Expected:

- Total Interest = 720
- Total Repayable = 12720
- Estimated Amount / Month = 2120

Rounding and compatibility:

- `10000 / 3 months / 10% annual` gives interest `250`, total `10250`, and estimated monthly `3416.67`; do not reject the `0.01` multiplication remainder.
- A legacy installment without interest fields remains no-interest with total repayable equal to principal.
- Editing Flat Interest to No Interest clears rate metadata and returns expense/debt to principal.
- Upload/load roundtrip preserves interest mode, period, rate, interest, total repayable, and estimated monthly amount.

## BTC 8-Decimal Holdings

Setup:

- Opening Holding BTC = 150 units
- Buy BTC = 0.99999999 units
- Buy BTC = 0.00000001 units

Expected:

- Holdings Estimate shows `151 units`
- No floating-point display such as `150.99999998`

## Loan Disbursement Does Not Change Net Asset

Setup:

- Opening Cash: KBank = 1000
- Personal-loan disbursement to KBank = 10000

Expected:

- Cash Balance = 11000
- Loan Principal Outstanding = 10000
- Net Asset Estimate remains 1000
- No loan interest expense is created

## Loan Regular Payment With Actual Split

Setup:

- Opening Cash: KBank = 20000
- Opening Loan Balance = 10000
- Actual regular payment = 1200, split into principal 1000, interest 180, fee 20

Expected:

- Cash Balance = 18800
- Loan Principal Outstanding = 9000
- Loan Interest Expense = 180
- Loan Fee Expense = 20
- Net Asset Estimate decreases by 200 from its pre-payment value
- Allocation mode is `exact`

## Loan Extra Principal And Forecast Modes

Setup:

- Active fixed reducing-balance loan with known outstanding balance, fixed rate, scheduled payment, and remaining term
- Extra payment allocated fully to principal = 5000

Expected:

- Cash decreases by 5000
- Loan Principal Outstanding decreases by 5000
- Net Asset Estimate is unchanged by the principal-only payment
- “Keep payment” forecast has fewer remaining installments
- “Keep term” forecast has a lower estimated payment
- Neither forecast creates pending/uploaded future transactions

## Exact Balance Reconciliation And Settlement

Setup:

- Prior payments contain estimated allocations
- Lender statement reports an exact outstanding balance
- Later, lender provides a dated settlement quote with exact principal/interest/fee allocation

Expected:

- Reconciliation uses the lender-reported balance as authoritative from that event
- Prior events remain append-only
- Settlement deducts the exact total cash paid
- Principal, interest, and fee follow the lender quote
- Loan closes only when reconciled outstanding principal is zero
- A formula-only estimate cannot close the loan

## Validation

- Cash amount must be greater than 0.
- Investment asset code must exist in Settings.
- Investment units and price must be greater than 0.
- Investment fee cannot be negative.
- Transfer amount must be greater than 0.
- Transfer from/to cannot be the same type + account.
- Opening holding units and cost basis must be greater than 0.
- Credit card expense is allowed only for `type = expense`.
- Card expense, payment, and opening debt must reference an active configured card and match its currency.
- Card payment source must exist in Cash Settings.
- Installment months must be an integer from 2 to 120; Flat Interest rate must be greater than 0 and no more than 100%, with a monthly or annual period.
- Estimated monthly amount, total interest, and total repayable must match the Flat Rate terms after rounding; a monthly multiplication remainder is allowed.
- Legacy local transactions referencing cash account exactly `Credit Card` are removed and equivalent remote rows are ignored.
- Loan must reference an existing Loan Catalog item and valid linked cash account.
- Loan principal, payment total, and term must be greater than 0 where applicable.
- Loan rate cannot be negative; rate unit must be `annual` or `monthly`.
- Payment principal, interest, and fee cannot be negative.
- For exact allocation, principal + interest + fee must equal the actual payment total.
- Principal reduction cannot exceed the current outstanding principal unless reconciled by an exact lender-reported balance/settlement.
- `disbursement` and `opening_balance` cannot both initialize the same loan balance.
- `settlement` requires a lender quote with allocation mode `exact` and cannot use estimate-only values.
- `settlement` requires a lender-reported zero balance and a quote/reference in Note.
- Closed loans reject new regular/extra payments.

## UI Smoke Test

For UI changes:

- Load app on desktop viewport.
- Load app on mobile viewport.
- Confirm no console errors.
- Confirm no horizontal overflow.
- Open affected tab and confirm expected controls exist.

## Trust And Guidance UX

- With no entries, setup guidance shows cash accounts available but starting position and first transaction incomplete.
- Adding an opening balance completes only the starting-position step; a normal transaction completes the activity step.
- New and edited entries state that they are local drafts and not uploaded yet.
- A no-cors upload uses `Upload requested` and never claims completion or Sheet confirmation.
- Loading history from Google Sheet updates the last Sheet refresh timestamp and labels remote rows `Loaded from Sheet`.
- Dashboard scope counts local drafts and uploaded-history records separately.
- Single-currency data shows that currency beside Net Asset.
- Mixed-currency data displays every recorded currency, warns that raw amounts are combined without FX, and suppresses asset composition.
- Negative asset balances also suppress asset composition.
- Dashboard drilldowns and empty-state actions work with keyboard focus and open the expected existing panel or detail section.
- Recent local account usage may supply a valid source-account default; transfer destinations, cards, loans, tickers, amounts, and payment types remain explicit choices.

## Security/Public Repo Check

- Search for real endpoint URLs.
- Search for real tokens and private keys.
- Confirm `.DS_Store` is absent.
- Confirm `.env` and logs are ignored.
- Confirm `APP_CONFIG.writeToken` is empty in committed `Code.gs`.
