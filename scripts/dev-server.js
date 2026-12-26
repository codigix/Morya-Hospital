// Local dev server with the same URL rewrites as web.config (Live Server cannot rewrite URLs).
// Usage: npm run dev   ->  http://localhost:5510/
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const port = process.env.PORT || 5510;

// keep sitemap.xml in step with data/blogs.json while developing (adds new blogs only)
{
  const sitemap = require('./update-sitemap-dynamic');
  const sync = () => { try { sitemap.build(); } catch (e) { console.error('Sitemap update failed:', e.message); } };
  sync();
  let timer;
  fs.watch(sitemap.BLOGS, () => { clearTimeout(timer); timer = setTimeout(sync, 300); });
}
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.pdf': 'application/pdf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.xml': 'application/xml', '.txt': 'text/plain'
};

function slugs() {
  try { return JSON.parse(fs.readFileSync(path.join(root, 'data/services.json'), 'utf8')).map(s => s.slug); }
  catch (e) { return []; }
}

function blogSlugs() {
  try { return JSON.parse(fs.readFileSync(path.join(root, 'data/blogs.json'), 'utf8')).map(b => String(b.slug || b.id).toLowerCase()); }
  catch (e) { return []; }
}

http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  let file = path.join(root, p);
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }

  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    const m = p.match(/^\/([^\/]+)\.html$/);
    if (m && slugs().includes(m[1])) file = path.join(root, 'service-details.html');
    else if (m && blogSlugs().includes(m[1].toLowerCase())) file = path.join(root, 'blog-details.html');
    else if (/^\/blog\.html\/[^\/]+\.html$/.test(p)) file = path.join(root, 'blog-details.html');
    else { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Cannot GET ' + p); }
  }
  if (path.basename(file) === 'blog-details.html' || path.basename(file) === 'service-details.html') {
    // same as slug-router.aspx on the live server: put the real page URL in canonical / og:url
    const m = p.match(/^\/([^\/]+)\.html$/);
    let html = fs.readFileSync(file, 'utf8');
    const origin = 'http://' + (req.headers.host || 'localhost');
    const real = m && origin + '/' + m[1] + '.html';
    if (m && path.basename(file) === 'service-details.html' && m[1] !== 'service-details') html = html.replace('id="metaCanonical" href=""', 'id="metaCanonical" href="' + real + '"').replace('id="ogUrl" content=""', 'id="ogUrl" content="' + real + '"');
    else if (m && m[1] !== 'blog-details' && m[1] !== 'service-details') html = html.split('https://morayamultispecialitycharitablehospital.com/blog-details.html').join(real);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(html);
  }
  res.writeHead(200, { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(port, () => console.log('Dev server: http://localhost:' + port));
