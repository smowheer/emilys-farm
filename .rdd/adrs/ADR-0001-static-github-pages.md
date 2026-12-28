# ADR-0001: Publish a static site with GitHub Pages Actions

## Status

Accepted

## Context

The game must be easy to host at the repository's GitHub Pages project URL and
does not need a server or build pipeline. This repository uses SHA-256 Git
object IDs, while GitHub Actions runners default to SHA-1 for new checkouts.

## Decision

Use plain HTML, CSS, and JavaScript with inline SVG artwork, and publish those
files directly with a GitHub Actions Pages workflow. Configure the checkout
job to initialize its Git repository using SHA-256 object IDs.

## Consequences

- The game has no build step, framework, or runtime dependency.
- The Pages workflow sets Git's default object format to SHA-256 so checkout
  matches the repository.
- The Pages workflow deploys on pushes to `main`.
- A repository maintainer must select **GitHub Actions** as the Pages source
  in repository settings if it has not already been configured.
