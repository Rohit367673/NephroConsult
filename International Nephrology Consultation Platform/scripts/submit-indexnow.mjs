import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INDEXNOW_KEY } from './generate-seo.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SITEMAP_PATH = path.join(ROOT, 'public/sitemap.xml');

const dryRun = process.argv.includes('--dry-run');

async function main() {
  const sitemap = fs.readFileSync(SITEMAP_PATH, 'utf8');
  const urlList = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  const payload = {
    host: 'nephroconsultation.com',
    key: INDEXNOW_KEY,
    keyLocation: `https://nephroconsultation.com/${INDEXNOW_KEY}.txt`,
    urlList,
  };

  if (dryRun) {
    console.log('IndexNow dry-run payload:', JSON.stringify({ ...payload, urlCount: urlList.length }, null, 2));
    return;
  }

  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });
  const text = await res.text().catch(() => '');
  console.log(`IndexNow response: HTTP ${res.status} (${urlList.length} URLs submitted) ${text}`);
  if (!res.ok && res.status !== 202) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('IndexNow submission error:', err.message);
  process.exit(1);
});
