import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractTopicsFromSource, INDEXNOW_KEY } from './generate-seo.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');

const failures = [];
const warnings = [];

const check = (cond, msg) => {
  if (!cond) failures.push(msg);
};
const warn = (cond, msg) => {
  if (!cond) warnings.push(msg);
};

// 1. Check robots.txt
const robots = fs.readFileSync(path.join(PUBLIC_DIR, 'robots.txt'), 'utf8');
check(robots.includes('Sitemap: https://nephroconsultation.com/sitemap.xml'), 'robots.txt missing canonical Sitemap URL');
check(!/Disallow:\s*\/booking\b/i.test(robots), 'robots.txt must NOT disallow /booking');
check(robots.includes('Allow: /conditions/'), 'robots.txt missing Allow: /conditions/');

// 2. Check sitemap.xml covers all SEO topics + core pages
const sitemap = fs.readFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), 'utf8');
const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
const topics = extractTopicsFromSource();
check(locs.includes('https://nephroconsultation.com/'), 'sitemap.xml missing homepage');
check(locs.includes('https://nephroconsultation.com/booking'), 'sitemap.xml missing /booking');
for (const t of topics) {
  check(locs.includes(`https://nephroconsultation.com${t.path}`), `sitemap.xml missing topic ${t.path}`);
  warn(t.metaTitle.length <= 78, `Long metaTitle (${t.metaTitle.length} chars) on ${t.path}`);
  warn(t.metaDescription.length <= 175, `Long metaDescription (${t.metaDescription.length} chars) on ${t.path}`);
}

// 3. Check rss.xml & IndexNow verification file
const rssPath = path.join(PUBLIC_DIR, 'rss.xml');
check(fs.existsSync(rssPath) && fs.readFileSync(rssPath, 'utf8').includes('<rss'), 'public/rss.xml missing or invalid');
const keyFile = path.join(PUBLIC_DIR, `${INDEXNOW_KEY}.txt`);
check(fs.existsSync(keyFile) && fs.readFileSync(keyFile, 'utf8').trim() === INDEXNOW_KEY, 'IndexNow key file missing or mismatched');

// 4. Validate index.html JSON-LD schema
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
check(Boolean(ldMatch), 'index.html missing JSON-LD script');
if (ldMatch) {
  const graph = JSON.parse(ldMatch[1])['@graph'] || [];
  const types = graph.flatMap((n) => (Array.isArray(n['@type']) ? n['@type'] : [n['@type']]));
  for (const required of ['MedicalClinic', 'Physician', 'WebSite', 'FAQPage']) {
    check(types.includes(required), `index.html JSON-LD missing @type ${required}`);
  }
}

// 5. Verify zero split www.nephroconsultation.com canonical links in src/ or public/
for (const file of ['src/utils/seoConfigs.ts', 'src/components/SEOHead.tsx', 'public/sitemap.xml', 'public/robots.txt', 'index.html']) {
  const content = fs.readFileSync(path.join(ROOT, file), 'utf8');
  check(!content.includes('www.nephroconsultation.com'), `Found non-canonical www.nephroconsultation.com reference in ${file}`);
}

if (warnings.length) {
  console.log('SEO Warnings:');
  warnings.forEach((w) => console.log('  -', w));
}

if (failures.length) {
  console.error('SEO Audit FAILED:');
  failures.forEach((f) => console.error('  x', f));
  process.exit(1);
}

console.log(`SEO Audit PASSED: ${locs.length} sitemap URLs, ${topics.length} keyword guides, valid MedicalClinic/Physician/FAQPage JSON-LD, zero www splits.`);
