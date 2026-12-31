# REQ-0003: Publish the farm on GitHub Pages

Publish the static farm on GitHub Pages, and keep the published version up to
date and checked.

## Status

Approved by Smowheer on 2026-12-31

## Goal

[G-0001: Explore a friendly farm](../goals/G-0001-emilys-farm.md)

## Acceptance criteria

- AC-1: The farm is available at `https://smowheer.github.io/emilys-farm/`.
- AC-2: A push to `main` publishes the new version automatically.
- AC-3: Nothing is published when a test or the RDD structure check fails.

## Verification

- AC-1: Review in [farm review](../../docs/reviews/2026-12-31-farm.md) on 2026-12-31 at `17f65f6`
- AC-2: Review in [publishing check](../../docs/reviews/2026-12-31-publishing.md) on 2026-12-31 at `66f88f0`
- AC-3: Unverified: [`pages.yml`](../../.github/workflows/pages.yml) makes
  publishing wait for the checks, but no failing push has been observed.
