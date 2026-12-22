"use client";

import Link from "next/link";
import { Archive, Copy, Ellipsis, Eye, Globe, Pencil, Trash2 } from "lucide-react";
import { useActionState, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { manageContentListing, manageEventListing } from "@/app/admin/actions";
import { ListingActionFields, listingDeletionText, listingLabel, listingPublication, type ListingKind } from "@/components/admin/listing-controls";
import { Feedback } from "@/components/forms/forms";
import { ProgressButton } from "@/components/ui/progress-button";

type Listing = { id: string; kind: ListingKind; title: string; published: boolean; edited?: string | null; cafeFilter?: string };

function DeleteListingDialog({ id, kind, title, published, edited, cafeFilter, onClose }: Listing & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const description = useId();
  const label = listingLabel(kind);
  const [result, action, pending] = useActionState(kind === "event" ? manageEventListing : manageContentListing, {});

  useEffect(() => {
    const panel = dialog.current;
    if (panel && !panel.open) panel.showModal();
  }, []);

  return <dialog ref={dialog} className="af-admin-delete-dialog" aria-labelledby={heading} aria-describedby={description}
    onClose={onClose} onCancel={event => { if (pending) event.preventDefault(); }}>
    <h2 id={heading}>Delete {title}?</h2>
    <p id={description}>{listingDeletionText(kind, published)}</p>
    <form action={action} className="af-form">
      <ListingActionFields id={id} kind={kind} edited={edited} cafeFilter={cafeFilter} intent="delete" />
      <div className="af-admin-listing-links">
        <button type="button" className="af-button af-outline" disabled={pending} onClick={() => dialog.current?.close()}>{published ? "Close" : "Cancel"}</button>
        {!published && <ProgressButton className="af-button af-admin-delete-button" pending={pending} busyLabel="Deleting…">Permanently delete {label}</ProgressButton>}
      </div>
      <Feedback result={result} />
    </form>
  </dialog>;
}

function positionMenu(button: HTMLButtonElement, panel: HTMLDivElement) {
  const gutter = 8;
  const gap = 5;
  const anchor = button.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  if (anchor.bottom <= 0 || anchor.top >= height || anchor.right <= 0 || anchor.left >= width) {
    panel.hidePopover();
    return;
  }
  const below = height - anchor.bottom - gap - gutter;
  const above = anchor.top - gap - gutter;
  const heightNeeded = panel.scrollHeight + panel.offsetHeight - panel.clientHeight;
  const openAbove = heightNeeded > below && above > below;
  panel.style.maxHeight = `${Math.max(0, openAbove ? above : below)}px`;
  panel.style.left = `${Math.max(gutter, Math.min(anchor.right - panel.offsetWidth, width - panel.offsetWidth - gutter))}px`;
  panel.style.top = `${openAbove ? anchor.top - gap - panel.offsetHeight : anchor.bottom + gap}px`;
}

export function ListingMenu({ id, kind, title, published, edited, cafeFilter, editHref }: Listing & { editHref: string }) {
  const menuId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLAnchorElement>(null);
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [result, action, pending] = useActionState(kind === "event" ? manageEventListing : manageContentListing, {});
  const status = listingPublication(kind, published);
  const PublicationIcon = published ? Archive : Globe;
  const duplicateHref = kind === "event" ? `/admin/events/new?from=${id}` : `${editHref}&view=duplicate`;

  useEffect(() => {
    const button = trigger.current;
    const target = panel.current;
    if (!open || !button || !target) return;
    const position = () => { if (target.matches(":popover-open")) positionMenu(button, target); };
    const resize = new ResizeObserver(position);
    resize.observe(target);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, { capture: true, passive: true });
    return () => {
      resize.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [open]);

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>("a[href], button:not(:disabled)")];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const last = items.length - 1;
    const target = event.key === "Home" ? 0 : event.key === "End" ? last : event.key === "ArrowUp"
      ? (index > 0 ? index - 1 : last) : (index < last ? index + 1 : 0);
    event.preventDefault();
    items[target]?.focus({ preventScroll: true });
  }

  return <>
    <button type="button" className="af-admin-listing-trigger" ref={trigger} popoverTarget={menuId} aria-controls={menuId}
      aria-expanded={open} aria-label={`Actions for ${title}`}><Ellipsis size={20} aria-hidden="true" /></button>
    <div className="af-admin-listing-menu" ref={panel} id={menuId} popover="auto" role="group" aria-label={`Actions for ${title}`}
      onKeyDown={moveFocus} onToggle={event => {
        const visible = event.currentTarget.matches(":popover-open");
        setOpen(visible);
        if (visible && trigger.current) {
          positionMenu(trigger.current, event.currentTarget);
          first.current?.focus({ preventScroll: true });
        }
      }}>
      <Link ref={first} href={`${editHref}${kind === "event" ? "?" : "&"}view=preview`} prefetch={false} onClick={() => panel.current?.hidePopover()}><Eye size={16} aria-hidden="true" /> View</Link>
      <Link href={editHref} prefetch={false} onClick={() => panel.current?.hidePopover()}><Pencil size={16} aria-hidden="true" /> Edit</Link>
      <Link href={duplicateHref} prefetch={false} onClick={() => panel.current?.hidePopover()}><Copy size={16} aria-hidden="true" /> Duplicate as draft</Link>
      <form action={action} onSubmit={event => { if (pending) event.preventDefault(); }}>
        <ListingActionFields id={id} kind={kind} edited={edited} cafeFilter={cafeFilter} intent={status.intent} />
        <button type="submit" aria-disabled={pending || undefined} aria-busy={pending || undefined}>
          <PublicationIcon size={16} aria-hidden="true" /> {pending ? "Updating…" : status.label}
        </button>
        <Feedback result={result} />
      </form>
      <button type="button" className="af-admin-listing-remove" disabled={pending} onClick={() => {
        panel.current?.hidePopover();
        setConfirming(true);
      }}><Trash2 size={16} aria-hidden="true" /> Delete</button>
    </div>
    {confirming && <DeleteListingDialog {...{ id, kind, title, published, edited, cafeFilter }} onClose={() => {
      setConfirming(false);
      trigger.current?.focus({ preventScroll: true });
    }} />}
  </>;
}
