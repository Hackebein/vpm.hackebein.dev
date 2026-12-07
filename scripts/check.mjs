import assert from 'node:assert/strict';
import worker from '../dist/listing.mjs';

const origin = 'https://vpm.hackebein.dev';
const get = (path, options) => worker.fetch(new Request(origin + path, options));

const home = get('/');
assert.equal(home.status, 200);
assert.match(await home.text(), /Hackebein.s VPM Listing/);
assert.match(home.headers.get('content-security-policy'), /default-src 'self'/);
for (const path of ['/assets/listing.js', '/assets/listing.css', '/assets/favicon.svg']) {
  assert.equal(get(path).status, 200, path);
}

const response = get('/index.json');
assert.equal(response.status, 200);
assert.equal(response.headers.get('location'), null);
assert.match(response.headers.get('content-type'), /application\/json/);
assert.equal(response.headers.get('access-control-allow-origin'), '*');
const listing = await response.json();
assert.equal(listing.url, `${origin}/index.json`);
assert.equal(listing.id, 'dev.vpmm.public.hackebein');
assert.ok(listing.packages['hackebein.objecttracking']);
assert.ok(listing.packages['hackebein.dependency-finder']);
const versions = Object.values(listing.packages).flatMap(entry => Object.values(entry.versions));
assert.ok(versions.every(entry => !/(^|\.)vpmm\.dev$/i.test(new URL(entry.url).hostname)));
assert.ok(versions.every(entry => entry.zipSHA256 === entry.sha256));

const etag = response.headers.get('etag');
assert.ok(etag);
assert.equal(get('/index.json', { headers: { 'if-none-match': etag } }).status, 304);
assert.equal(await get('/index.json', { method: 'HEAD' }).text(), '');
assert.equal(get('/missing.json').status, 404);
assert.equal(get('/index.json', { method: 'POST' }).status, 405);
console.log(`Direct listing, page and asset checks passed for ${versions.length} package versions.`);
