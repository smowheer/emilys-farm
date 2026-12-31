# REQ-0004: Fill the phone screen

On phones, hide the browser's controls while the farm is played, and keep the
visitor in the farm until they choose to leave. Browsers permit this only after
a touch.

## Status

Approved by Smowheer on 2026-12-31

## Goal

[G-0001: Explore a friendly farm](../goals/G-0001-emilys-farm.md)

## Acceptance criteria

- AC-1: The first touch that the browser allows to do so enters fullscreen.
- AC-2: After fullscreen has been left, the next touch enters it again.
- AC-3: Fullscreen works in a normal browser tab, without installing the farm to
  the home screen.
- AC-4: In Firefox on an Android phone, no browser controls stay visible after
  the first touch.
- AC-5: On a phone, only the phone's own navigation keys or gestures leave the
  farm.

## Verification

- AC-1: Review in [farm review](../../docs/reviews/2026-12-31-farm.md) on 2026-12-31 at `17f65f6`
- AC-2: Review in [farm review](../../docs/reviews/2026-12-31-farm.md) on 2026-12-31 at `17f65f6`
- AC-3: Review in [farm review](../../docs/reviews/2026-12-31-farm.md) on 2026-12-31 at `17f65f6`
- AC-4: Review in [phone check](../../docs/reviews/2026-12-31-phone.md) on 2026-12-31 at `66f88f0`
- AC-5: Unverified: the phone check did not ask about this separately.
