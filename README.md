# Hackebein’s VPM Listing

Add [the listing](https://vpm.hackebein.dev/index.json) in Creator Companion or ALCOM. The [listing page](https://vpm.hackebein.dev/) offers the same URL, a copy button, and separate groups for Hackebein’s packages and their dependencies. Package cards link to published documentation and changelogs and offer locally hosted screenshot galleries.

The host serves the page, styles, script and catalog directly. Package downloads use upstream publisher releases. A release in this repository preserves the exact public Hackebein archives that had no independent download link. The catalog keeps the existing listing ID for installed clients.

## Maintain the listing

Update `site/index.json` from an authorized publisher release. Check the package ID and version in its `package.json`, and set the archive HTTPS URL and both SHA-256 fields from the bytes that URL serves. Keep declared VPM dependencies and legacy manifest fields. The current catalog and the serving runtime have no dependency on VPMM.

The page uses `documentationUrl` and `changelogUrl` from the displayed package version. When the publisher supplies a public page outside the manifest, record its HTTPS URL in `site/assets/package-links.json` under the package ID. Open each destination and confirm it is for that package.

Put published package screenshots in `site/assets/previews/` and list them in `site/assets/previews.json` under the package ID, with the version and archive SHA-256 they depict. Use lossless WebP or PNG and list the thumbnail first. The build verifies those identities against the install feed. When an archive leaves the feed, remove its preview entry or select screenshots for a remaining version.

```sh
python3 scripts/build.py
node scripts/check.mjs
```

The build produces `dist/listing.mjs` and prints its SHA-256. It embeds all browser assets and the feed. Upload this exact module as the `main_module` of the `vpm-hackebein-listing` Worker, with a compatibility date, and test its staging URL before deploying to the production route for `vpm.hackebein.dev`. The Worker has no bindings or upstream fetches. Keep the previous Worker version for rollback. Confirm the original `/index.json` serves HTTP 200 without a redirect and compare the feed and representative archive digests before marking the update live.

The December 2026 move preserved all 276 versions that could be downloaded. Three Dependency Finder betas were already unavailable at both their publisher URL and the former listing's archive endpoint. For 47 Poiyomi downloader releases, the recorded digest was updated to match the publisher ZIP that the old download URL was already serving.
