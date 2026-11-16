# ShopLedger ZA — Mobile POS

React Native + Expo / SQLite offline-first point-of-sale application for one South African shop, for Android phone and tablet.

## Upstream attribution
Adapted from [PocketPOS](https://github.com/harshithasompura/pocket-pos) by Harshitha Sompura (MIT License, 2026). Original copyright and permission notice retained in LICENSE.md.

## Current implementation
- Local products, stock adjustments, cart checkout, bill history, voids, receipts and local analytics.
- Transactional SQLite sales, inventory movements and a pending sync outbox.
- ZAR display and cents-based calculations; EFT label and VAT number field.
- Receipt sharing and local backup based on upstream implementation.

## Not production ready
- Backend upload worker is not yet wired from the app to the API.
- Customer credit UI, repayment logic, VAT-compliant tax invoicing, device/user authentication, encrypted storage, cloud backups and automated email reports still need implementing.
- Tablet navigation exists, but true split-panel checkout has not been completed.
- Do not use real customer data. The inherited tax calculation is generic and NOT a compliant South African VAT module.

## Setup
Node.js 22+, pnpm 10+, Android Studio or Android test device.
Run `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, `pnpm lint`, then `pnpm start`.
The imported app is on Expo SDK 57 pending a verified framework upgrade.

## Sister repository
https://github.com/sad1kul/shopledger-za-api

## Data migration warning
This fork changes upstream INR paise to ZAR cents and uses a fresh local database. Do not restore upstream PocketPOS backups without an explicit migration.
