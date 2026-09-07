# Mortgage Runway

Mortgage Runway is a private, browser-based household finance planner. It models a two-stage mortgage, monthly and one-off overpayments, a family-loan ledger, planned income and expenses, and rolling averages from month-end actuals.

## Privacy model

Real household values are kept in `.env.local`, which Git ignores. Browser ledger entries are stored in `localStorage` on the device that runs the app. PDFs, screenshots, `.env.local`, and the `private/` directory are excluded from source control.

The committed `.env.example` and the fallback values in `lib/config.ts` contain illustrative data only. Never place real names, balances, account details, or source documents in tracked files.

## Run locally on Windows

1. Install Node.js 22.13 or newer.
2. Copy `.env.example` to `.env.local` and enter local values.
3. Double-click `Start Mortgage Planner.bat`.

The launcher installs dependencies on first use, starts the app at `http://localhost:4173`, and opens the browser. Keep its terminal window open while using the planner.

## How it works

- The amortisation engine applies separate rates and payments to the two loan stages.
- Extra monthly payments and dated one-offs recalculate payoff time and estimated interest saved.
- Future one-offs remain planned; dated payments affect the recorded balance when their month arrives.
- Income and expense categories can be added, renamed, adjusted, or removed.
- Month-end actual income and expenses produce rolling averages and a more realistic surplus estimate.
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

Tests cover contractual payoff, extra-payment acceleration, the two-stage balance transition, dated one-offs, and yearly reconciliation.

## Financial disclaimer

This planner provides estimates. Confirm repayment allocation, daily-interest treatment, early-repayment conditions, and fees with the lender before making financial decisions.
