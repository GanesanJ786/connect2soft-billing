// Builds the signed release APK and the website files for it.
// Edit app-version.json first. Steps and rules: docs/ANDROID_RELEASE.md
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const SITE = 'https://connect2soft.com/app';
const root = join(import.meta.dirname, '..');
const env = { ...process.env, ANDROID_HOME: process.env.ANDROID_HOME ?? join(homedir(), 'Library/Android/sdk') };
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, env, stdio: 'inherit' });
const stop = (message) => {
  console.error(`\nSTOPPED: ${message}`);
  process.exit(1);
};
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));

const v = json(join(root, 'app-version.json'));
const code = (n) => Number.isSafeInteger(n) && n > 0;
if (!code(v.versionCode)) stop('versionCode must be a whole number above 0.');
if (!/^\d+\.\d+\.\d+$/.test(v.versionName)) stop('versionName must look like 1.2.3.');
if (!code(v.minSupportedVersionCode) || v.minSupportedVersionCode > v.versionCode) {
  stop('minSupportedVersionCode must be between 1 and versionCode.');
}
if (typeof v.forceUpdate !== 'boolean') stop('forceUpdate must be true or false.');

// A test address would send shops' data to the wrong place.
if (process.env.C2S_CLOUD_URL) stop('C2S_CLOUD_URL is only for tests. Close this terminal and open a new one.');
const cloudUrl = json(join(root, 'cloud.json')).url;
if (cloudUrl && !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(cloudUrl)) stop('cloud.json must hold the https address of the Supabase project, or nothing.');
if (!cloudUrl) stop('cloud.json has no address. Without it nobody can activate a licence.');
if (process.env.C2S_LICENCE_KEY) stop('C2S_LICENCE_KEY is only for tests. Close this terminal and open a new one.');
// With a wrong key every phone would refuse its licence.
const serverKey = await fetch(`${cloudUrl}/functions/v1/billing-licence`).then((r) => r.json()).then((a) => a.publicKey, () => null);
if (!serverKey) stop('The licence server does not answer. Check the internet, and that the Supabase project is not paused.');
if (serverKey !== json(join(root, 'cloud.json')).licenceKey) stop('licenceKey in cloud.json is not the key of the licence server.');

const siteDir = join(root, 'website/app');
const versionFile = join(siteDir, 'version.json');
if (existsSync(versionFile) && v.versionCode <= json(versionFile).latestVersionCode) {
  stop(`versionCode must be higher than the last release (${json(versionFile).latestVersionCode}). Phones ignore a rebuilt APK with the same number.`);
}
const signing = env.MUSE_SIGNING_PROPERTIES ?? join(homedir(), 'muse-billing-signing/keystore.properties');
if (!existsSync(signing)) stop(`Signing key not found at ${signing}. Restore it from backup. Do NOT create a new one.`);

run('npm', ['test']);
run('npm', ['run', 'build']);
run('npm', ['run', 'build:qr']);
run('npx', ['cap', 'sync', 'android']);
run('./gradlew', ['assembleRelease'], join(root, 'android'));
const built = join(root, 'android/app/build/outputs/apk/release/app-release.apk');

// Every APK must carry the one release key, or phones will refuse the update.
const tools = join(env.ANDROID_HOME, 'build-tools');
const newest = readdirSync(tools).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1);
const certs = execFileSync(join(tools, newest, 'apksigner'), ['verify', '--print-certs', built], { env, encoding: 'utf8' });
const expected = readFileSync(join(root, 'android/release-cert.sha256'), 'utf8').trim();
if (!certs.includes(`certificate SHA-256 digest: ${expected}`)) stop('The APK is not signed with the Connect2Soft release key.');
const badging = execFileSync(join(tools, newest, 'aapt2'), ['dump', 'badging', built], { env, encoding: 'utf8' });
if (!badging.includes(`versionCode='${v.versionCode}' versionName='${v.versionName}'`)) stop('The APK has the wrong version.');
if (badging.includes('application-debuggable')) stop('The APK is a debug build.');

const name = `connect2soft-billing-${v.versionName}.apk`;
mkdirSync(join(siteDir, 'downloads'), { recursive: true });
copyFileSync(built, join(siteDir, 'downloads', name));
writeFileSync(versionFile, `${JSON.stringify({
  latestVersionCode: v.versionCode,
  latestVersionName: v.versionName,
  apkUrl: `${SITE}/downloads/${name}`,
  forceUpdate: v.forceUpdate,
  releaseNotes: v.releaseNotes,
  minSupportedVersionCode: v.minSupportedVersionCode,
}, null, 2)}\n`);

console.log(`\nReady: ${v.versionName} (${v.versionCode}), signed with the release key.
Upload in this order:
  1. website/app/downloads/${name}
  2. website/app/index.html, qr.html and qr.js (if changed)
  3. website/app/version.json   <- last: phones see the update as soon as this is live`);
