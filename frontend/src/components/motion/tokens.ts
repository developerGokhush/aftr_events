export const motionQuery = "(prefers-reduced-motion: no-preference)";
export const easeOut = [0.22, 1, 0.36, 1] as const;
export const easingOut = `cubic-bezier(${easeOut.join(",")})`;
export const durations = { route: 0.38, shared: 0.38 };
export const gentleSpring = { type: "spring" as const, stiffness: 400, damping: 35, mass: 0.8 };
