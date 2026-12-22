/* Proxies Lumenear product photos so the PDF report can embed them:
   lumenear.com sends no CORS headers. Only image files from the WordPress
   uploads folder pass; redirects, other types and large files are refused. */
const MAX_BYTES = 4 * 1024 * 1024;

function allowed(raw) {
  let u;
  try { u = new URL(raw); } catch { return null; }
  const ok = u.protocol === 'https:' && u.host === 'lumenear.com' && !u.username
    && /^\/wp-content\/uploads\/[^%\\]+\.(jpe?g|png|webp)$/i.test(u.pathname);
  return ok ? u.origin + u.pathname : null;
}

exports.allowed = allowed;
exports.handler = async event => {
  const url = allowed(event.queryStringParameters && event.queryStringParameters.url);
  if (!url) return { statusCode: 400, body: 'Invalid image url' };
  try {
    const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8000) });
    const type = (res.headers.get('content-type') || '').split(';')[0];
    if (!res.ok || !/^image\/(jpeg|png|webp)$/.test(type)) return { statusCode: 502, body: 'Image not available' };
    if (Number(res.headers.get('content-length')) > MAX_BYTES) return { statusCode: 413, body: 'Image too large' };
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length > MAX_BYTES) return { statusCode: 413, body: 'Image too large' };
    return {
      statusCode: 200,
      headers: { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=86400' },
      body: buffer.toString('base64'),
      isBase64Encoded: true,
    };
  } catch { return { statusCode: 502, body: 'Image not available' }; }
};
