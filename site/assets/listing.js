'use strict';

const listingUrl = new URL('/index.json', location.origin);
const ownPackages = document.querySelector('#own-packages');
const dependencies = document.querySelector('#dependencies');
const status = document.querySelector('#status');
const copy = document.querySelector('#copy');

function node(tag, value) {
  const element = document.createElement(tag);
  if (value) element.textContent = value;
  return element;
}

function previewImage(filename, alt = '') {
  const image = node('img');
  image.src = '/assets/previews/' + filename;
  image.alt = alt;
  image.loading = 'lazy';
  return image;
}

function packageCard(id, entry, preview) {
  const versions = Object.values(entry.versions);
  const current = versions.find(item => !item.version.includes('-')) || versions[0];
  const title = current.displayName || id;
  const article = node('article');
  article.className = 'package';
  const intro = node('div');
  intro.className = 'package-intro';
  if (preview?.images.length) {
    const thumb = previewImage(preview.images[0]);
    thumb.className = 'package-thumb';
    intro.append(thumb);
  }
  const summary = node('div');
  const identifier = node('code', id);
  identifier.className = 'package-id';
  summary.append(node('h3', title), identifier);
  if (current.description) summary.append(node('p', current.description));
  intro.append(summary);
  article.append(intro);

  const details = node('details');
  details.append(node('summary', `Version ${current.version} · ${versions.length} available`));
  details.addEventListener('toggle', () => {
    if (!details.open || details.querySelector('ul')) return;
    if (preview?.images.length) {
      const gallery = node('div');
      gallery.className = 'gallery';
      gallery.setAttribute('role', 'group');
      gallery.setAttribute('aria-label', `${title} screenshots`);
      preview.images.forEach((image, index) => {
        gallery.append(previewImage(image, `${title} ${preview.version} screenshot ${index + 1}`));
      });
      details.append(gallery);
    }
    const list = node('ul');
    list.className = 'versions';
    for (const version of versions) list.append(node('li', version.version));
    details.append(list);
  });
  article.append(details);
  return article;
}

copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(listingUrl.href);
    copy.textContent = 'Copied';
  } catch {
    copy.textContent = 'Copy failed';
  }
});

async function load() {
  try {
    const [response, previews] = await Promise.all([
      fetch(listingUrl),
      fetch('/assets/previews.json').then(asset => asset.ok ? asset.json() : {}).catch(() => ({})),
    ]);
    if (!response.ok) throw new Error('Listing unavailable');
    const listing = await response.json();
    const entries = Object.entries(listing.packages);
    for (const [id, entry] of entries) {
      const group = id === 'hackebein' || id.startsWith('hackebein.') ? ownPackages : dependencies;
      group.append(packageCard(id, entry, previews[id]));
      group.parentElement.hidden = false;
    }
    status.textContent = `${entries.length} packages`;
  } catch {
    status.textContent = 'Could not load the package list. Try the JSON link above.';
  }
}

load();
