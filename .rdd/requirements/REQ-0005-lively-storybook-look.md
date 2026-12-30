# REQ-0005: Lively storybook look

Make the farm feel like a lush, cheerful mobile farm game in the spirit of Hay
Day, using only original artwork. The scene is rich in detail: buildings, crop
fields, an orchard, water, paths, flowers and farm clutter. It is always in
motion: plants sway, water ripples, cloud shadows drift, and small creatures
such as butterflies and birds pass by.

Animals look like their species and move with believable animation: they walk
with bending legs, graze or peck, look around, blink, rest, sleep and play, and
young ones follow their mothers. The scene must stay smooth on an Android phone.

## Goal

[G-0001: Explore a friendly farm](../goals/G-0001-emilys-farm.md)

## Verification

The scenery is in [`src/scene/`](../../src/scene/farm.js) and the animals are in
[`src/animals/`](../../src/animals/herd.js). Every area, and the walking,
grazing, resting and playing poses, were inspected in a local Chromium at phone
viewport sizes. Ten simulated minutes of animal movement kept the animals in
their areas apart from brief, slight overlaps. Unverified: smoothness and
loading time on a physical Android phone.
