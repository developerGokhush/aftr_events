import { animate } from "motion/mini";
import { durations, easeOut } from "./tokens";

export type SharedImage = { href: string; source: string; bounds: DOMRect; time: number };

export function captureSharedImage(event: MouseEvent): SharedImage | undefined {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.defaultPrevented) return;
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[data-af-shared-image]") : null;
  if (!link || link.origin !== location.origin || (link.target && link.target !== "_self")) return;
  const image = link.querySelector<HTMLImageElement>(".af-card-image img");
  const bounds = image?.parentElement?.getBoundingClientRect();
  if (!image?.complete || !image.naturalWidth || !bounds?.width || bounds.bottom <= 0 || bounds.top >= innerHeight) return;
  return { href: link.pathname, source: image.currentSrc || image.src, bounds, time: performance.now() };
}

export function animateSharedImage(snapshot: SharedImage | undefined, main: HTMLElement, pathname: string) {
  if (!snapshot || snapshot.href !== pathname || performance.now() - snapshot.time > 1800) return;
  const bounds = main.querySelector("[data-af-shared-destination]")?.getBoundingClientRect();
  if (!bounds?.width || !bounds.height || bounds.top >= innerHeight) return;
  const { source, bounds: from } = snapshot;
  const overlay = document.createElement("img");
  overlay.src = source;
  overlay.alt = "";
  overlay.setAttribute("aria-hidden", "true");
  overlay.className = "af-shared-image";
  Object.assign(overlay.style, {
    left: `${bounds.left}px`, top: `${bounds.top}px`, width: `${bounds.width}px`, height: `${bounds.height}px`,
  });
  document.body.append(overlay);
  const effect = animate(overlay, {
    transform: [
      `translate(${from.left - bounds.left}px,${from.top - bounds.top}px) scale(${from.width / bounds.width},${from.height / bounds.height})`,
      "translate(0px,0px) scale(1,1)",
    ],
    opacity: [1, 0.88, 0],
  }, { duration: durations.shared, ease: easeOut, opacity: { times: [0, 0.66, 1] } });

  function cleanup() {
    effect.cancel();
    overlay.remove();
    window.removeEventListener("resize", cleanup);
    window.removeEventListener("scroll", cleanup);
  }
  window.addEventListener("resize", cleanup, { once: true });
  window.addEventListener("scroll", cleanup, { passive: true, once: true });
  void effect.finished.then(cleanup);
  return cleanup;
}
