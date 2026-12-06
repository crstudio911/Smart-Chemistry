const HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex'
};
const CODE = /\.(m?js|css|json|map|txt|md|jsonc|toml|env|git|bak|sql|log|ini|pem|key|crt|sh)$/i;
const INTERNAL = /^\/(\.env|\.git|\.wrangler|\.vscode|\.DS_Store|functions|_headers|wrangler\.(jsonc|toml)|package(-lock)?\.json)/i;
const PAGE_DEST = ['document', 'iframe', 'frame', 'embed', 'object', 'fencedframe'];

function isHiddenRequest(request, url) {
  if (url.pathname === '/robots.txt' || url.pathname === '/sit/sitemap.xml') return false;
  if (INTERNAL.test(url.pathname)) return true;
  if (!CODE.test(url.pathname)) return false;
  const dest = request.headers.get('Sec-Fetch-Dest') || '';
  const mode = request.headers.get('Sec-Fetch-Mode') || '';
  const site = request.headers.get('Sec-Fetch-Site') || '';
  const accept = request.headers.get('Accept') || '';
  if (mode === 'navigate' || PAGE_DEST.includes(dest)) return true;
  if (site && site !== 'same-origin' && site !== 'none') return true;
  if (accept.includes('text/html') && dest !== 'script' && dest !== 'style' && dest !== 'serviceworker' && dest !== 'worker') return true;
  return false;
}

async function serve404(request, env, url) {
  const accept = request.headers.get('Accept') || '';
  const mode = request.headers.get('Sec-Fetch-Mode') || '';
  if (!accept.includes('text/html') && mode !== 'navigate') {
    return new Response(null, { status: 404, headers: HEADERS });
  }
  const page = await env.ASSETS.fetch(new Request(new URL('/404/404.html', url), { method: 'GET' }));
  if (!page.ok) return new Response(null, { status: 404, headers: HEADERS });
  return new Response(request.method === 'HEAD' ? null : page.body, { status: 404, headers: HEADERS });
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  if (isHiddenRequest(request, url)) {
    return serve404(request, env, url);
  }
  const res = await next();
  if (res.status === 404) {
    return serve404(request, env, url);
  }
  if (CODE.test(url.pathname) && !url.pathname.startsWith('/scan/')) {
    const out = new Response(res.body, res);
    out.headers.set('Cache-Control', url.pathname === '/sw.js' ? 'no-cache' : 'public, max-age=600');
    out.headers.set('X-Content-Type-Options', 'nosniff');
    out.headers.set('X-Robots-Tag', 'noindex');
    return out;
  }
  return res;
}
