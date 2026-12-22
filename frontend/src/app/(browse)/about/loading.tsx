import styles from "@/components/about/about.module.css";
import { PublicLoadingContent } from "@/components/layout/site";
import { LoadingArea, Skeleton, SkeletonCards, SkeletonLines } from "@/components/ui/skeleton";

export default function Loading() {
  return <PublicLoadingContent>
    <LoadingArea label="Loading About AFTR">
      <div className={`af-wrap ${styles.hero}`}>
        <div className="af-sk-stack">
          <Skeleton width={158} height={24} className="af-sk-pill" />
          <Skeleton width="95%" className="af-sk-display" />
          <Skeleton width="70%" className="af-sk-display" />
          <SkeletonLines />
          <div className="af-sk-pills"><Skeleton className="af-sk-button" /><Skeleton className="af-sk-button" /></div>
        </div>
        <Skeleton className={`${styles.photo} af-sk-image`} />
      </div>
      <div className={styles.overview}>
        <div className="af-wrap af-section af-sk-stack">
          <Skeleton width="min(75%, 410px)" className="af-sk-h1" />
          <SkeletonCards kind="panel" />
        </div>
      </div>
    </LoadingArea>
  </PublicLoadingContent>;
}
