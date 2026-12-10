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

function packageLink(label, address, iconPath) {
  if (!address) return null;
  let url;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return null;

  const link = node('a');
  link.href = url.href;
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  const shape = document.createElementNS(icon.namespaceURI, 'path');
  shape.setAttribute('d', iconPath);
  icon.append(shape);
  link.append(icon, node('span', label));
  return link;
}

function packageCard(id, entry, preview, resources) {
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
  const links = [
    packageLink('Documentation', current.documentationUrl || resources?.documentationUrl,
      'M12 6v14m0-14C9 4 6 3.5 3 4v14c3-.5 6 0 9 2 3-2 6-2.5 9-2V4c-3-.5-6 0-9 2'),
    packageLink('Changelog', current.changelogUrl || resources?.changelogUrl,
      'M4 11a8 8 0 1 1 2.3 6M4 6v5h5m3-4v5l3 2'),
  ].filter(Boolean);
  if (links.length) {
    const actions = node('div');
    actions.className = 'package-links';
    actions.append(...links);
    summary.append(actions);
  }
  intro.append(summary);
  article.append(intro);

  if (preview?.images.length) {
    const details = node('details');
    details.append(node('summary', 'Screenshots'));
    details.addEventListener('toggle', () => {
      if (!details.open || details.querySelector('.gallery')) return;
      const gallery = node('div');
      gallery.className = 'gallery';
      gallery.setAttribute('role', 'group');
      gallery.setAttribute('aria-label', `${title} screenshots`);
      preview.images.forEach((image, index) => {
        gallery.append(previewImage(image, `${title} ${preview.version} screenshot ${index + 1}`));
      });
      details.append(gallery);
    });
    article.append(details);
  }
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

function loadAsset(path) {
  return fetch(path).then(response => response.ok ? response.json() : {}).catch(() => ({}));
}

async function load() {
  try {
    const [response, previews, resources] = await Promise.all([
      fetch(listingUrl),
      loadAsset('/assets/previews.json'),
      loadAsset('/assets/package-links.json'),
    ]);
    if (!response.ok) throw new Error('Listing unavailable');
    const listing = await response.json();
    const entries = Object.entries(listing.packages);
    for (const [id, entry] of entries) {
      const group = id === 'hackebein' || id.startsWith('hackebein.') ? ownPackages : dependencies;
      group.append(packageCard(id, entry, previews[id], resources[id]));
      group.parentElement.hidden = false;
    }
    status.textContent = `${entries.length} packages`;
  } catch {
    status.textContent = 'Could not load the package list. Try the JSON link above.';
  }
}

load();
