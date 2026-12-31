# REQ-0007: Stay steady under several fingers

The view never flickers or jumps between touch points, however many fingers are
on the screen.

## Status

Approved by Smowheer on 2026-12-31

## Goal

[G-0001: Explore a friendly farm](../goals/G-0001-emilys-farm.md)

## Acceptance criteria

- AC-1: Any number of resting fingers leaves the view still.
- AC-2: Spreading or pinching two fingers evenly leaves the view in place.
- AC-3: Several fingers moving together move the view as one finger does.
- AC-4: Putting down or lifting a finger does not move the view, and the
  remaining fingers can keep dragging.
- AC-5: The view does not flicker under two fingers on a physical phone.

## Out of scope

- Zooming.

## Verification

- AC-1: Test `resting fingers never move the view` in [drag tests](../../test/drag.test.js)
- AC-2: Test `pinching evenly keeps the view in place` in [drag tests](../../test/drag.test.js)
- AC-3: Test `several fingers moving together move the view like one finger` in [drag tests](../../test/drag.test.js)
- AC-4: Test `adding or lifting a finger never moves the view` in [drag tests](../../test/drag.test.js)
- AC-5: Review in [phone check](../../docs/reviews/2026-12-31-phone.md) on 2026-12-31 at `8b34f82`
