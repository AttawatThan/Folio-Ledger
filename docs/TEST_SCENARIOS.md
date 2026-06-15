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

## Validation

- Cash amount must be greater than 0.
- Investment asset code must exist in Settings.
- Investment units and price must be greater than 0.
- Investment fee cannot be negative.
- Transfer amount must be greater than 0.
- Transfer from/to cannot be the same type + account.
- Opening holding units and cost basis must be greater than 0.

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
