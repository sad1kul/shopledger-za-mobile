# ShopLedger ZA — Clean-start offline demo (7 days)

Branch: `demo/offline-7day`. Responsive Expo / React Native (Android phone and tablet).

## Brand-new workspace on first launch

There are **no seeded users, products, customers, sales, or reports**. On first opening the APK, the user creates their local store name and first administrator account (username and any non-empty password). This is one-time **device setup**, not public online registration. The app requires no server, internet connection or PostgreSQL.

The first-run database is `shopledger_za_demo_fresh.db` (a separate file from the earlier prototype). A newly installed APK starts blank. The device stores all catalog entries, cash/credit sales, credit repayments, inventory movements, staff accounts and reporting in Expo SQLite.

### Actions that work offline

- First-run local store setup and admin sign-in; only the admin can add staff.
- Add, edit and **delete** products. Products have no images; price, stock, SKU and inventory tracking stay available. Deleted products disappear from search and listings, but historic sales remain intact.
- Add, edit and **delete** credit customers. An account with outstanding balance cannot be deleted; payment history and sale references remain intact.
- Create cash sales or **Add to Customer Account** sales. Local SQLite transactions update stock and customer balances together.
- View sales history and receipts; **void** completed sales rather than erase their financial records. Voiding restores tracked stock, adjusts credit balances when possible, and excludes the sale from daily totals.
- View accurate daily reports with zero totals until the first sale.
- Dashboard, responsive square quick-action tiles, and a subtle **App by Sadik** credit.

## Trial and data protection

- Exactly 7 × 24 hours from **first opening** the app, not from the installation or APK build date.
- The trial deadline and latest-seen device time are saved in the local database. A forward date beyond expiry locks the app, and the highest-seen timestamp prevents simply turning the clock backward afterward from unlocking that installed database.
- On expiry, the full-screen message reads **"Trial period ends"**; the entire app locks. Stored customer and sales records are **not erased**.
- A significant device-clock rollback before expiry also blocks access until the clock is restored.
- **Offline enforcement is not tamper-proof.** Clearing app storage, uninstalling/reinstalling, modifying the APK or restoring an older copy of its database may reset the trial. Guaranteeing expiry across reinstalls requires an online activation service or managed devices.
- This build is a **demo**: do not use real customer financial records.

## Build installable Android APK

Requires Node.js, pnpm and Expo/EAS access. The EAS `demo` build profile makes an installable Android APK.

```bash
cd ~/Development/shopledger-za-mobile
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

If you already have the demo branch locally, use `git switch demo/offline-7day && git pull origin demo/offline-7day` instead of the `--track` command.

APK signing / Expo project credentials may need initial configuration. **Expo JavaScript export is not an APK build**. No compiled installable APK should be claimed until the native build finishes.

The demo package ID is `com.shopledger.za.demo`, separate from the online app.

## Test checklist

1. Install on a new device or clear **only this demo app's** storage (doing so discards its local records and trial timestamp).
2. Open without internet. Verify there is no sample admin login and no sample products, customers or sales.
3. Create your store name and admin account; close/reopen and sign in again.
4. Add two products and one customer, edit them, and delete an unused product.
5. Cash sale → correct stock reduction and dashboard/report total.
6. Credit sale → customer balance increases; partial repayment decreases it once.
7. Void a sale → inventory, ledger and daily reports reflect the reversal.
8. Verify a customer with outstanding balance cannot be deleted. After settlement, deletion is allowed and preserves history.
9. Move a disposable test device's clock beyond day seven. The app should show the locked trial message and remain locked after moving the clock backward. Do not use a client device for clock-expiry tests.

## Attribution

Retained code derived from PocketPOS is MIT licensed. Preserve `LICENSE.md` as legally required; new branding, code and workflows do not remove the upstream notice.
