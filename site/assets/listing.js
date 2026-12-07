'use strict';

const listingUrl = new URL('/index.json', location.origin);
const packages = document.querySelector('#packages');
const status = document.querySelector('#status');
const copy = document.querySelector('#copy');

function node(tag, value) {
  const element = document.createElement(tag);
  if (value) element.textContent = value;
  return element;
}

function packageCard(id, entry) {
  const versions = Object.values(entry.versions);
  const current = versions.find(item => !item.version.includes('-')) || versions[0];
  const article = node('article');
  article.className = 'package';
  const name = node('code', id);
  name.className = 'package-id';
  article.append(node('h2', current.displayName || id), name);
  if (current.description) article.append(node('p', current.description));

  const details = node('details');
  details.append(node('summary', `Version ${current.version} · ${versions.length} available`));
  details.addEventListener('toggle', () => {
    if (!details.open || details.querySelector('ul')) return;
    const list = node('ul');
    list.className = 'versions';
    for (const version of versions) {
      const link = node('a', version.version);
      link.href = version.url;
      const item = node('li');
      item.append(link);
      list.append(item);
    }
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
    const response = await fetch(listingUrl);
    if (!response.ok) throw new Error('Listing unavailable');
    const listing = await response.json();
    const entries = Object.entries(listing.packages);
    packages.replaceChildren(...entries.map(([id, entry]) => packageCard(id, entry)));
    status.textContent = `${entries.length} packages`;
  } catch {
    status.textContent = 'Could not load the package list. Try the JSON link above.';
  }
}

load();
