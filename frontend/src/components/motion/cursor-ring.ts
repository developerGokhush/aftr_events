import { motionQuery } from "./tokens";

export function trackCursorRing() {
  const preference = window.matchMedia(`${motionQuery} and (hover: hover) and (pointer: fine)`);
  let area: HTMLElement | null = null;
  let ring: HTMLElement | null = null;
  let frame = 0;
  let pointerX = 0, pointerY = 0, x = 0, y = 0, vx = 0, vy = 0;
  let previousTime = 0;

  function update(time: number) {
    frame = 0;
    if (!area?.isConnected || !ring) { clear(); return; }
    const bounds = area.getBoundingClientRect();
    const targetX = pointerX - bounds.left, targetY = pointerY - bounds.top;
    if (targetX < 0 || targetY < 0 || targetX > bounds.width || targetY > bounds.height) { clear(); return; }
    const step = previousTime ? Math.min((time - previousTime) / 1000, 0.02) : 1 / 60;
    previousTime = time;
    vx += ((targetX - x) * 320 - vx * 31) * step;
    vy += ((targetY - y) * 320 - vy * 31) * step;
    x += vx * step;
    y += vy * step;
    ring.style.translate = `${x}px ${y}px`;
    if (Math.abs(targetX - x) + Math.abs(targetY - y) + Math.abs(vx) + Math.abs(vy) > 0.75) {
      frame = requestAnimationFrame(update);
    } else {
      previousTime = 0;
    }
  }

  function move(event: PointerEvent) {
    if (event.pointerType !== "mouse") { clear(); return; }
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (!frame) frame = requestAnimationFrame(update);
  }

  function clear() {
    if (!area) return;
    area.removeAttribute("data-af-cursor-active");
    area.removeEventListener("pointermove", move);
    area.removeEventListener("pointerleave", clear);
    area = null;
    ring = null;
    cancelAnimationFrame(frame);
    frame = previousTime = 0;
  }

  function enter(event: PointerEvent) {
    if (!preference.matches || event.pointerType !== "mouse" || !(event.target instanceof Element)) return;
    const target = event.target.closest<HTMLElement>("[data-af-cursor-area]");
    if (!target || target === area) return;
    clear();
    const indicator = target.querySelector<HTMLElement>(".af-cursor-ring");
    if (!indicator) return;
    area = target;
    ring = indicator;
    const bounds = target.getBoundingClientRect();
    x = event.clientX - bounds.left;
    y = event.clientY - bounds.top;
    vx = vy = 0;
    ring.style.translate = `${x}px ${y}px`;
    target.setAttribute("data-af-cursor-active", "");
    target.addEventListener("pointermove", move, { passive: true });
    target.addEventListener("pointerleave", clear);
  }

  document.addEventListener("pointerover", enter, { passive: true });
  window.addEventListener("scroll", clear, { passive: true });
  window.addEventListener("blur", clear);
  preference.addEventListener("change", clear);
  return () => {
    clear();
    document.removeEventListener("pointerover", enter);
    window.removeEventListener("scroll", clear);
    window.removeEventListener("blur", clear);
    preference.removeEventListener("change", clear);
  };
}
