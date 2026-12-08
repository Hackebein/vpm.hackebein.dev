import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import worker from '../dist/listing.mjs';

const origin = 'https://vpm.hackebein.dev';
const get = (path, options) => worker.fetch(new Request(origin + path, options));

const home = get('/');
assert.equal(home.status, 200);
const page = await home.text();
assert.match(page, /Hackebein.s VPM Listing/);
assert.match(page, /Hackebein.s packages/);
assert.match(page, /<h2 id="dependencies-title">Dependencies<\/h2>/);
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

const packageLinks = await get('/assets/package-links.json').json();
for (const [id, links] of Object.entries(packageLinks)) {
  assert.ok(Object.hasOwn(listing.packages, id), id);
  for (const [field, address] of Object.entries(links)) {
    assert.ok(field === 'documentationUrl' || field === 'changelogUrl', `${id}: ${field}`);
    const url = new URL(address);
    assert.equal(url.protocol, 'https:', address);
    assert.ok(!url.username && !url.password, id);
  }
}

const previews = await get('/assets/previews.json').json();
assert.ok(previews['hackebein.objecttracking'].images.length);
assert.ok(previews['nadena.dev.ndmf'].images.length);
for (const { images } of Object.values(previews)) {
  for (const filename of images) {
    const asset = get('/assets/previews/' + filename);
    assert.equal(asset.status, 200);
    const extension = filename.split('.').at(-1);
    assert.equal(asset.headers.get('content-type'), `image/${extension}`);
    const hash = createHash('sha256').update(new Uint8Array(await asset.arrayBuffer())).digest('hex');
    assert.ok(filename.endsWith(`-${hash.slice(0, 16)}.${extension}`), filename);
  }
}
assert.equal(get('/assets/hackebein.png').status, 200);

const etag = response.headers.get('etag');
assert.ok(etag);
assert.equal(get('/index.json', { headers: { 'if-none-match': etag } }).status, 304);
assert.equal(await get('/index.json', { method: 'HEAD' }).text(), '');
assert.equal(get('/missing.json').status, 404);
assert.equal(get('/index.json', { method: 'POST' }).status, 405);
console.log(`Direct listing and verified local images passed for ${versions.length} package versions.`);
