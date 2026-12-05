const HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex'
};
const CODE = /\.(m?js|css|json|map|txt|md|jsonc|toml)$/i;
const PAGE_DEST = ['document', 'iframe', 'frame', 'embed', 'object', 'fencedframe'];
function hidden(request, url) {
  if (url.pathname === '/robots.txt' || url.pathname === '/sit/sitemap.xml' || url.pathname === '/sitemap.xml') return false;
  if (/^\/(functions|_headers|wrangler\.jsonc)/i.test(url.pathname)) return true;
  if (!CODE.test(url.pathname)) return false;
  const dest = request.headers.get('Sec-Fetch-Dest') || '';
  const mode = request.headers.get('Sec-Fetch-Mode') || '';
  const site = request.headers.get('Sec-Fetch-Site') || '';
  if (mode === 'navigate' || PAGE_DEST.includes(dest)) return true;
  return !!site && site !== 'same-origin' && site !== 'none';
}
async function missing(request, env, url) {
  const page = await env.ASSETS.fetch(new Request(new URL('/404/404.html', url), { method: 'GET' }));
  const accept = request.headers.get('Accept') || '';
  if (!page.ok || (!accept.includes('text/html') && request.headers.get('Sec-Fetch-Mode') !== 'navigate')) return new Response(null, { status: 404, headers: HEADERS });
  return new Response(request.method === 'HEAD' ? null : page.body, { status: 404, headers: HEADERS });
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    if (url.pathname === '/' || url.pathname === '') return env.ASSETS.fetch(new Request(new URL('/index.html', url), request));
    if (hidden(request, url)) return missing(request, env, url);
    if (url.pathname.endsWith('/')) {
      const index = await env.ASSETS.fetch(new Request(new URL(url.pathname + 'index.html', url), { method: 'GET' }));
      if (index.ok) return Response.redirect(new URL(url.pathname + 'index.html' + url.search, url).href, 302);
    }
    const asset = await env.ASSETS.fetch(request);
    if (asset.status !== 404) {
      if (!CODE.test(url.pathname) || url.pathname.startsWith('/scan/')) return asset;
      const out = new Response(asset.body, asset);
      out.headers.set('Cache-Control', url.pathname === '/sw.js' ? 'no-cache' : 'public, max-age=600');
      out.headers.set('X-Content-Type-Options', 'nosniff');
      out.headers.set('X-Robots-Tag', 'noindex');
      return out;
    }
    return missing(request, env, url);
  }
};
