import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const SITE_URL = 'https://nephroconsultation.com';
export const INDEXNOW_KEY = 'b8e4c92a7f134d5b9a6e10c3d2f84a19';

const CORE_ROUTES = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/booking', changefreq: 'weekly', priority: '0.95' },
  { path: '/about', changefreq: 'monthly', priority: '0.85' },
  { path: '/ai-doctor', changefreq: 'weekly', priority: '0.80' },
  { path: '/contact', changefreq: 'monthly', priority: '0.70' },
  { path: '/terms', changefreq: 'yearly', priority: '0.30' },
  { path: '/cookies', changefreq: 'yearly', priority: '0.30' },
];

export function extractTopicsFromSource() {
  const src = fs.readFileSync(path.join(ROOT, 'src/data/seoTopics.ts'), 'utf8');
  const topics = [];
  const blockRe = /\{\s*slug:\s*'([^']+)'[\s\S]*?path:\s*'([^']+)'[\s\S]*?category:\s*'([^']+)'[\s\S]*?title:\s*'([^']+)'[\s\S]*?metaTitle:\s*'([^']+)'[\s\S]*?metaDescription:\s*'([^']+)'[\s\S]*?priority:\s*'([^']+)'/g;
  let match;
  while ((match = blockRe.exec(src)) !== null) {
    topics.push({
      slug: match[1],
      path: match[2],
      category: match[3],
      title: match[4],
      metaTitle: match[5],
      metaDescription: match[6],
      priority: match[7],
      changefreq: 'weekly',
    });
  }
  return topics;
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function main() {
  const topics = extractTopicsFromSource();
  if (topics.length === 0) {
    throw new Error('No SEO topics extracted from src/data/seoTopics.ts');
  }

  const today = new Date().toISOString().slice(0, 10);
  const allUrls = [...CORE_ROUTES, ...topics];

  // 1. Generate public/sitemap.xml
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls
  .map(
    (u) => `  <url>
    <loc>${SITE_URL}${u.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemapXml, 'utf8');

  // 2. Generate public/rss.xml for content syndication & citation discovery
  const rssItems = topics
    .map(
      (t) => `    <item>
      <title>${escapeXml(t.title)}</title>
      <link>${SITE_URL}${t.path}</link>
      <guid isPermaLink="true">${SITE_URL}${t.path}</guid>
      <description>${escapeXml(t.metaDescription)}</description>
      <category>${escapeXml(t.category)}</category>
    </item>`
    )
    .join('\n');

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>NephroConsult Kidney Health &amp; Specialist Guides</title>
    <link>${SITE_URL}/</link>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
    <description>Online nephrology consultations, lab report evaluation guides, and kidney health resources by Dr. Ilango S. Prakasam (MBBS, MD, DM Nephrology).</description>
    <language>en-us</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${rssItems}
  </channel>
</rss>
`;
  fs.writeFileSync(path.join(PUBLIC_DIR, 'rss.xml'), rssXml, 'utf8');

  // 3. Ensure IndexNow verification key file exists
  fs.writeFileSync(path.join(PUBLIC_DIR, `${INDEXNOW_KEY}.txt`), `${INDEXNOW_KEY}\n`, 'utf8');

  // 4. Write clean robots.txt
  const robotsTxt = `# Robots.txt for NephroConsult (Auto-verified by scripts/generate-seo.mjs)

User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml

# Block private dashboards & backend API routes
Disallow: /admin/
Disallow: /api/
Disallow: /doctor/dashboard
Disallow: /patient/dashboard
Disallow: /doctor-chat
Disallow: /profile
Disallow: /debug

# Allow all public consultation, condition & service guides
Allow: /
Allow: /about
Allow: /booking
Allow: /ai-doctor
Allow: /conditions/
Allow: /services/
Allow: /symptoms
Allow: /faq
Allow: /contact
Allow: /terms
Allow: /cookies

Crawl-delay: 1
`;
  fs.writeFileSync(path.join(PUBLIC_DIR, 'robots.txt'), robotsTxt, 'utf8');

  console.log(`SEO assets synced: ${allUrls.length} URLs in sitemap.xml, ${topics.length} items in rss.xml, IndexNow key ready.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
