# REQ-0004: Fill the phone screen

On phones, hide the browser's controls while the farm is played in a normal
browser tab on the GitHub Pages site; do not rely on installing it to the home
screen. The visitor stays in the farm until they use the phone's own navigation
keys or gestures. Browsers permit this only after a touch, so enter fullscreen
on the first touch that allows it and again on the next touch after leaving.

## Goal

[G-0001: Explore a friendly farm](../goals/G-0001-emilys-farm.md)

## Verification

Implemented in [`src/fullscreen.js`](../../src/fullscreen.js). Entering
on a tap or drag, and again after leaving, was exercised with touch emulation
in desktop Firefox 162; Chromium was checked with taps.
Unverified: verify in Firefox on a physical Android phone.
