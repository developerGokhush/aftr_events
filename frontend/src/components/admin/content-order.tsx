"use client";

import Link from "next/link";
import { useId, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { GripVertical } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import { reorderContent } from "@/app/admin/actions";
import { gentleSpring } from "@/components/motion/tokens";
import { useMotionPreference } from "@/components/motion/use-motion-preference";
import { Feedback } from "@/components/forms/forms";
import { ListingMenu } from "@/components/admin/listing-menu";
import { ProgressButton } from "@/components/ui/progress-button";
import type { FormResult } from "@/shared/aftr-forms";
import type { ContentKind } from "@/shared/aftr-model";
import type { SiteItem } from "@/shared/aftr-public-model";

type Entry = Pick<SiteItem, "id" | "title" | "published" | "locality" | "label">;

function ContentStatus({ published }: { published: boolean }) {
  return <span className="af-admin-tag af-admin-status" data-tone={published ? "positive" : "neutral"}>{published ? "Published" : "Draft"}</span>;
}

function ContentLink({ entry, href, kind, cafeFilter }: { entry: Entry; href: string; kind: ContentKind; cafeFilter?: string }) {
  const details = [entry.label, entry.locality].filter(Boolean).join(" · ");
  const editor = `${href}&edit=${entry.id}`;
  return <li className="af-admin-content-row">
    <Link href={editor} prefetch={false} aria-label={`Edit ${entry.title}, ${entry.published ? "published" : "draft"}`}>
      <b>{entry.title}</b>{details && <small className="af-admin-record-meta">{details}</small>}
    </Link>
    <ContentStatus published={entry.published} />
    <div className="af-admin-row-actions">
      <ListingMenu id={entry.id} kind={kind} title={entry.title} editHref={editor} published={entry.published} cafeFilter={cafeFilter} />
    </div>
  </li>;
}

function OrderRow({ entry, index, total, instructions, pending, motion, move }: {
  entry: Entry; index: number; total: number; instructions: string; pending: boolean; motion: boolean;
  move: (index: number, next: number) => void;
}) {
  const controls = useDragControls();
  const [dragging, setDragging] = useState(false);

  function handleKey(event: KeyboardEvent<HTMLButtonElement>) {
    const next = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: total - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    move(index, next);
  }

  return <Reorder.Item value={entry.id} dragControls={controls} dragListener={false} dragMomentum={false}
    tabIndex={-1} layout="position" whileDrag={motion ? { scale: 1.015 } : undefined}
    transition={motion ? gentleSpring : { duration: 0 }}
    onDragStart={() => setDragging(true)} onDragEnd={() => setDragging(false)}
    className="af-order-row" data-dragging={dragging || undefined}>
    <button type="button" className="af-order-handle" disabled={pending} aria-label={`Move ${entry.title}, position ${index + 1} of ${total}`}
      aria-describedby={instructions} onKeyDown={handleKey} onPointerDown={event => controls.start(event, { distanceThreshold: 4 })}>
      <GripVertical size={16} aria-hidden="true" />
    </button>
    <span className="af-admin-row"><b>{entry.title}</b><ContentStatus published={entry.published} /></span>
  </Reorder.Item>;
}

export function ContentOrder({ entries, kind, href, cafeFilter }: { entries: Entry[]; kind: ContentKind; href: string; cafeFilter?: string }) {
  const [draft, setDraft] = useState<{ source: string[]; sorted: string[] }>();
  const [result, setResult] = useState<FormResult>({});
  const [position, setPosition] = useState("");
  const [pending, startTransition] = useTransition();
  const saving = useRef(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const instructions = useId();
  const motion = useMotionPreference();
  const source = entries.map(entry => entry.id);
  const editing = draft && source.length === draft.source.length && source.every((id, index) => id === draft.source[index]);
  const order = editing ? draft.sorted : source;
  const changed = order.some((id, index) => id !== source[index]);
  const byId = new Map(entries.map(entry => [entry.id, entry]));

  function update(sorted: string[]) {
    setDraft({ source, sorted });
    setResult({});
  }

  function move(index: number, next: number) {
    if (next < 0 || next >= order.length || index === next) return;
    const sorted = [...order];
    const [id] = sorted.splice(index, 1);
    sorted.splice(next, 0, id);
    update(sorted);
    setPosition(`${byId.get(id)?.title} moved to position ${next + 1} of ${order.length}.`);
  }

  function save() {
    if (!changed || saving.current) return;
    const form = new FormData();
    form.set("kind", kind);
    order.forEach((id, index) => form.append("position", `${source[index]}:${id}`));
    saving.current = true;
    startTransition(async () => {
      try {
        const response = await reorderContent(form);
        setResult(response);
        if (!response.error) {
          setDraft(undefined);
          requestAnimationFrame(() => toggle.current?.focus({ preventScroll: true }));
        }
      } catch {
        setResult({ error: "The content order couldn’t be saved. Try again." });
      } finally {
        saving.current = false;
      }
    });
  }

  return <>
    {!cafeFilter && entries.length >= 2 && entries.length < 500 && <div className="af-order-toolbar">
      <button ref={toggle} type="button" className="af-button af-button-small af-outline" disabled={pending} aria-expanded={Boolean(editing)}
        onClick={() => {
          setPosition("");
          if (editing) { setDraft(undefined); setResult({}); }
          else update(source);
        }}>{editing ? "Cancel" : "Reorder entries"}</button>
      {editing && <ProgressButton type="button" className="af-button af-button-small af-black" onClick={save}
        disabled={!changed} pending={pending} busyLabel="Saving…">Save order</ProgressButton>}
    </div>}
    {editing ? <>
      <p id={instructions} className="af-order-hint">Drag the handles or use the up and down arrow keys to reorder.</p>
      <Reorder.Group axis="y" as="ul" className="af-admin-list" values={order} onReorder={update} aria-label="Content order">
        {order.map((id, index) => <OrderRow key={id} entry={byId.get(id)!} index={index} total={order.length} instructions={instructions}
          pending={pending} motion={motion} move={move} />)}
      </Reorder.Group>
      <p className="sr-only" role="status">{position}</p>
    </> : <ul className="af-admin-list af-admin-content-list">
      {entries.map(entry => <ContentLink key={entry.id} entry={entry} href={href} kind={kind} cafeFilter={cafeFilter} />)}
    </ul>}
    <Feedback result={result} />
  </>;
}
