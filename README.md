# Connect2Soft

Offline billing app for small shops (first pilot: a vegetable shop). React + TypeScript + Capacitor 8, SQLite on the phone.
UI in English, Hindi and Tamil.

## Commands

| | |
|---|---|
| `npm install` | once, after cloning |
| `npm test` | unit and database tests (real SQLite, in memory) |
| `npm run dev` | run in a browser; data is kept in IndexedDB, for development only |
| `npm run android` | build, sync and run on a connected phone or emulator |
| `npm run release:android` | build the signed APK and website files, see [docs/ANDROID_RELEASE.md](docs/ANDROID_RELEASE.md) |
| `npm run ios` | build, sync and run on a simulator or iPhone |
| `npm run open:android` / `open:ios` | open Android Studio / Xcode |

After any change under `src/`, run `npm run sync` before building from Android Studio or Xcode.

- **Android:** JDK 21, Android SDK platform 36, `ANDROID_HOME` set. On the phone, enable USB debugging.
- **iPhone:** Xcode and CocoaPods. Open `ios/App/App.xcworkspace` (not `.xcodeproj`), choose your team under
  Signing & Capabilities, then Run.

Pilot: [phone checklist](docs/PILOT_TEST.md) and [feedback log](docs/PILOT_FEEDBACK.md). `npm run check:key` checks a signing key
backup; `npm run check:website` checks the live download.

## Layout

- `src/domain`: money, customer identity and date rules. No I/O.
- `src/db`: `schema.ts` (append-only migrations), `database.ts` (transactions), `repository.ts` (all SQL), drivers for phone and browser.
- `src/printer`: `receipt.ts` lays out the bill; `printer.ts` has the `Printer` interface and the mock.
- `src/update`: update check and popup. The Android download/install code is `UpdaterPlugin.java`.
- `website/app`: download page and `version.json` for connect2soft.com/app.
- `src/screens`, `src/ui`, `src/i18n`, `src/data`: screens, shared UI, translations, sample vegetables.

## Rules

- Money is integer paise; quantity is integer thousandths (1000 = 1 kg or 1 piece). No rupee floats.
- A customer's due is always calculated from bills and credit payments, never stored.
- Bills keep a copy of item name, price and cost, so later edits do not change old bills.
- Identifying a customer is optional, except for credit. Bills go to WhatsApp only after the customer agrees.
- A customer QR contains only the random 12-character `customer_code`: no name, phone or balance.
- Backups contain every shop table but never the owner PIN. A new table must be added to `BACKUP_TABLES`.
- Bills are cancelled (`status = 'void'`), never deleted.
- Cloud copy (Android, optional): a shop joins with a one-time code. Triggers then note changed rows in `sync_queue`, and `CloudSync.java` sends them at about 7:00 pm and 11:55 pm. Only the fields in `public/sync-spec.json` are sent: never a customer's name, phone or code. Any new table or column must be decided there and in the server's copy.
- **Sign-up, trial and licence** (1.5.0): `src/licence/policy.ts` holds every rule, `Licence.java` the facts and keys. The licence belongs to the phone, never to the shop's data or a backup. It is checked only when a new bill is started, so a started bill can always be saved. iOS needs its own version of the `Licence` plugin.
- `cloud.json` holds the server's address and `licenceKey`, the public half of the key that signs licences. The server side is in the private website repository, folder `supabase`.
