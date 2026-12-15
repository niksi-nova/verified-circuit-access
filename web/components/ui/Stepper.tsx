
import { Localized } from "@/lib/i18n/Localized";
import { CheckIcon } from "@/components/ui/icons";
import styles from "./Stepper.module.css";

export interface StepItem {
  label: string;
}

/** Horizontal step indicator for a multi-step flow. `current` is a
 * 1-based step number. Announces progress via aria-current. */
export function Stepper({
  steps,
  current,
  className,
}: {
  steps: StepItem[];
  current: number;
  className?: string;
}) {
  return <Localized>{(
    <ol className={`${styles.list} ${className ?? ""}`}>
      {steps.map((step, index) => {
        const stepNumber = index + 1;
        const isCurrent = stepNumber === current;
        const isDone = stepNumber < current;
        return <Localized key={step.label}>{(
          <li
            key={step.label}
            className={`${styles.step} ${isCurrent ? styles.current : ""} ${isDone ? styles.done : ""}`}
            aria-current={isCurrent ? "step" : undefined}
          >
            <span className={styles.badge} aria-hidden="true">
              {isDone ? <CheckIcon width={18} height={18} /> : stepNumber}
            </span>
            {step.label}
          </li>
        )}</Localized>;
      })}
    </ol>
  )}</Localized>;
}
