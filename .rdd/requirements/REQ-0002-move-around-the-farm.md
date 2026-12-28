# REQ-0002: Move around the farm

Allow a visitor to move the farm viewpoint by dragging with touch on phones or
with the mouse on computers. Do not display on-screen arrow controls or
instructions explaining the controls.

## Goal

[G-0001: Explore a friendly farm](../goals/G-0001-emilys-farm.md)

## Verification

The camera and pointer-drag controls are implemented in
[`src/main.js`](../../src/main.js); the full-screen canvas is in
[`index.html`](../../index.html). Pointer dragging was exercised in the local
browser. Unverified: verify touch dragging on a physical phone.
