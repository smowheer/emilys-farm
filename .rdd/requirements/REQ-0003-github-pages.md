# REQ-0003: Publish the farm on GitHub Pages

Make the static farm available at `https://smowheer.github.io/emilys-farm/`,
with updates deployed automatically when changes are pushed to `main`.

## Goal

[G-0001: Explore a friendly farm](../goals/G-0001-emilys-farm.md)

## Verification

[`pages.yml`](../../.github/workflows/pages.yml) publishes the static site
files. GitHub Pages must be configured to use **GitHub Actions** as its source;
the first published deployment must be verified in the repository's Actions
and Pages settings.
