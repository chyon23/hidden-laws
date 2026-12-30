// On-screen controls for phones and tablets: a joystick on the left, jump / grab / throw on the right.
// Shown on touch screens (coarse pointer), or anywhere with ?touch for testing.

const STICK_RADIUS = 52; // px the knob can travel; pushing further is full speed

export function createTouch(on: { grab(): void; throw(): void }) {
  const root = document.getElementById("touch")!;
  const stick = document.getElementById("stick")!;
  const knob = document.getElementById("knob")!;
  const state = { x: 0, z: 0, jump: false };
  root.hidden = !(matchMedia("(pointer: coarse)").matches || new URLSearchParams(location.search).has("touch"));
  document.body.classList.toggle("touch", !root.hidden);

  let stickPointer: number | null = null;
  function moveStick(e: PointerEvent) {
    const r = stick.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > STICK_RADIUS) (dx *= STICK_RADIUS / len), (dy *= STICK_RADIUS / len);
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    // Screen up is away from the camera (−z), as W is.
    state.x = dx / STICK_RADIUS;
    state.z = dy / STICK_RADIUS;
  }
  function releaseStick() {
    stickPointer = null;
    state.x = state.z = 0;
    knob.style.transform = "";
  }
  stick.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    stickPointer = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    moveStick(e);
  });
  stick.addEventListener("pointermove", (e) => e.pointerId === stickPointer && moveStick(e));
  stick.addEventListener("pointerup", releaseStick);
  stick.addEventListener("pointercancel", releaseStick);

  const jump = document.getElementById("t-jump")!;
  jump.addEventListener("pointerdown", (e) => (e.preventDefault(), (state.jump = true)));
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) jump.addEventListener(ev, () => (state.jump = false));
  document.getElementById("t-grab")!.addEventListener("pointerdown", (e) => (e.preventDefault(), on.grab()));
  document.getElementById("t-throw")!.addEventListener("pointerdown", (e) => (e.preventDefault(), on.throw()));

  return state;
}
