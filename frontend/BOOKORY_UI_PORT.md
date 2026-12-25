# Bookory storefront contribution

This frontend-only change adapts the Bookory Figma storefront to the current BOOKLY backend contract. The shared backend, database, authentication/cart/order services, checkout logic, VNPay mock callback and admin page implementations are unchanged.

## Scope
- Figma layout: header, footer, rotating hero, home sections, catalog filters, book cards and book detail, including responsive signed-in header.
- Navigation: catalog/category/filter/search, new books, featured books, offers and reading corner. Customer account icon links to existing order history; admin/staff navigation and sign-out are retained.
- Existing cart/checkout/order/admin functionality stays on the original API contracts.
- The backend does not expose wishlist, real promotion/discount, sales-rank, newsletter, or book-review endpoints. Wishlist and promotions show explicit unavailable states; featured books are not claimed to be measured best sellers. Images and editorial copy derive from the team's Figma design. No fictitious ratings, price reductions, paid payment result or customer data are added.

## Verify locally
Run `npm ci`, `npm run build`, then `npm run test:storefront` from frontend. Microsoft Edge is required for the smoke test. The test serves the built SPA on 127.0.0.1:5177, intercepts the original API routes with in-memory fixtures, and makes no SQL/API writes. Optional `BOOKORY_EVIDENCE_DIR` saves screenshots outside the source tree.

Tested on Windows: 10 checks passed (desktop header/footer and 1200px banner, autoplay, category/search, guest login redirect, customer quantity and cart request, checkout display, explicit unsupported states, reading route, mobile layout, no JavaScript errors/unexpected requests). Production payment or end-to-end database behavior is not asserted by these tests. Before merging, the team should run its own full-stack regression using its database and sandbox gateway.
