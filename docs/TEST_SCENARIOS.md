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

## Security/Public Repo Check

- Search for real endpoint URLs.
- Search for real tokens and private keys.
- Confirm `.DS_Store` is absent.
- Confirm `.env` and logs are ignored.
- Confirm `APP_CONFIG.writeToken` is empty in committed `Code.gs`.
