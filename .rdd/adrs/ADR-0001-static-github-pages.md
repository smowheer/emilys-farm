# ADR-0001: Publish a static site with GitHub Pages Actions

## Status

Accepted

## Context

The game must be easy to host at the repository's GitHub Pages project URL and
does not need a server or build pipeline.

## Decision

Use plain HTML, CSS, and JavaScript with inline SVG artwork, and publish those
files directly with a GitHub Actions Pages workflow.

## Consequences

- The game has no build step, framework, or runtime dependency.
- The Pages workflow deploys on pushes to `main`.
- A repository maintainer must select **GitHub Actions** as the Pages source
  in repository settings if it has not already been configured.
