# ADR-0001: Publish a static site with GitHub Pages Actions

## Status

Accepted by Smowheer on 2026-12-31

## Context

The game must be easy to host at the repository's GitHub Pages project URL and
does not need a server at runtime. It uses a real-time 3D scene, which needs a
build step to bundle its graphics library. This repository uses SHA-256 Git
object IDs, while GitHub Actions runners default to SHA-1 for new checkouts.

## Decision

Use Three.js for the real-time 3D scene and Vite to bundle the static site for
GitHub Pages. Configure the checkout job to initialize its Git repository
using SHA-256 object IDs.

## Consequences

- The deployed site is static; Three.js is bundled at build time.
- Local development and deployment require Node.js and npm.
- The Vite base path must match the GitHub Pages project path.
- The Pages workflow sets Git's default object format to SHA-256 so checkout
  matches the repository.
- The Pages workflow deploys on pushes to `main`.
- A repository maintainer must select **GitHub Actions** as the Pages source
  in repository settings if it has not already been configured.

## Alternatives considered

- Plain HTML, CSS, and JavaScript with inline SVG artwork, published without a
  build step. The first version worked this way; it was replaced when the farm
  became a real-time 3D scene.

## Related artifacts

- [REQ-0001: Gentle farm scene](../requirements/REQ-0001-gentle-farm-scene.md)
- [REQ-0003: Publish the farm on GitHub Pages](../requirements/REQ-0003-github-pages.md)
