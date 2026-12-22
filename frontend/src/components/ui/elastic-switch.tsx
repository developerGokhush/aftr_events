import type { ComponentPropsWithoutRef, ReactNode } from "react";

export function ElasticSwitch({ children, ...input }: Omit<ComponentPropsWithoutRef<"input">, "type" | "role"> & { children: ReactNode }) {
  return <label className="af-switch">
    <input {...input} type="checkbox" role="switch" />
    <span className="af-switch-track" aria-hidden="true"><span /></span>
    <span>{children}</span>
  </label>;
}
