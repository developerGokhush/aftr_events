import Link from "next/link";
import { Plus } from "lucide-react";
import { AdminError, AdminHeading } from "@/components/admin/admin-shell";
import { BackLink } from "@/components/ui/back-link";
import { EmptyState } from "@/components/ui/states";
import { backendRead } from "@/utils/api";
import type { AdminParams } from "./admin-pagination";
import { ContentForm, RedeemForm, SiteForm } from "@/components/admin/admin-forms";
import { ContentOrder } from "@/components/admin/content-order";
import { ListingControls } from "@/components/admin/listing-controls";
import { CafeVisit } from "@/components/dining/cafe-visit";
import { OfferCard } from "@/components/dining/offer-card";
import { CampaignCard, PackageCard, ServiceCard } from "@/components/marketing/marketing-cards";
import { TabRail } from "@/components/motion/tab-rail";
import { contentEntryLabels, contentKinds, contentLabels, uuidPattern, type ContentKind } from "@/shared/aftr-model";
import type { SiteItem } from "@/shared/aftr-public-model";
import { getSite } from "@/utils/public-content";

const sections = {
  cafe: { description: "Manage the venues shown in the Dine-In guide.", empty: "No cafés yet" },
  offer: { description: "Manage café offers and redeem passes.", empty: "No offers yet" },
  service: { description: "Manage the services featured on the Marketing page.", empty: "No services yet" },
  case: { description: "Manage the projects featured in your marketing portfolio.", empty: "No case studies yet" },
  package: { description: "Manage the packages displayed on the Marketing page.", empty: "No packages yet" },
} satisfies Record<ContentKind, { description: string; empty: string }>;

const contentHref = (kind: ContentKind) => `/admin?tab=content&kind=${kind}`;
const marketingCards = { service: ServiceCard, case: CampaignCard, package: PackageCard };

function ContentPreview({ entry, editHref, cafes }: { entry: SiteItem; editHref: string; cafes: SiteItem[] }) {
  const kind = entry.kind;
  const cafe = kind === "cafe";
  const label = contentEntryLabels[kind];
  const partner = kind === "offer" ? cafes.find(item => item.id === entry.cafe_id) : undefined;
  const MarketingCard = kind !== "cafe" && kind !== "offer" ? marketingCards[kind] : null;

  return <>
    <BackLink href={editHref}>Back to {label} editor</BackLink>
    <AdminHeading title={cafe ? entry.title : `${label[0].toUpperCase()}${label.slice(1)} preview`} description={cafe ? entry.locality || undefined : undefined}>
      <span className="af-admin-tag">Organizer preview</span>
    </AdminHeading>
    {partner && !partner.published && <p className="af-feedback">This offer appears on the website when its partner café is published.</p>}
    {cafe ? <>
      {entry.description && <p className="af-content-text">{entry.description}</p>}
      <div className="af-site af-admin-cafe-preview"><CafeVisit cafe={entry} /></div>
    </> : <div className="af-admin-content-preview">
      {kind === "offer" ? <OfferCard offer={entry} cafe={partner} preview /> :
        MarketingCard && <MarketingCard item={entry} preview />}
    </div>}
  </>;
}

