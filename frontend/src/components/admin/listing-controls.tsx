"use client";

import { useActionState } from "react";
import { manageContentListing, manageEventListing } from "@/app/admin/actions";
import { Feedback } from "@/components/forms/forms";
import { ProgressButton } from "@/components/ui/progress-button";
import { contentEntryLabels, type ContentKind } from "@/shared/aftr-model";

export type ListingKind = "event" | ContentKind;

export const listingLabel = (kind: ListingKind) => kind === "event" ? "event" : contentEntryLabels[kind];

export function listingPublication(kind: ListingKind, published: boolean) {
  if (!published) return { intent: "publish", label: "Publish" };
  return kind === "event" ? { intent: "archive", label: "Archive" } : { intent: "unpublish", label: "Unpublish" };
}

export function ListingActionFields({ id, kind, intent, edited, cafeFilter }: {
  id: string; kind: ListingKind; intent: string; edited?: string | null; cafeFilter?: string;
}) {
  return <>
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="kind" value={kind} />
    <input type="hidden" name="edited_at" value={edited ?? ""} />
    <input type="hidden" name="intent" value={intent} />
    {cafeFilter && <input type="hidden" name="cafe_filter" value={cafeFilter} />}
  </>;
}

export function listingDeletionText(kind: ListingKind, published: boolean) {
  if (published) return kind === "event" ? "Archive this event before deleting it." : `Unpublish this ${listingLabel(kind)} before deleting it.`;
  if (kind === "event") return "Permanently remove this event, its ticket tiers and its coupons. Events with bookings, checkouts or reminders stay archived.";
  if (kind === "cafe") return "Permanently remove this listing. Cafés with linked offers or reservations must stay unpublished.";
  if (kind === "offer") return "Permanently remove this offer. Offers with claimed passes must stay unpublished.";
  return `Permanently remove this ${listingLabel(kind)}.`;
}

export function ListingControls({ id, kind, published, edited }: {
  id: string; kind: ListingKind; published: boolean; edited?: string | null;
}) {
  const command = kind === "event" ? manageEventListing : manageContentListing;
  const [publicationResult, publication, updating] = useActionState(command, {});
  const [deletionResult, deletion, deleting] = useActionState(command, {});
  const status = listingPublication(kind, published);
  const label = listingLabel(kind);

  return <section className="af-panel af-admin-listing-controls" aria-label="Listing publication and deletion">
    <div><h2>Publication</h2><p>These actions apply to the saved listing.</p></div>
    <form action={publication} className="af-form af-admin-listing-form">
      <ListingActionFields id={id} kind={kind} edited={edited} intent={status.intent} />
      <ProgressButton className="af-button af-outline" busyLabel="Updating…" pending={updating} disabled={deleting}>
        {status.label} {label}
      </ProgressButton>
      <Feedback result={publicationResult} />
    </form>
    <details className="af-admin-listing-delete">
      <summary>Delete {label}</summary>
      <div className="af-admin-listing-confirm">
        <p>{listingDeletionText(kind, published)}</p>
        {!published &&
          <form action={deletion} className="af-form af-admin-listing-form">
            <ListingActionFields id={id} kind={kind} edited={edited} intent="delete" />
            <ProgressButton className="af-button af-admin-delete-button" busyLabel="Deleting…" pending={deleting} disabled={updating}>
              Permanently delete {label}
            </ProgressButton>
            <Feedback result={deletionResult} />
          </form>}
      </div>
    </details>
  </section>;
}
