# Android releases

Pilot shops install the APK from https://connect2soft.com/app/ and later versions update from inside the app.

## Every release

1. Edit `app-version.json`:
   - `versionCode`: raise by 1 every time. Phones compare only this number.
   - `versionName`: what people see, such as `1.1.0`.
   - `releaseNotes` in English, Hindi and Tamil.
   - `forceUpdate`: `true` makes every older version update. Normally `false`.
   - `minSupportedVersionCode`: versions below this must update. Normally unchanged.
2. Run `npm run release:android`. It runs the tests, builds and signs the APK, checks the key and version, and writes
   `website/app/downloads/connect2soft-billing-<version>.apk` and `website/app/version.json`.
3. Install the APK over the previous version on a real phone. Check that old bills, credit and prices are still there.
4. Upload to the `/app/` folder of the website, in this order: the APK, `index.html` if it changed, then `version.json` **last**.
   Shops are offered the update as soon as `version.json` is live.
5. Keep every released APK. Never replace an APK that is already published; release a new version instead.

To stop offering a bad release, put the previous `version.json` back. Shops that already updated need a new, higher version:
Android does not install older versions over newer ones.

Website requirements: HTTPS, and `.apk` served as `application/vnd.android.package-archive`. Do not cache `version.json`.

## Signing key

One key signs every APK. **If it is lost, no installed shop can ever be updated**: they would have to uninstall, which deletes
their data. If it leaks, someone else could make fake updates.

- Location: `~/muse-billing-signing/`, outside this project. It holds `muse-billing-release.p12` (the key) and
  `keystore.properties` (its password).
- To use another folder, set `MUSE_SIGNING_PROPERTIES` to the full path of `keystore.properties`.
- `android/release-cert.sha256` is the key's public fingerprint. It is safe to commit; the release script uses it to refuse any other key.

### Backup: do this before giving the APK to any shop

Keep both files in at least two places besides this Mac:

1. An encrypted USB drive, stored away from the office computer.
2. A password manager that accepts file attachments (such as Bitwarden or 1Password), ideally shared with one trusted partner.

Never send them by WhatsApp or email, and never put them in GitHub, on the website or in an ordinary shared Drive folder.
Test the backup once: copy it to a temporary folder and run

    keytool -list -keystore muse-billing-release.p12

On a new computer, restore the folder to the same location. Never generate a replacement key.

## Database changes

Add a new entry at the end of `MIGRATIONS` in `src/db/schema.ts`. Never edit or reorder an entry that has shipped.
Each entry runs once, in a transaction, on the first launch after the update; if it fails, the old data stays as it was.
Never drop a table or column that holds shop data. Add new tables to `BACKUP_TABLES` in the same file. Repeat the old-to-new test in step 3 for every migration.

## How the app checks

At each launch the app reads `version.json` in the background. Offline, or if the file is missing or broken, billing carries on
with no message. The popup waits until the current bill is finished. An update is required only when a newer version exists,
so a wrong `minSupportedVersionCode` cannot lock shops out.
