
import { Localized } from "@/lib/i18n/Localized";
import type { ReviewStatus } from "@/lib/types";
import { CheckIcon, FlagIcon, MachineReadIcon } from "@/components/ui/icons";
import styles from "./StatusStamp.module.css";

const LABELS: Record<ReviewStatus, string> = {
  unreviewed: "Machine-read",
  "needs-check": "Needs check",
  "teacher-confirmed": "Teacher-confirmed",
};

const CLASS: Record<ReviewStatus, string> = {
  unreviewed: styles.unreviewed,
  "needs-check": styles.needsCheck,
  "teacher-confirmed": styles.confirmed,
};

const ICON: Record<ReviewStatus, typeof CheckIcon> = {
  unreviewed: MachineReadIcon,
  "needs-check": FlagIcon,
  "teacher-confirmed": CheckIcon,
};

export function StatusStamp({ status }: { status: ReviewStatus }) {
  const StampIcon = ICON[status];
  return <Localized>{(
    <span className={`${styles.stamp} ${CLASS[status]}`}>
      <StampIcon width={16} height={16} />
      {LABELS[status]}
    </span>
  )}</Localized>;
}
