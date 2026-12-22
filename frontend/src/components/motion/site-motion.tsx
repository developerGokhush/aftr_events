"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { trackCursorRing } from "./cursor-ring";
import { animateSharedImage, captureSharedImage, type SharedImage } from "./shared-image";
import { durations, easingOut, motionQuery } from "./tokens";

export function SiteMotion() {
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const image = useRef<SharedImage | undefined>(undefined);

  useEffect(trackCursorRing, []);

  useEffect(() => {
    if (!Element.prototype.animate) return;
    const preference = window.matchMedia(motionQuery);
    const capture = (event: MouseEvent) => {
      image.current = preference.matches ? captureSharedImage(event) : undefined;
    };
    document.addEventListener("click", capture, true);
    return () => {
      document.removeEventListener("click", capture, true);
    };
  }, []);

  useLayoutEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    if (!Element.prototype.animate) return;
    const preference = window.matchMedia(motionQuery);
    if (!preference.matches) return;

    let effect: Animation | undefined;
    let animatedContent: HTMLElement | undefined;
    let cleanupImage: (() => void) | undefined;
    const snapshot = image.current;
    image.current = undefined;
    const updates = new MutationObserver(enter);
    function enter() {
      const main = Array.from(document.querySelectorAll("main")).find(
        element => element.getClientRects().length > 0,
      );
      if (!main) return;
      const loading = main.hasAttribute("data-af-route-loading");
      if (!loading && main.querySelector(":scope > [data-loading]:only-child")) return;

      // The event page has fixed booking controls on mobile. Fade its title only.
      const content = main.matches(".af-detail") ? main.querySelector<HTMLElement>(".af-event-title") : main;
      if (!content || content === animatedContent) return;
      effect?.cancel();
      animatedContent = content;
      effect = content.animate({ opacity: [loading ? 0.86 : 0.72, 1] }, {
        duration: loading ? 160 : durations.route * 1000,
        easing: easingOut,
      });
      if (loading) return;
      updates.disconnect();
      cleanupImage = animateSharedImage(snapshot, main, pathname);
    }

    // Wait for the destination when Next.js streams a route-level loading skeleton.
    updates.observe(document.body, { subtree: true, childList: true });
    enter();

    const cancel = () => {
      updates.disconnect();
      effect?.cancel();
      cleanupImage?.();
    };
    preference.addEventListener("change", cancel);
    return () => {
      preference.removeEventListener("change", cancel);
      cancel();
    };
  }, [pathname]);

  return null;
}