export async function ContentPanel({ params }: { params: AdminParams }) {
  const kind = contentKinds.find(value => value === params.kind) ?? "cafe";
  const section = sections[kind];
  const label = contentEntryLabels[kind];
  const cafeFilter = kind === "offer" && typeof params.cafe === "string" && uuidPattern.test(params.cafe) ? params.cafe : undefined;
  const href = contentHref(kind) + (cafeFilter ? `&cafe=${cafeFilter}` : "");
  const isEditor = Boolean(params.edit) || params.view === "new";
  const duplicate = Boolean(params.edit) && params.view === "duplicate";
  const preview = Boolean(params.edit) && params.view === "preview";
  const response = await backendRead("organizer-content", { kind, cafe: duplicate ? undefined : cafeFilter }).catch(() => null);
  const [content, partners] = response ?? [];
  const entries = content?.data ?? [];
  const editing = entries.find(item => item.id === params.edit && (!cafeFilter || item.cafe_id === cafeFilter));
  const error = content?.error ?? (isEditor && kind === "offer" ? partners?.error : null);
  const unavailable = !response || Boolean(error);
  const loadError = <AdminError title="Site content couldn’t load" text={error?.code === "PGRST205" ? "Apply the AFTR platform migration to enable content storage." : undefined} />;

  if (isEditor) {
    const cafes = partners?.data ?? [];
    let item = editing;
    if (duplicate && editing) {
      const slugs = new Set(entries.map(entry => entry.slug));
      const base = editing.slug.slice(0, 125);
      let copy = 1;
      while (slugs.has(`${base}-copy${copy === 1 ? "" : `-${copy}`}`)) copy++;
      item = { ...editing, id: "", published: false, title: `${editing.title.slice(0, 145)} (copy${copy === 1 ? "" : ` ${copy}`})`,
        slug: `${base}-copy${copy === 1 ? "" : `-${copy}`}` };
    }
    const editHref = `${href}&edit=${editing?.id ?? ""}`;
    if (preview && editing && !unavailable) return <ContentPreview entry={editing} cafes={cafes} editHref={editHref} />;
    return <>
      <BackLink href={duplicate && editing ? editHref : href} className="af-admin-content-back">Back to {duplicate && editing ? `${label} editor` : contentLabels[kind]}</BackLink>
      <AdminHeading title={duplicate ? `Duplicate ${label}` : preview ? "Listing preview" : params.edit ? `Edit ${label}` : `Add ${label}`}
        description={duplicate && editing ? `Review the details copied from ${editing.title} and save the new draft.` : editing?.title} />
      {kind === "cafe" && editing && !duplicate && !preview && !unavailable && <nav className="af-admin-listing-links" aria-label="Café actions">
        <Link className="af-button af-button-small af-outline" href={`${editHref}&view=preview`} prefetch={false}>Preview listing</Link>
        {editing.published && <Link className="af-button af-button-small af-outline" href={`/dine-in/${editing.slug}`} prefetch={false}>View public page</Link>}
        <Link className="af-button af-button-small af-outline" href={`${editHref}&view=duplicate`} prefetch={false}>Duplicate as draft</Link>
        <Link className="af-button af-button-small af-outline" href={`${contentHref("offer")}&cafe=${editing.id}`} prefetch={false}>Manage offers</Link>
        <Link className="af-button af-button-small af-outline" href={`/admin/dining?cafe=${editing.id}`} prefetch={false}>View reservations</Link>
      </nav>}
      {unavailable ? loadError : params.edit && !editing ?
        <EmptyState compact title="This entry is unavailable" text="Choose an entry from the list to edit it." /> :
        kind === "offer" && cafes.length === 0 ?
          <EmptyState compact title="Add a partner café first" text="Every offer needs to be linked to a café." href={`${contentHref("cafe")}&view=new`} label="Add café" /> :
          <>
            {kind === "cafe" && editing && !duplicate && <ListingControls id={editing.id} kind="cafe" published={editing.published} />}
            <ContentForm key={`${kind}:${item?.id || "new"}:${String(item?.published)}`} kind={kind} item={item} cafes={cafes}
              cafeId={cafeFilter} backHref={duplicate && editing ? editHref : href} />
          </>}
    </>;
  }

  const published = entries.filter(entry => entry.published).length;
  const drafts = entries.length - published;
  return <>
    <AdminHeading title="Cafés & marketing" />
    {params.notice === "deleted" && <p className="af-feedback" role="status">{label[0].toUpperCase()}{label.slice(1)} deleted.</p>}
    <TabRail className="af-filters" group="admin-content-types" label="Content types">{contentKinds.map(key => <Link key={key} href={contentHref(key)} scroll={false} aria-current={kind === key ? "page" : undefined}>{contentLabels[key]}</Link>)}</TabRail>
    {unavailable ? loadError : <>
      <section className="af-panel af-admin-catalog" aria-labelledby="content-section-title">
        <div className="af-admin-heading">
          <div><h2 id="content-section-title">{cafeFilter ? `Offers at ${partners?.data?.find(cafe => cafe.id === cafeFilter)?.title ?? "this café"}` : contentLabels[kind]}</h2><p>{section.description}</p></div>
          <Link className="af-button af-black" href={`${href}&view=new`}><Plus size={16} aria-hidden="true" /> Add {label}</Link>
        </div>
        {cafeFilter && <nav className="af-admin-listing-links" aria-label="Offer filters">
          <Link className="af-button af-button-small af-outline" href={`${contentHref("cafe")}&edit=${cafeFilter}`}>Back to café editor</Link>
          <Link className="af-button af-button-small af-outline" href={contentHref("offer")} scroll={false}>View all offers</Link>
        </nav>}
        {entries.length > 0 ? <>
          <p className="af-admin-catalog-count">{entries.length} {entries.length === 1 ? "entry" : "entries"} · {published} published · {drafts} {drafts === 1 ? "draft" : "drafts"}</p>
          <ContentOrder key={href} kind={kind} href={href} cafeFilter={cafeFilter}
            entries={entries.map(({ id, title, published, locality, label }) => ({ id, title, published, locality, label }))} />
        </> : <EmptyState compact title={section.empty} />}
      </section>
      {kind === "offer" && <OfferRedemptionPanel />}
    </>}
  </>;
}

async function OfferRedemptionPanel() {
  const totals = await backendRead("organizer-claims").catch(() => null);
  const [claims, redeemed] = totals ?? [];
  return <section className="af-panel af-admin-offer-redemption" aria-labelledby="offer-redemption-title">
    <div className="af-admin-heading"><div><h2 id="offer-redemption-title">Offer redemption</h2><p>Enter a customer’s offer pass code to redeem it.</p></div></div>
    {!totals || claims?.error || redeemed?.error ? <AdminError title="Offer redemption totals couldn’t load" /> :
      <dl className="af-admin-redemption-totals">
        <div><dt>Claimed</dt><dd>{claims?.count ?? "—"}</dd></div>
        <div><dt>Redeemed</dt><dd>{redeemed?.count ?? "—"}</dd></div>
      </dl>}
    <RedeemForm />
  </section>;
}

export async function SiteSettingsPanel() {
  const { settings, unavailable } = await getSite();
  return <><AdminHeading title="Site settings" description="Edit the home page, about page and public contact details." />
    {unavailable ? <AdminError title="Site settings couldn’t load" /> : <section className="af-panel af-admin-settings"><SiteForm settings={settings} /></section>}
  </>;
}
