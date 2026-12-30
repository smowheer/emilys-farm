// Browsers only allow fullscreen from a touch, so every touch while the browser
// controls are visible asks for it. That also covers coming back after the
// phone's Back key has closed fullscreen.
const root = document.documentElement;
const touchDevice = window.matchMedia("(pointer: coarse)");

function enterFullscreen() {
  if (!touchDevice.matches || document.fullscreenElement) return;
  if (navigator.userActivation && !navigator.userActivation.isActive) return;
  // A refused request is harmless: the next touch tries again.
  root.requestFullscreen?.({ navigationUI: "hide" })?.catch(() => {});
}

// Browsers differ on which of these counts as the permitting gesture.
for (const type of ["pointerup", "touchend", "click"]) {
  window.addEventListener(type, enterFullscreen);
}
