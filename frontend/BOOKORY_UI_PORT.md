# Bookory storefront integration

The Bookory Figma storefront uses the BOOKLY API for the catalog, account, delivery addresses, favorites, cart, selected-item checkout, discounts, order history, verified-purchase reviews and bestseller statistics. Original Figma assets and existing responsive layout are retained. Admin promotion management uses the real API. VNPay remains a mock gateway, not a live payment service; newsletter sending has not been integrated.

## Local setup

1. Merge backend changes first, in sequence. Use the team's original SQL schema and apply the EF Core migration in `backend/BOOKLY.Api` against the intended development database. Do not migrate a production database for this demo. Use the .NET 10 SDK and configure the backend connection string via local settings/environment, not committed secrets.
2. Start the backend, then run `npm ci` in `frontend`. Set `VITE_API_BASE_URL` to the backend origin (without `/api`) and run `npm run dev` or `npm run build`.
3. The voucher API supports fixed-amount and percentage discounts from the existing schema; stock, eligibility, delivery fee and totals are checked on the server.

## Verification

- `npm run build`
- `npm run test:storefront`: 12 browser smoke checks with intercepted fixture APIs; no database writes. Microsoft Edge required.
- `npm run test:storefront:live`: 12 checks when an admin account is provided. Only run with a dedicated local demo database and test-only accounts. This test creates a COD demo order and cancels it; it also modifies test cart/favorite state. Seed the isolated database with a catalog, default customer address, eligible active promotion and a delivered/paid order with a review. Run the frontend at localhost:5173 and API at localhost:5002. Supply `BOOKORY_LIVE_TEST=isolated-demo`, `BOOKORY_TEST_EMAIL`, `BOOKORY_TEST_PASSWORD`, and `BOOKORY_TEST_ADMIN_EMAIL` (admin uses the same demo password); optionally `BOOKORY_EVIDENCE_DIR` for screenshots outside the repo. Never use real customer credentials or production data.

Validated on Windows against an isolated SQL Server database: 14 backend unit/host tests, 12 real HTTP checks, 12 fixture browser checks and 12 live browser checks. No real monetary transaction was performed.
