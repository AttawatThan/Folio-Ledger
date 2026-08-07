# Roadmap

These items are not implemented in the current MVP.

## Accounting / Ledger

- Full ledger / double-entry model
- FX transfer with source amount/currency and destination amount/currency
- Separate fee transaction type
- Better migration path if Sheet headers change
- Credit card refunds, automatic payment allocation, statement cycles, due dates, and cross-currency payments
- Reducing-balance/APR installment interest, monthly interest recognition, generated installment schedules, and final-payment rounding allocation

## Investment Features

- Sell transaction
- Dividend and interest income
- Realized gain/loss
- Latest NAV/price source
- Market value, unrealized gain/loss, and allocation

## Google Sheet Sync

- Dashboard reads directly from Google Sheet
- True Google Sheet update/delete for transactions
- Reliable upload confirmation instead of `no-cors` false-positive behavior
- Schema cleanup/migration tool for sheets with old headers

## Reliability & Security

- Apps Script fail-closed when `APP_CONFIG.writeToken` is blank
- Backend/proxy or proper auth flow for multi-user use
- Stronger endpoint/token handling than browser localStorage

## Dashboard

- Monthly cashflow
- Investment activity by period
- Net asset trend
- Market value vs cost basis view
