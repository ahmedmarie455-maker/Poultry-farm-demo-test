# Mar3y Poultry Farm ERP — Isolated Demo

This repository is a standalone demonstration copy of the Mar3y Poultry Farm ERP application.

## Demo access
Open the published site with `?demo=1` so the browser initializes the synthetic sample dataset.

- Username: `demo`
- Password: `Mar3yDemo2026!`

## Sample data
- Four fictitious partners, including the manager.
- EGP 100,000 setup/construction CAPEX and corresponding partner funding.
- EGP 146,500 cycle OPEX funding, including a 25% manager contribution (EGP 36,625).
- One completed 36-day production cycle for 1,000 birds.
- Synthetic feed purchases, daily logs, mortality, medicines, labor, expenses and sales.
- Management allocation configured at 25% of positive net cycle profit, separately from partner capital balances.

All values are illustrative and must not be used as actual farm accounting data.

## Isolation and safety
- Local Storage keys, snapshots, session and service-worker cache are unique to this demo.
- Legacy production storage keys are not read or migrated.
- Supabase is not initialized (the app is configured for local mode).
- Google Drive / Apps Script backup endpoint and token are blank.
- Do not enter real farm, partner, customer, supplier, or financial information in this public demo.

## Source
Copied from the stable `main` application of `ahmedmarie455-maker/Poultry-farm-version-7`, then isolated and seeded with synthetic data.
