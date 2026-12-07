"""Validate the public feed and build a reproducible, standalone Worker module."""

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


def main():
    files = {}
    for file in sorted(SITE.rglob('*')):
        if not file.is_file():
            continue
        path = '/' + file.relative_to(SITE).as_posix()
        body = file.read_bytes()
        if re.search(rb'https?://[^/\s"\x27]*\bvpmm\.dev\b', body, re.I):
            raise ValueError(f'{path} depends on VPMM')
        if path == '/index.json':
            validate_listing(body)
            body = json.dumps(json.loads(body), separators=(',', ':'), ensure_ascii=False).encode('utf-8') + b'\n'
        files[path] = {
            'type': TYPES[file.suffix],
            'etag': f'W/"{hashlib.sha256(body).hexdigest()}"',
            'body': body.decode('utf-8'),
        }
    for expected in ('/index.html', '/index.json', '/assets/listing.js', '/assets/listing.css', '/assets/favicon.svg'):
        if expected not in files:
            raise ValueError(f'Missing static file {expected}')
    source = (ROOT / 'src/worker.mjs').read_text(encoding='utf-8')
    source = source.replace("import { files } from './files.mjs';", 'const files = ' + json.dumps(files, ensure_ascii=False) + ';', 1)
    dist = ROOT / 'dist'
    dist.mkdir(exist_ok=True)
    module = source.encode('utf-8')
    (dist / 'listing.mjs').write_bytes(module)
    print(hashlib.sha256(module).hexdigest())


if __name__ == '__main__':
    main()
