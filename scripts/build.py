"""Validate the public feed and build a reproducible, standalone Worker module."""

import base64
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / 'site'
TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml; charset=utf-8',
    '.png': 'image/png',
    '.webp': 'image/webp',
}


def validate_listing(body):
    listing = json.loads(body)
    if listing['id'] != 'dev.vpmm.public.hackebein' or listing['url'] != 'https://vpm.hackebein.dev/index.json':
        raise ValueError('The public listing URL and ID must remain stable')
    if not listing['packages']:
        raise ValueError('The listing has no packages')
    for package, record in listing['packages'].items():
        if not record['versions']:
            raise ValueError(f'{package} has no versions')
        for version, manifest in record['versions'].items():
            if manifest['name'] != package or manifest['version'] != version:
                raise ValueError(f'Manifest identity mismatch for {package}@{version}')
            address = urlsplit(manifest['url'])
            if address.scheme != 'https' or not address.hostname or address.username or address.password:
                raise ValueError(f'Invalid public archive URL for {package}@{version}')
            digest = manifest.get('zipSHA256', '')
            if not re.fullmatch('[a-f0-9]{64}', digest) or manifest.get('sha256') != digest:
                raise ValueError(f'Invalid archive digest for {package}@{version}')


def validate_previews(files):
    preview_file = '/assets/previews.json'
    listing = json.loads(files['/index.json']['body'])
    previews = json.loads(files[preview_file]['body'])
    for package, preview in previews.items():
        version = listing['packages'].get(package, {}).get('versions', {}).get(preview['version'])
        if not version or preview['archiveSha256'] != version['sha256']:
            raise ValueError(f'Preview does not match an archive in the listing for {package}')
        if not preview['images'] or len(preview['images']) != len(set(preview['images'])):
            raise ValueError(f'Missing or repeated preview images for {package}')
        for image in preview['images']:
            path = f'/assets/previews/{image}'
            if not re.fullmatch(re.escape(package) + r'-[a-f0-9]{16}\.(?:webp|png)', image) or path not in files:
                raise ValueError(f'Invalid preview image for {package}: {image}')


def main():
    files = {}
    for file in sorted(SITE.rglob('*')):
        if not file.is_file():
            continue
        path = '/' + file.relative_to(SITE).as_posix()
        body = file.read_bytes()
        image = file.suffix in ('.png', '.webp')
        if file.suffix == '.png' and not body.startswith(b'\x89PNG\r\n\x1a\n'):
            raise ValueError(f'Invalid PNG: {path}')
        if file.suffix == '.webp' and (body[:4] != b'RIFF' or body[8:12] != b'WEBP'):
            raise ValueError(f'Invalid WebP: {path}')
        if not image and re.search(rb'https?://[^/\s"\x27]*\bvpmm\.dev\b', body, re.I):
            raise ValueError(f'{path} depends on VPMM')
        if path == '/index.json':
            validate_listing(body)
            body = json.dumps(json.loads(body), separators=(',', ':'), ensure_ascii=False).encode('utf-8') + b'\n'
        files[path] = {
            'type': TYPES[file.suffix],
            'etag': f'W/"{hashlib.sha256(body).hexdigest()}"',
            'body': base64.b64encode(body).decode('ascii') if image else body.decode('utf-8'),
        }
    for expected in ('/index.html', '/index.json', '/assets/listing.js', '/assets/listing.css', '/assets/favicon.svg',
                     '/assets/hackebein.png', '/assets/previews.json', '/assets/package-links.json'):
        if expected not in files:
            raise ValueError(f'Missing static file {expected}')
    validate_previews(files)
    source = (ROOT / 'src/worker.mjs').read_text(encoding='utf-8')
    source = source.replace("import { files } from './files.mjs';",
                            'const files = ' + json.dumps(files, separators=(',', ':'), ensure_ascii=False) + ';', 1)
    dist = ROOT / 'dist'
    dist.mkdir(exist_ok=True)
    module = source.encode('utf-8')
    (dist / 'listing.mjs').write_bytes(module)
    print(hashlib.sha256(module).hexdigest())


if __name__ == '__main__':
    main()
