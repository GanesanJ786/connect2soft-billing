// Saves the prepared release to GitHub, puts it live on connect2soft.com, and checks it.
//   npm run release:android, commit, then: npm run publish:website
// Saved every time: the code as tag v<version> here, and the APK in the private website repository.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const site = process.env.C2S_SITE_DIR ?? join(homedir(), 'Documents/Connect2Soft/connect2soft_web_site');
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trimEnd();
const stop = (message) => {
  console.error(`\nSTOPPED: ${message}`);
  process.exit(1);
};

const from = join(root, 'website/app');
const info = JSON.parse(readFileSync(join(from, 'version.json'), 'utf8'));
const planned = JSON.parse(readFileSync(join(root, 'app-version.json'), 'utf8'));
const apk = info.apkUrl.split('/').pop();
const tag = `v${info.latestVersionName}`;
if (info.latestVersionCode !== planned.versionCode) stop('Run "npm run release:android" first.');
if (!existsSync(join(from, 'downloads', apk))) stop(`${apk} is missing.`);
if (!existsSync(join(site, 'wrangler.toml'))) stop(`Website folder not found at ${site}. Set C2S_SITE_DIR.`);

// Never publish over, or commit, work that is not part of this release.
if (git(root, 'status', '--porcelain')) stop('Commit the app changes first, so that the released code is saved.');
const other = git(site, 'status', '--porcelain').split('\n').filter((l) => l && !/^.{3}public\/(app\/|_headers$)/.test(l));
if (other.length) stop(`The website folder has other unfinished changes:\n${other.join('\n')}`);
for (const dir of [root, site]) {
  if (git(dir, 'branch', '--show-current') !== 'main') stop(`${dir} is not on the main branch.`);
  git(dir, 'fetch', '-q', '--tags', 'origin');
  if (git(dir, 'rev-list', '--count', 'HEAD..origin/main') !== '0') stop(`${dir} is behind GitHub. Pull first.`);
}

// A published APK never changes: phones that already have it would be left behind.
const target = join(site, 'public/app');
mkdirSync(join(target, 'downloads'), { recursive: true });
const published = join(target, 'downloads', apk);
if (existsSync(published) && !readFileSync(published).equals(readFileSync(join(from, 'downloads', apk)))) {
  stop(`${apk} was already published with different contents. Release a higher version.`);
}
copyFileSync(join(from, 'downloads', apk), published);
// Versions before 1.5.0 have no licence, so only the newest APK is offered. Older ones stay in the website's Git history.
for (const f of readdirSync(join(target, 'downloads'))) if (/^connect2soft-billing-.*\.apk$/.test(f) && f !== apk) rmSync(join(target, 'downloads', f));
for (const f of ['index.html', 'qr.html', 'qr.js', 'logo.svg', 'version.json']) copyFileSync(join(from, f), join(target, f));

console.log('\n1/3 Saving to GitHub');
if (!git(root, 'tag', '--list', tag)) git(root, 'tag', '-a', tag, '-m', `Connect2Soft Billing ${tag}`);
run('git', ['push', 'origin', 'main', tag], root);
git(site, 'add', 'public/app', 'public/_headers');
if (git(site, 'diff', '--cached', '--name-only')) run('git', ['commit', '-q', '-m', `Billing app ${tag}: download page, APK and update file`], site);
run('git', ['push', 'origin', 'main'], site);

console.log('\n2/3 Publishing');
run('npm', ['run', 'build'], site);
run('npx', ['wrangler', 'pages', 'deploy', './dist', '--project-name', 'connect2soft', '--branch', 'main'], site);

console.log('\n3/3 Checking the live site');
for (let i = 0; i < 20; i++) {
  const live = await fetch(`${info.apkUrl.split('/downloads/')[0]}/version.json?t=${Date.now()}`).then((r) => r.json()).catch(() => null);
  if (live?.latestVersionCode === info.latestVersionCode) break;
  await new Promise((r) => setTimeout(r, 3000));
}
await new Promise((r) => setTimeout(r, 15_000));
run('node', [join(root, 'scripts/check-website.mjs')], root);
