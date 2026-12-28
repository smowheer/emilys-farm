# REQ-0003: Publish the farm on GitHub Pages

Make the static farm available at `https://smowheer.github.io/emilys-farm/`,
with updates deployed automatically when changes are pushed to `main`.

## Goal

[G-0001: Explore a friendly farm](../goals/G-0001-emilys-farm.md)

## Verification

[`pages.yml`](../../.github/workflows/pages.yml) builds the Vite site and
publishes `dist/`; the build passed locally. Unverified: the updated Pages
workflow must complete successfully after this change is pushed.
