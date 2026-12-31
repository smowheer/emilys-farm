# REQ-0006: A new farm on every visit

Each time the page is opened, generate a different farm in the same art style.
Roads, water, buildings, fields, pens, animals, trees, and colors vary, but the
farm always makes sense.

## Status

Approved by Smowheer on 2026-12-31

## Goal

[G-0001: Explore a friendly farm](../goals/G-0001-emilys-farm.md)

## Acceptance criteria

- AC-1: Opening the page again shows a different farm.
- AC-2: Every farm has a farmhouse, barn, windmill, market stall, crop fields,
  pond, and pens for every kind of farm animal.
- AC-3: Places do not overlap.
- AC-4: Nothing is built on a road or in water.
- AC-5: All roads and paths join up.
- AC-6: Every building and gate has a path to a road.
- AC-7: A bridge carries every road that crosses the stream.
- AC-8: The view opens on the farmhouse.
- AC-9: The world is at least 1.5 times as large as the first fixed farm.
- AC-10: Opening the page with `?farm=` and a whole number above zero, such as
  `?farm=123`, always shows the same farm.

## Verification

- AC-1: Review in [farm review](../../docs/reviews/2026-12-31-farm.md) on 2026-12-31 at `17f65f6`
- AC-2: Test `every farm has all its main places` in [plan tests](../../test/plan.test.js)
- AC-3: Test `places do not overlap and stay on the farm` in [plan tests](../../test/plan.test.js)
- AC-4: Test `nothing is built on roads or in water` in [plan tests](../../test/plan.test.js)
- AC-5: Test `all roads and paths join up` in [plan tests](../../test/plan.test.js)
- AC-6: Unverified: the tests check that existing paths join up, not that each
  building and gate has one.
- AC-7: Test `paths cross water only on bridges` in [plan tests](../../test/plan.test.js)
- AC-8: Unverified: known failure. By calculation, the middle of the farmhouse
  starts outside the view on 32 of 300 farms on a 4:3 tablet in landscape. It
  was in view on all 300 at the phone sizes tried.
- AC-9: Review in [farm review](../../docs/reviews/2026-12-31-farm.md) on 2026-12-31 at `17f65f6`
- AC-10: Test `the same number gives the same farm, and other numbers give others` in [plan tests](../../test/plan.test.js)
