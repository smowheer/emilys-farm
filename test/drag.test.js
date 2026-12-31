import assert from "node:assert/strict";
import { test } from "node:test";
import { createDrag } from "../src/drag.js";

const at = (pointerId, clientX, clientY) => ({ pointerId, clientX, clientY, isPrimary: pointerId === 1 });

test("one finger moves the view by its own movement", () => {
  const drag = createDrag();
  drag.press(at(1, 100, 100));
  drag.move(at(1, 110, 95));
  drag.move(at(1, 130, 90));
  assert.deepEqual(drag.take(), { x: 30, y: -10 });
  assert.deepEqual(drag.take(), { x: 0, y: 0 });
});

test("resting fingers never move the view", () => {
  for (let count = 2; count <= 10; count += 1) {
    const drag = createDrag();
    for (let id = 1; id <= count; id += 1) drag.press(at(id, id * 70, id * 40));
    for (let round = 0; round < 3; round += 1) {
      for (let id = 1; id <= count; id += 1) drag.move(at(id, id * 70, id * 40));
    }
    assert.deepEqual(drag.take(), { x: 0, y: 0 }, `${count} fingers`);
  }
});

test("pinching evenly keeps the view in place", () => {
  const drag = createDrag();
  drag.press(at(1, 100, 300));
  drag.press(at(2, 300, 300));
  for (let step = 1; step <= 40; step += 1) {
    drag.move(at(1, 100 - step, 300));
    drag.move(at(2, 300 + step, 300));
    assert.deepEqual(drag.take(), { x: 0, y: 0 });
  }
});

test("several fingers moving together move the view like one finger", () => {
  const drag = createDrag();
  for (const id of [1, 2, 3, 4]) drag.press(at(id, id * 50, 200));
  for (const id of [1, 2, 3, 4]) drag.move(at(id, id * 50 + 20, 212));
  assert.deepEqual(drag.take(), { x: 20, y: 12 });
});

test("adding or lifting a finger never moves the view", () => {
  const drag = createDrag();
  drag.press(at(1, 100, 100));
  drag.press(at(2, 300, 500));
  drag.press(at(3, 50, 700));
  drag.release(at(1, 100, 100));
  assert.deepEqual(drag.take(), { x: 0, y: 0 });
  drag.release(at(3, 50, 700));
  drag.move(at(2, 310, 500));
  assert.deepEqual(drag.take(), { x: 10, y: 0 }, "the remaining finger keeps dragging");
  drag.release(at(2, 310, 500));
  drag.move(at(2, 400, 500));
  assert.deepEqual(drag.take(), { x: 0, y: 0 });
  assert.equal(drag.active, false);
});

test("a finger whose end was never reported does not slow the next drag", () => {
  const drag = createDrag();
  drag.press(at(1, 100, 100));
  drag.press(at(2, 300, 500));
  drag.press({ ...at(7, 200, 200), isPrimary: true });
  drag.move(at(7, 220, 200));
  assert.deepEqual(drag.take(), { x: 20, y: 0 });
});
