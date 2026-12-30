# RDD artifacts

This directory is the source of truth for this repository's goals,
requirements, and significant architecture decisions. Keep artifacts specific
to this project; do not copy example artifacts from the RDD metamodel project.

RDD setup source: [`smowheer/rdd-metamodel@e17a42c`](https://github.com/smowheer/rdd-metamodel/tree/e17a42cd6db646d7046d5a0279eaf9923b7a8e7d228ff146e7ffb19045f30082).

## Layout

- `goals/`: desired outcomes and why they matter.
- `requirements/`: functional behavior and project constraints.
- `adrs/`: significant technical decisions and their trade-offs.
- `templates/`: starting formats for new artifacts.

## Conventions

- Keep one artifact per Markdown file. Use IDs such as `G-0001`,
  `REQ-0001`, and `ADR-0001`, with independent four-digit sequences per type.
- Use a first-level heading starting with the ID and link related artifacts
  with relative Markdown links. Goal-requirement links are reciprocal. Avoid
  duplicating artifact content.
- Each requirement links to its goal before `## Verification`. Include
  relative evidence links or an `Unverified:` rationale.
- Update this file's index when adding goals, requirements, or ADRs.
- Keep the core model language-neutral. Use project documentation for
  language- or platform-specific practices.

## Goals

- [G-0001: Explore a friendly farm](goals/G-0001-emilys-farm.md)

## Requirements

- [REQ-0001: Gentle farm scene](requirements/REQ-0001-gentle-farm-scene.md)
- [REQ-0002: Move around the farm](requirements/REQ-0002-move-around-the-farm.md)
- [REQ-0003: Publish the farm on GitHub Pages](requirements/REQ-0003-github-pages.md)
- [REQ-0004: Fill the phone screen](requirements/REQ-0004-fill-the-phone-screen.md)
- [REQ-0005: Lively storybook look](requirements/REQ-0005-lively-storybook-look.md)
- [REQ-0006: A new farm on every visit](requirements/REQ-0006-new-farm-every-visit.md)

## ADRs

- [ADR-0001: Publish a static site with GitHub Pages Actions](adrs/ADR-0001-static-github-pages.md)

## AI collaboration

Follow `.github/instructions/rdd.instructions.md`. Record requirements when
requested work changes externally observable behavior or project constraints.
Ask the user when intended behavior or a material constraint is ambiguous;
never invent project intent to populate these directories.
