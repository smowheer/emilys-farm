// Turns any number of touching fingers into one steady movement of the view.
// Every finger is followed from its own last position and counts equally, so the
// view follows their middle, and adding or lifting a finger never moves it.
export function createDrag() {
  const pointers = new Map();
  let x = 0;
  let y = 0;

  return {
    get active() {
      return pointers.size > 0;
    },
    press({ pointerId, clientX, clientY, isPrimary }) {
      // A primary pointer is the first one down: any other is a leftover whose
      // end the browser never reported.
      if (isPrimary) pointers.clear();
      pointers.set(pointerId, { x: clientX, y: clientY });
    },
    move({ pointerId, clientX, clientY }) {
      const last = pointers.get(pointerId);
      if (!last) return;
      x += (clientX - last.x) / pointers.size;
      y += (clientY - last.y) / pointers.size;
      last.x = clientX;
      last.y = clientY;
    },
    release({ pointerId }) {
      pointers.delete(pointerId);
    },
    // The movement in pixels since the last call.
    take() {
      const moved = { x, y };
      x = 0;
      y = 0;
      return moved;
    },
  };
}
