// Proves that a copy of the signing key is complete and is the right key.
//   npm run check:key                      the key on this computer
//   npm run check:key -- /Volumes/USB/...  a backup copy
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const folder = process.argv[2] ?? join(homedir(), 'muse-billing-signing');
const stop = (message) => {
  console.error(`NOT OK: ${message}`);
  process.exit(1);
};
const file = join(folder, 'keystore.properties');
if (!existsSync(file)) stop(`keystore.properties (the password) is missing in ${folder}`);
const p = Object.fromEntries(readFileSync(file, 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const store = join(folder, p.storeFile ?? '');
if (!p.storeFile || !existsSync(store)) stop(`the key file ${p.storeFile ?? ''} is missing in ${folder}`);

const keytool = (args) => execFileSync('keytool', [...args, '-keystore', store, '-storepass:env', 'KS_PW'], { env: { ...process.env, KS_PW: p.storePassword }, stdio: ['ignore', 'pipe', 'ignore'] });
let cert;
try {
  if (!keytool(['-list', '-alias', p.keyAlias]).toString().includes('PrivateKeyEntry')) stop('the file does not hold the private key');
  cert = keytool(['-exportcert', '-alias', p.keyAlias]);
} catch {
  stop('the key file is damaged or the password does not open it');
}
const expected = readFileSync(join(import.meta.dirname, '../android/release-cert.sha256'), 'utf8').trim();
if (createHash('sha256').update(cert).digest('hex') !== expected) stop('this is a different key. Installed shops could not be updated with it.');
console.log(`OK: ${folder} holds the Connect2Soft release key, and its password opens it.`);
