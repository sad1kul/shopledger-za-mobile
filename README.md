# ShopLedger ZA — Online POS V2

Responsive **React Native + Expo + TypeScript** point of sale for Android phone and tablet.

This feature branch replaces the original offline-driven application flow. Products are text-only; no product photos, image upload or local sales database. All sales, stock and credit balances are maintained by the NestJS/PostgreSQL backend.

## Features
- Login-only app. **No public self-registration.** Admin creates users and credit customer accounts.
- Large, square dashboard actions that adapt between phone and tablet widths.
- Sell screen starts with **no products displayed**. Search by product name, SKU or barcode text to load live results (price and stock).
- Cash checkout or a full-width **Add to Customer Account** action.
- Credit charges add to customer balance; partial/full repayments reduce it. A ledger shows transactions.
- Simplified, text-only product create/edit form for admins with inventory tracking, opening stock, reorder level, and stock audit history.
- Basic admin-managed user list and daily sales summary.
- Server verifies all checkout prices, permissions and stock, and commits a sale in a transaction.

## Local development

Requires Node.js 22+, pnpm 10+, Android Studio emulator and the API from the matching V2 branch.

```bash
git switch feature/online-pos-v2
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm android
```

Default local API URL: `http://10.0.2.2:3000/v1` for **Android emulator**. For a physical Android phone on a trusted Wi-Fi LAN, create `.env.local`:

```
EXPO_PUBLIC_API_URL=http://YOUR_MAC_LAN_IP:3000/v1
```

Set backend `HOST=0.0.0.0` for LAN testing only. Use HTTPS in any deployment. Restart Expo after editing `.env.local`.

The backend must be started first, its V2 database initialized, and the first admin created with `npm run seed:admin`. See backend README.

## Working branch (not production-ready)

This branch introduces live API calls, but physical emulator/device and database integration testing remains necessary. No offline sales. Still to add: inventory audit logs, refunds, daily email reports, user password recovery, production-grade authentication/rate limits, VAT-compliant invoices, and deployment/TLS.

## Upstream licence

The original imported code in this project was based on PocketPOS by Harshitha Sompura, MIT licensed (2026). See **LICENSE.md** for the required attribution. This notice applies to retained/adapted upstream code; the ShopLedger ZA brand and its new application implementation are separate.

Backend branch: https://github.com/sad1kul/shopledger-za-api/tree/feature/online-pos-v2
