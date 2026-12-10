import { files } from './files.mjs';

const methods = 'GET, HEAD, OPTIONS';
const policy = "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'";

export default {
  fetch(request) {
    const pathname = new URL(request.url).pathname;
    const path = pathname === '/' ? '/index.html' : pathname;
    if (!Object.hasOwn(files, path)) {
      return new Response('Not found', { status: 404 });
    }
    const file = files[path];
    const headers = {
      'access-control-allow-origin': '*',
      'cache-control': 'public, max-age=300',
      'content-security-policy': policy,
      'content-type': file.type,
      'etag': file.etag,
      'x-content-type-options': 'nosniff',
    };
    if (request.method === 'OPTIONS') {
      headers['access-control-allow-methods'] = methods;
      headers['access-control-allow-headers'] = 'If-None-Match';
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { allow: methods } });
    }
    const requested = request.headers.get('if-none-match')?.split(',').map(value => value.trim().replace(/^W\//, '')) || [];
    if (requested.includes('*') || requested.includes(file.etag.slice(2))) {
      return new Response(null, { status: 304, headers });
    }
    if (request.method === 'HEAD') return new Response(null, { headers });
    const body = file.type === 'image/png' || file.type === 'image/webp'
      ? Uint8Array.from(atob(file.body), character => character.charCodeAt(0))
      : file.body;
    return new Response(body, { headers });
  },
};
