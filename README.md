# ShopLedger ZA — Online POS V2

**cPanel-hosted branch:** `feature/cpanel-hosted-v2`. The NestJS API is deployed separately from the Android app; see the [backend cPanel guide](https://github.com/sad1kul/shopledger-za-api/blob/feature/cpanel-hosted-v2/docs/CPANEL_DEPLOYMENT.md).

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
git switch feature/cpanel-hosted-v2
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

Backend branch: https://github.com/sad1kul/shopledger-za-api/tree/feature/cpanel-hosted-v2

## cPanel-hosted API / release APK

1. Confirm your cPanel Node.js application is running over HTTPS and that
   `https://mobileapi.sadikul.me/v1/health` returns HTTP 200.
2. Create `.env.production` from `.env.production.example`, replacing the
   placeholder with your actual **HTTPS** API endpoint. Never put database
   credentials, admin passwords or session secrets in `EXPO_PUBLIC_*`.
3. Build the Android **release** APK only after configuring the endpoint.
   Expo embeds `EXPO_PUBLIC_API_URL` at build time. Changing the server URL
   later requires rebuilding the app.
4. Install the release APK and verify admin login, search-first product lookup,
   cash sale, Add to Customer Account, repayments and reports over mobile data.
5. Turn off internet to confirm transactions fail clearly rather than being
   silently saved locally; **V2 is online-only**.

The development emulator still defaults to `http://10.0.2.2:3000/v1` when no
URL is configured. Production builds intentionally use `https://mobileapi.sadikul.me/v1` when
`EXPO_PUBLIC_API_URL` is not set. They never fall back to the emulator address.
Non-HTTPS overrides are rejected in release builds. This is an API address,
not proof that the remote backend has been successfully deployed.

### Local development

```bash
git fetch origin
git switch --track origin/feature/cpanel-hosted-v2
pnpm install --frozen-lockfile
pnpm typecheck && pnpm test && pnpm lint
pnpm android
```

If already tracking this branch, use `git switch feature/cpanel-hosted-v2`
and `git pull origin feature/cpanel-hosted-v2`.

**Do not distribute this as a production financial POS until the hosted
database, TLS, backup/recovery and authenticated transactions are verified.**
