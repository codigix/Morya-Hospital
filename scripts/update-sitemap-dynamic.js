// Adds every blog from data/blogs.json that is missing from sitemap.xml, at /<slug>.html.
// Existing entries are never changed or reordered; only new <url> blocks are appended.
// Usage: node scripts/update-sitemap-dynamic.js          (one-off; also runs automatically, see below)
//        node scripts/update-sitemap-dynamic.js --watch  (re-run whenever blogs.json changes)
// Automatic: `npm run dev` runs it on start and whenever blogs.json changes, and the git pre-commit hook runs it too.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SITEMAP = path.join(ROOT, 'sitemap.xml');
const BLOGS = path.join(ROOT, 'data', 'blogs.json');
const BASE = 'https://morayamultispecialitycharitablehospital.com';

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// blogs.json uses dd/mm/yyyy; return ISO or null
function toIso(d) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(d || '');
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}T00:00:00+00:00`;
  const t = Date.parse(d);
  return isNaN(t) ? null : new Date(t).toISOString();
}

function entry(loc, lastmod, priority) {
  return `<url>\n  <loc>${esc(loc)}</loc>\n  <lastmod>${lastmod}</lastmod>\n  <priority>${priority}</priority>\n</url>`;
}

function build() {
  const blogs = JSON.parse(fs.readFileSync(BLOGS, 'utf8'));
  const xml = fs.readFileSync(SITEMAP, 'utf8');

  // slugs already listed (any address style that ends in /<slug>.html, or /blog/<slug>)
  const listed = new Set();
  for (const m of xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)) {
    const s = /\/([^\/]+?)(?:\.html)*\/?$/.exec(m[1]);
    if (s) listed.add(decodeURIComponent(s[1]).toLowerCase());
  }

  const fresh = [];
  const seen = new Set();

  // services from data/services.json
  let services = [];
  try { services = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'services.json'), 'utf8')); } catch (e) {}
  for (const sv of services) {
    const slug = String(sv.slug || '').trim().replace(/\.html$/, '');
    const key = slug.toLowerCase();
    if (!slug || seen.has(key) || listed.has(key)) continue;
    seen.add(key);
    fresh.push(entry(`${BASE}/${encodeURIComponent(slug)}.html`, new Date().toISOString(), '0.80'));
  }

  // new top-level pages (*.html in the project root)
  const SKIP = new Set(['blog-details', 'service-details', 'contact_updated', 'sitemap', 'index']);
  for (const f of fs.readdirSync(ROOT)) {
    if (!/\.html$/i.test(f)) continue;
    const slug = f.replace(/\.html$/i, '');
    const key = slug.toLowerCase();
    if (SKIP.has(key) || /^google[0-9a-f]+$/i.test(key) || seen.has(key) || listed.has(key)) continue;
    seen.add(key);
    fresh.push(entry(`${BASE}/${encodeURIComponent(slug)}.html`, fs.statSync(path.join(ROOT, f)).mtime.toISOString(), '0.64'));
  }

  for (const b of blogs) {
    const slug = String(b.slug || b.id || '').trim().replace(/\.html$/, '');
    const key = slug.toLowerCase();
    if (!slug || seen.has(key) || listed.has(key)) continue;
    seen.add(key);
    fresh.push(entry(`${BASE}/${encodeURIComponent(slug)}.html`, b.lastmod || toIso(b.date) || new Date().toISOString(), '0.64'));
  }

  if (!fresh.length) { console.log('sitemap.xml unchanged: every page is already listed'); return 0; }
  const next = xml.replace(/\s*<\/urlset>\s*$/, '\n' + fresh.join('\n') + '\n</urlset>');
  if (next === xml) throw new Error('could not find </urlset> in sitemap.xml');
  fs.writeFileSync(SITEMAP, next, 'utf8');
  console.log(`sitemap.xml: added ${fresh.length} new page(s)`);
  return fresh.length;
}

module.exports = { build, BLOGS };

if (require.main === module) {
  build();
  if (process.argv.includes('--watch')) {
    let timer;
    fs.watch(BLOGS, () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try { build(); } catch (e) { console.error('Sitemap update failed:', e.message); }
      }, 300);
    });
    console.log('Watching data/blogs.json ...');
  }
}
