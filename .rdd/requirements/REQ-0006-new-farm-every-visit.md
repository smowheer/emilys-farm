# REQ-0006: A new farm on every visit

Each time the page is opened, generate a different farm in the same art style.
Roads, water, buildings, fields, pens, animals, trees and colors vary, but the
farm always makes sense:

- The main places are always there: farmhouse, barn, windmill, market stall,
  crop fields, pond, and pens for every kind of farm animal.
- Nothing overlaps, and nothing is built on a road or in water.
- All roads and paths join up. Buildings and gates have a path to a road.
- A bridge carries every road that crosses the stream.
- The view opens on the farmhouse.

The world is at least 1.5 times as large as the first fixed farm. Opening the page
with `?farm=` and a whole number, such as `?farm=123`, always shows the same farm.

## Goal

[G-0001: Explore a friendly farm](../goals/G-0001-emilys-farm.md)

## Verification

Farms are planned in [`src/scene/plan.js`](../../src/scene/plan.js).
[`test/plan.test.js`](../../test/plan.test.js) checks these rules on 400 farms;
run it with `npm test`. Several finished farms were also inspected in a local
Chromium. Unverified: loading time of the larger world on a physical phone.
