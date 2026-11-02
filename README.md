# Mortgage Runway

Mortgage Runway is a private, browser-based household finance planner. It models a two-stage mortgage, monthly and one-off overpayments, a family-loan ledger, planned income and expenses.

## Privacy model

Real household values are kept in `.env.local`, which Git ignores. Browser ledger entries are stored in `localStorage` on the device that runs the app. PDFs, screenshots, `.env.local`, and the `private/` directory are excluded from source control.

The committed `.env.example` and the fallback values in `lib/config.ts` contain illustrative data only. Never place real names, balances, account details, or source documents in tracked files.

## Run locally on Windows

1. Install Node.js 22.13 or newer.
2. Double-click `Start Mortgage Planner.bat`.
3. On first use, the launcher creates `.env.local` with sample figures if it is missing. Edit that file to enter your own values, then restart the planner.

The launcher installs dependencies on first use, starts the app at `http://localhost:4173`, and opens the browser. Keep its terminal window open while using the planner.

## How it works

The basic payment plan starts in January 2026 with no extra payments. The baseline reset discards previously saved one-offs on first load while retaining income, expenses, and the family ledger. New extras require user input.

- The amortisation engine applies separate rates and payments to the two loan stages, with configurable month-end repayments.
- Click any year in the amortisation table to expand its monthly payment dates, balances, payments, extras, interest and principal.
- Extra monthly payments and dated one-offs recalculate payoff time and estimated interest saved.
- Future one-offs remain planned; dated payments affect the recorded balance when their month arrives.
- Income and expense categories can be added, renamed, adjusted, or removed.
- The family-loan prompt records each monthly payment and preserves the updated balance.
- Saved browser data persists between sessions on the same origin and browser profile. Clearing browser data resets it.

## Development

```powershell
npm install
npm run dev -- --port 4173
```

## Verification

```powershell
npm test
npm run lint
npm run build
```

Tests cover basic payoff, extra-payment acceleration, daily interest, rate changes, dated one-offs, and yearly reconciliation.

## Financial disclaimer

This planner provides estimates. Confirm repayment allocation, daily-interest treatment, early-repayment conditions, and fees with the lender before making financial decisions.
