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
   On Android 9 and 10, versions before 1.1.2 say "The update file is wrong" when updating. Install the newest APK once by hand
   from https://connect2soft.com/app/ over the old app. Do not uninstall: that deletes the shop's data.
   If the updater itself changed, also test it on Android 10.
4. Upload to the `/app/` folder of the website, in this order: the APK, `index.html` if it changed, then `version.json` **last**.
   Shops are offered the update as soon as `version.json` is live.
5. Keep every released APK. Never replace an APK that is already published; release a new version instead.

To stop offering a bad release, put the previous `version.json` back. Shops that already updated need a new, higher version:
Android does not install older versions over newer ones.

### Publishing to connect2soft.com

The site is a Cloudflare Pages project deployed from the `connect2soft_web_site` folder. The app's files live in its `public/app/`
folder, so every later website deploy keeps them online. **Never delete that folder: installed apps check it for updates.**

1. Commit the app changes, then run `npm run publish:website`. It saves the release to GitHub, publishes it and runs
   `npm run check:website`, which must say **All good**. It stops, changing nothing online, if anything is uncommitted or out of date.
2. To publish by hand instead: copy the files from `website/app/` into `public/app/`, then in the website folder run
   `npm run build` and `npx wrangler pages deploy ./dist --project-name connect2soft --branch main`.

### What is backed up, and where

| What | Where | How |
|---|---|---|
| App code of every release | GitHub `connect2soft-billing`, tags `v1.0.0`, `v1.1.0`, … | automatic with `publish:website` |
| Every released APK, download page, `version.json` | private GitHub `connect2soft_web_site`, `public/app/` | automatic with `publish:website` |
| **Signing key and password** | **two safe places of your own** | **by hand**, see below. Never GitHub |
| Each shop's bills and credit | the shop owner's Google Drive or email | the owner, every evening, in Settings |

To see or rebuild an old release: `git checkout v1.1.0`, and `git checkout main` to return.

Website requirements: HTTPS, and `.apk` served as `application/vnd.android.package-archive`. Do not cache `version.json`.

## Signing key

One key signs every APK. **If it is lost, no installed shop can ever be updated**: they would have to uninstall, which deletes
their data. If it leaks, someone else could make fake updates.

- Location: `~/muse-billing-signing/`, outside this project. It holds `muse-billing-release.p12` (the key) and
  `keystore.properties` (its password).
- To use another folder, set `MUSE_SIGNING_PROPERTIES` to the full path of `keystore.properties`.
- `android/release-cert.sha256` is the key's public fingerprint. It is safe to commit; the release script uses it to refuse any other key.

### Backup: do this before giving the APK to any shop

1. In Finder press Cmd+Shift+H to open your home folder and find `muse-billing-signing`. It must hold **both** files:
   `muse-billing-release.p12` and `keystore.properties`.
2. First copy: an encrypted USB drive (Disk Utility > Erase > format "APFS (Encrypted)"; erasing deletes what is on the drive).
   Copy the whole folder to it and keep the drive away from this Mac.
3. Second copy: a password manager that accepts files, such as Bitwarden or 1Password. Attach both files to one entry.
4. Check each copy. For the USB drive: `npm run check:key -- "/Volumes/<drive name>/muse-billing-signing"`. For the password
   manager: download both files to a temporary folder, check that folder, then delete it. Each must say **OK**.

Never send the files by WhatsApp or email, and never put them in GitHub, on the website or in an ordinary shared Drive folder.
`npm run check:key` checks the original on this Mac. It never prints the password.

On a new computer, restore the folder to the same location. Never generate a replacement key.

## Database changes

Add a new entry at the end of `MIGRATIONS` in `src/db/schema.ts`. Never edit or reorder an entry that has shipped.
Each entry runs once, in a transaction, on the first launch after the update; if it fails, the old data stays as it was.
Never drop a table or column that holds shop data. Add new tables to `BACKUP_TABLES` in the same file. Repeat the old-to-new test in step 3 for every migration.

## How the app checks

At each launch the app reads `version.json` in the background. Offline, or if the file is missing or broken, billing carries on
with no message. The popup waits until the current bill is finished. An update is required only when a newer version exists,
so a wrong `minSupportedVersionCode` cannot lock shops out.
