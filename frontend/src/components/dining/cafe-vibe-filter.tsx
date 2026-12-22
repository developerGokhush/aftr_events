"use client";

import Form from "next/form";

export function CafeVibeFilter({ area, vibe, vibes }: { area?: string; vibe: string; vibes: string[] }) {
  return <Form action="/dine-in" scroll={false} className="af-cafe-vibe-filter">
    {area && <input type="hidden" name="area" value={area} />}
    <select aria-label="Café vibe" name="vibe" key={vibe} defaultValue={vibe}
      onChange={event => event.currentTarget.form?.requestSubmit()}>
      <option value="">All Café Vibes</option>
      {vibes.map(label => <option key={label} value={label}>{label}</option>)}
    </select>
    <noscript><button className="af-button af-outline af-button-small" type="submit">Apply</button></noscript>
  </Form>;
}
