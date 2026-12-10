import { LoadingArea, Skeleton, SkeletonRows } from "@/components/aftr/skeleton";

export default function Loading() {
  return <LoadingArea label="Loading the ticket scanner">
    <div className="af-workflow-split">
      <div className="af-scanner-camera af-sk-dark"><Skeleton width={72} height={72} className="af-sk-pill" /></div>
      <div className="af-panel af-sk-stack"><Skeleton width="47%" height={24} /><SkeletonRows count={1} /></div>
    </div>
  </LoadingArea>;
}
