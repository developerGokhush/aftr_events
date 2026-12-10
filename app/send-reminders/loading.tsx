import { LoadingArea, Skeleton, SkeletonFields } from "@/components/aftr/skeleton";

export default function Loading() {
  return <LoadingArea label="Loading event reminders">
    <div className="af-stack">
      <div className="af-sk-stack"><Skeleton width="62%" className="af-sk-admin-heading" /><Skeleton width="55%" height={13} /></div>
      <div className="af-panel af-stack af-reminders-unlock"><SkeletonFields count={1} /><Skeleton className="af-sk-button" /></div>
    </div>
  </LoadingArea>;
}
