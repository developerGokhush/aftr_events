"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { easingOut, motionQuery } from "./tokens";

type RailPosition = { left: number; top: number; width: number; height: number };
type RailState = {
  target: RailPosition;
  time: number;
  travel?: { from: RailPosition; startedAt: number };
  displayed?: RailPosition;
};
const positions = new Map<string, RailState>();
const travelDuration = 320;
const selected = ':scope > :is([aria-current="page"], [aria-current="location"], [aria-pressed="true"], [aria-selected="true"])';

function samePosition(first: RailPosition | undefined, second: RailPosition) {
  return first?.left === second.left && first.top === second.top &&
    first.width === second.width && first.height === second.height;
}

export function TabRail({ as: Element = "nav", label, className, group, role, children }: {
  as?: "nav" | "div"; label: string; className: string; group: string; role?: "tablist"; children: ReactNode;
}) {
  const rail = useRef<HTMLElement | null>(null);
  const indicator = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const root = rail.current;
    const marker = indicator.current;
    if (!root || !marker || !window.Element.prototype.animate || !("ResizeObserver" in window)) return;
    const preference = window.matchMedia(motionQuery);
    let state: RailState | undefined;
    let animation: Animation | undefined;

    function displayedPosition() {
      if (!state) return;
      const { target, travel } = state;
      const progress = animation?.effect?.getComputedTiming().progress ?? 1;
      if (!travel || progress === 1) return target;
      const { from } = travel;
      const mix = (start: number, end: number) => start + (end - start) * progress;
      return {
        left: mix(from.left, target.left), top: mix(from.top, target.top),
        width: mix(from.width, target.width), height: mix(from.height, target.height),
      };
    }

    function sync(instant = false) {
      if (!root || !marker) return;
      const active = root.querySelector<HTMLElement>(selected);
      if (!preference.matches || !active || !active.offsetWidth || !root.offsetWidth) {
        animation?.cancel();
        root.removeAttribute("data-af-traveling");
        root.removeAttribute("data-af-indicator");
        if (root.offsetWidth) positions.delete(group);
        state = undefined;
        return;
      }
      const next = { left: active.offsetLeft, top: active.offsetTop, width: active.offsetWidth, height: active.offsetHeight };
      if (samePosition(state?.target, next)) return;
      const now = performance.now();
      const cached = positions.get(group);
      const previous = cached && now - cached.time < 1200 ? cached : undefined;
      let travel: RailState["travel"];
      if (!instant) {
        if (previous && samePosition(previous.target, next)) {
          // A streamed route can replace its loading header mid-animation.
          travel = previous.travel;
        } else {
          const from = displayedPosition() ?? previous?.displayed ?? previous?.target;
          if (from?.width && from.height) travel = { from, startedAt: now };
        }
      }
      animation?.cancel();
      Object.assign(marker.style, {
        top: `${next.top}px`, left: `${next.left}px`, width: `${next.width}px`, height: `${next.height}px`,
      });
      root.setAttribute("data-af-indicator", "");
      state = { target: next, time: now, travel };
      positions.set(group, state);
      animation = undefined;
      if (!travel || now - travel.startedAt >= travelDuration) {
        root.removeAttribute("data-af-traveling");
        return;
      }

      const { from, startedAt } = travel;
      root.setAttribute("data-af-traveling", "");
      const effect = marker.animate({
        transform: [
          `translate(${from.left - next.left}px, ${from.top - next.top}px) scale(${from.width / next.width}, ${from.height / next.height})`,
          "none",
        ],
      }, { duration: travelDuration, easing: easingOut });
      effect.currentTime = now - startedAt;
      animation = effect;
      effect.onfinish = () => {
        if (animation === effect) root.removeAttribute("data-af-traveling");
      };
    }

    const changes = new MutationObserver(() => sync());
    const resize = new ResizeObserver(() => sync(true));
    changes.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-current", "aria-pressed", "aria-selected"] });
    resize.observe(root);
    const updatePreference = () => sync(true);
    preference.addEventListener("change", updatePreference);
    sync();
    return () => {
      if (state && positions.get(group) === state) {
        state.displayed = displayedPosition();
        state.time = performance.now();
      }
      animation?.cancel();
      root.removeAttribute("data-af-traveling");
      root.removeAttribute("data-af-indicator");
      changes.disconnect();
      resize.disconnect();
      preference.removeEventListener("change", updatePreference);
    };
  }, [group]);

  return <Element ref={element => { rail.current = element; }} className={`af-tab-rail ${className}`} aria-label={label}
    role={role ?? (Element === "div" ? "group" : undefined)}>
    <span className="af-tab-indicator" ref={indicator} aria-hidden="true" />
    {children}
  </Element>;
}
