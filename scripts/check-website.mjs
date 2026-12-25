// Checks the live download page and update file:  npm run check:website
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SITE = 'https://connect2soft.com/app';
let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'OK    ' : 'FAILED'} ${name}${detail ? `: ${detail}` : ''}`);
};
const siteDir = join(import.meta.dirname, '../website/app');

const page = await fetch(`${SITE}/`);
check('Download page opens over HTTPS', page.ok && (await page.text()).includes('Connect2Soft'), `HTTP ${page.status}`);
const http = await fetch('http://connect2soft.com/app/', { redirect: 'manual' });
check('Plain http is sent to https', (http.headers.get('location') ?? '').startsWith('https://'), http.headers.get('location') ?? `HTTP ${http.status}`);

const qr = await fetch(`${SITE}/qr`);
const qrScript = await fetch(`${SITE}/qr.js`);
check('Customer QR page opens', qr.ok && (await qr.text()).includes('id="qr"') && qrScript.ok && (await qrScript.text()) === readFileSync(join(siteDir, 'qr.js'), 'utf8'), `HTTP ${qr.status}`);

const res = await fetch(`${SITE}/version.json?t=${Date.now()}`);
const live = await res.json().catch(() => null);
check('version.json is readable', res.ok && Number.isInteger(live?.latestVersionCode), live ? `latestVersionCode ${live.latestVersionCode} (${live.latestVersionName})` : `HTTP ${res.status}`);
check('version.json is not cached', /no-store/.test(res.headers.get('cache-control') ?? ''), res.headers.get('cache-control') ?? 'no header');
const prepared = JSON.parse(readFileSync(join(siteDir, 'version.json'), 'utf8'));
const same = prepared.latestVersionCode === live?.latestVersionCode;
console.log(`${same ? 'OK    ' : 'NOTE  '} Prepared on this computer: ${prepared.latestVersionCode} (${prepared.latestVersionName})${same ? '' : ', not published'}`);

if (live) {
  const apk = await fetch(live.apkUrl);
  const bytes = Buffer.from(await apk.arrayBuffer());
  check('APK downloads', apk.ok && bytes.subarray(0, 2).toString() === 'PK', `HTTP ${apk.status}, ${(bytes.length / 1e6).toFixed(1)} MB`);
  check('APK has the Android file type', apk.headers.get('content-type') === 'application/vnd.android.package-archive', apk.headers.get('content-type') ?? '');
  const local = join(siteDir, 'downloads', live.apkUrl.split('/').pop());
  const hash = (b) => createHash('sha256').update(b).digest('hex');
  if (existsSync(local)) check('APK is identical to the one on this computer', hash(bytes) === hash(readFileSync(local)));
}
console.log(failed ? `\n${failed} problem(s)` : '\nAll good');
process.exit(failed ? 1 : 0);
