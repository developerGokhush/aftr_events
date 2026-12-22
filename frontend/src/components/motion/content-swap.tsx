"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { easingOut, motionQuery } from "./tokens";

export function ContentSwap({ children }: { children: ReactNode }) {
  const shell = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const frame = shell.current;
    const inner = content.current;
    if (!frame || !inner || !window.ResizeObserver || !frame.animate) return;
    const preference = window.matchMedia(motionQuery);
    let width = inner.offsetWidth;
    let height = inner.offsetHeight;
    let animation: Animation | undefined;

    function stop() {
      animation?.cancel();
      animation = undefined;
      frame?.removeAttribute("data-resizing");
    }

    const changes = new ResizeObserver(() => {
      const nextWidth = inner.offsetWidth;
      const nextHeight = inner.offsetHeight;
      if (width === nextWidth && height === nextHeight) return;
      const from = animation ? frame.getBoundingClientRect().height : height;
      const resize = preference.matches && width === nextWidth && from > 0 && nextHeight > 0;
      width = nextWidth;
      height = nextHeight;
      stop();
      if (!resize || Math.abs(nextHeight - from) < 2) return;

      frame.setAttribute("data-resizing", "");
      const effect = frame.animate({ height: [`${from}px`, `${nextHeight}px`] }, {
        duration: 240,
        easing: easingOut,
      });
      animation = effect;
      effect.onfinish = () => { if (animation === effect) stop(); };
    });
    changes.observe(inner);
    preference.addEventListener("change", stop);
    return () => {
      changes.disconnect();
      preference.removeEventListener("change", stop);
      stop();
    };
  }, []);

  return <div ref={shell} className="af-content-swap"><div ref={content} className="af-content-swap-inner">{children}</div></div>;
}
