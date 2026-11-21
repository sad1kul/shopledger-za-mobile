# ShopLedger ZA — Seven-day offline evaluation

**Branch:** `demo/offline-7day` (not a production release).

This APK has **no backend calls**: no HTTP, no PostgreSQL, and no internet required while using the app. It preserves the V2 responsive tablet/phone UI and uses **Expo SQLite** to store product catalog, staff users, credit customers, sales, stock movements, repayments and local report totals.

## Trial behaviour

- 7 × 24 hours **from first opening the app**, not from download or build time.
- A local timestamp and highest-observed timestamp are saved in `shopledger_za_demo.db`.
- Every local business operation checks the deadline. The root app checks at launch, on resume, and every 30 seconds while open.
- At expiry, a full-screen notice disables the app and records stay stored.
- A significant device-clock rollback also blocks use until the clock is corrected.
- **Not tamper-proof**: a knowledgeable user can modify the phone, clear app storage, or reinstall the APK and restart the trial. A persistent per-device expiry requires an activation server or managed distribution.

## Demo credentials

`demo` / `demo` (administrator). This is a convenience demo account, **not secure authentication**. The default sample data is fictional; do not enter real customer information.

## Build APK

Requirements: Node.js, pnpm, an Expo account for EAS cloud builds, and Android SDK if using a local emulator.

```bash
git fetch origin
git switch --track origin/demo/offline-7day
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm lint
pnpm export
npx eas-cli login
npx eas-cli build --platform android --profile demo
```

The **demo** EAS profile is configured for an installable, internally distributed Android APK. Signing credentials and an Expo account must be configured by the app owner. Expo will supply an APK download URL when the build succeeds.

The Android package is `com.shopledger.za.demo`, distinct from the main app's package so it can be installed separately.

## Test plan

- First launch gives 7 full days; close/reopen preserves the start time.
- Confirm no server is needed (turn on airplane mode).
- Log in as demo/demo. Add a text-only product and a credit customer.
- Cash checkout deducts stock. Credit checkout deducts stock and increases the customer's balance. Part-payment decreases it.
- Reopen app: data persists. Reports reflect the local transactions.
- Set phone clock forward by more than 7 days: the app should lock. Resetting it backward after expiry must not unlock it.
- **Do not clear storage or uninstall** if you intend to preserve this local trial's data.

## Licensing

The repo still contains reused code from PocketPOS by Harshitha Sompura, MIT (2026); preserve `LICENSE.md`. Our new demo modules and brand do not remove that licence obligation.
