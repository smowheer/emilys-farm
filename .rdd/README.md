# RDD artifacts

This directory is the source of truth for this repository's goals,
requirements, and significant architecture decisions. Keep artifacts specific
to this project; do not copy example artifacts from the RDD metamodel project.

RDD setup source: [`smowheer/rdd-metamodel@54d0d37`](https://github.com/smowheer/rdd-metamodel/tree/54d0d37f00f60ff41d6afbc17203cddfe76e5e5147c23c5e44ded0df56a644de).

## Layout

- `goals/`: desired outcomes and why they matter.
- `requirements/`: functional behavior and project constraints.
- `adrs/`: significant technical decisions and their trade-offs.
- `templates/`: starting formats for new artifacts.

## Conventions

[MODEL.md](MODEL.md) defines the artifact format, statuses, evidence records,
and relationships. Update the index below when adding an artifact, and keep
language- or platform-specific practices in project documentation. Written
records of manual checks are in [`docs/reviews/`](../docs/reviews/).

## Goals

- [G-0001: Explore a friendly farm](goals/G-0001-emilys-farm.md)

## Requirements

- [REQ-0001: Gentle farm scene](requirements/REQ-0001-gentle-farm-scene.md)
- [REQ-0002: Move around the farm](requirements/REQ-0002-move-around-the-farm.md)
- [REQ-0003: Publish the farm on GitHub Pages](requirements/REQ-0003-github-pages.md)
- [REQ-0004: Fill the phone screen](requirements/REQ-0004-fill-the-phone-screen.md)
- [REQ-0005: Lively storybook look](requirements/REQ-0005-lively-storybook-look.md)
- [REQ-0006: A new farm on every visit](requirements/REQ-0006-new-farm-every-visit.md)
- [REQ-0007: Stay steady under several fingers](requirements/REQ-0007-steady-under-several-fingers.md)

## ADRs

- [ADR-0001: Publish a static site with GitHub Pages Actions](adrs/ADR-0001-static-github-pages.md)

## AI collaboration

Follow `.github/instructions/rdd.instructions.md`. Record requirements when
requested work changes externally observable behavior or project constraints.
Ask the user when intended behavior or a material constraint is ambiguous;
never invent project intent to populate these directories.
