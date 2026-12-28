(() => {
  const scene = document.getElementById("farm-scene");
  const controls = document.querySelectorAll("[data-pan]");
  const world = { width: 2400, height: 1350 };
  const viewport = { width: 1600, height: 900 };
  const camera = { x: 0, y: 0 };
  const step = 220;
  let dragStart;

  function clamp(value, maximum) {
    return Math.max(0, Math.min(value, maximum));
  }

  function render() {
    const maxX = world.width - viewport.width;
    const maxY = world.height - viewport.height;
    scene.setAttribute(
      "viewBox",
      `${camera.x} ${camera.y} ${viewport.width} ${viewport.height}`,
    );

    controls.forEach((button) => {
      const direction = button.dataset.pan;
      button.disabled =
        (direction === "left" && camera.x === 0) ||
        (direction === "right" && camera.x === maxX) ||
        (direction === "up" && camera.y === 0) ||
        (direction === "down" && camera.y === maxY);
    });
  }

  function pan(direction, distance = step) {
    const maxX = world.width - viewport.width;
    const maxY = world.height - viewport.height;
    if (direction === "left") camera.x = clamp(camera.x - distance, maxX);
    if (direction === "right") camera.x = clamp(camera.x + distance, maxX);
    if (direction === "up") camera.y = clamp(camera.y - distance, maxY);
    if (direction === "down") camera.y = clamp(camera.y + distance, maxY);
    render();
  }

  controls.forEach((button) => {
    button.addEventListener("click", () => pan(button.dataset.pan));
  });

  scene.addEventListener("keydown", (event) => {
    const direction = {
      ArrowLeft: "left",
      ArrowRight: "right",
      ArrowUp: "up",
      ArrowDown: "down",
    }[event.key];

    if (direction) {
      event.preventDefault();
      pan(direction);
    }
  });

  scene.addEventListener("pointerdown", (event) => {
    dragStart = { x: event.clientX, y: event.clientY };
    scene.setPointerCapture(event.pointerId);
    scene.classList.add("is-dragging");
  });

  scene.addEventListener("pointermove", (event) => {
    if (!dragStart) return;

    const bounds = scene.getBoundingClientRect();
    const deltaX = (event.clientX - dragStart.x) * (viewport.width / bounds.width);
    const deltaY = (event.clientY - dragStart.y) * (viewport.height / bounds.height);
    dragStart = { x: event.clientX, y: event.clientY };
    camera.x = clamp(camera.x - deltaX, world.width - viewport.width);
    camera.y = clamp(camera.y - deltaY, world.height - viewport.height);
    render();
  });

  function endDrag(event) {
    dragStart = undefined;
    scene.classList.remove("is-dragging");
    if (scene.hasPointerCapture(event.pointerId)) {
      scene.releasePointerCapture(event.pointerId);
    }
  }

  scene.addEventListener("pointerup", endDrag);
  scene.addEventListener("pointercancel", endDrag);
  render();
})();
