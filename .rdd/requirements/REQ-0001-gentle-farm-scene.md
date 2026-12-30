# REQ-0001: Gentle farm scene

Show a full-screen, colorful, softly stylized three-dimensional farm scene
that works on smartphones in landscape and portrait. The farm spans multiple distinct
areas and has groups of different animal kinds that move gently without
requiring player input. Never require or lock an orientation. The experience has no score, timer, win/lose
state, or other game mechanics; children can simply watch and explore.

## Goal

[G-0001: Explore a friendly farm](../goals/G-0001-emilys-farm.md)

## Verification

The farm areas are laid out in [`src/scene/layout.js`](../../src/scene/layout.js)
and the roaming animals are placed in
[`src/animals/herd.js`](../../src/animals/herd.js); the full-screen layout is in
[`styles.css`](../../styles.css) and [`index.html`](../../index.html). Verified
in a local browser at landscape and portrait phone viewport sizes. Unverified:
verify on a physical phone.
