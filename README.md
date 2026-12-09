# Mar3y Poultry Farm ERP — Isolated Demo

This repository is a standalone demonstration copy of the Mar3y Poultry Farm ERP application.

## Demo access
Open the published site with `?demo=1` so the browser initializes the synthetic sample dataset.

- Username: `demo`
- Password: `Mar3yDemo2026!`

## Sample data
- Four fictitious partners, including the manager.
- EGP 100,000 setup/construction CAPEX and corresponding partner funding.
- EGP 150,000 cycle OPEX funding, including a 25% manager contribution.
- One completed 36-day production cycle for 1,000 birds.
- Synthetic feed purchases, daily logs, mortality, medicines, labor, expenses and sales.
- Management allocation configured at 25% of positive net cycle profit, separately from partner capital balances.

All values are illustrative and must not be used as actual farm accounting data.

The sample scenario uses equal contributions from four fictitious partners: the manager funds 25% of CAPEX and 25% of cycle OPEX, while the other three partners collectively fund the remaining 75%. This equal split is only a demo scenario, not a default funding rule.

## Automated validation
- The funding validator checks CAPEX and OPEX totals independently.
- It verifies the manager's actual paid contribution is exactly 25% in each class.
- Every contribution must have one matching incoming cash/bank receipt.
- Duplicate transaction IDs and duplicate same-day partner payments are rejected.
- Profit allocation tests confirm the 25% management fee is separate from the residual capital-weighted partner distribution.
- Run unit tests with `node --test tests/partner-funding-validation.test.cjs`.
- Run the browser seed smoke test with `npx playwright test tests/demo-seed-smoke.spec.cjs`.

## Isolation and safety
- Local Storage keys, snapshots, session and service-worker cache are unique to this demo.
- Legacy production storage keys are not read or migrated.
- Supabase is not initialized (the app is configured for local mode).
- Google Drive / Apps Script backup endpoint and token are blank.
- Do not enter real farm, partner, customer, supplier, or financial information in this public demo.

## Source
Copied from the stable `main` application of `ahmedmarie455-maker/Poultry-farm-version-7`, then isolated and seeded with synthetic data.
