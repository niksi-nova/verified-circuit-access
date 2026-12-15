
import { Localized } from "@/lib/i18n/Localized";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./Button.module.css";

export type ButtonVariant = "primary" | "secondary" | "icon" | "success";

export function Button({
  variant = "primary",
  icon,
  children,
  className,
  ...rest
}: {
  variant?: ButtonVariant;
  icon?: ReactNode;
  children?: ReactNode;
  className?: string;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <Localized>{(
    <button
      type="button"
      className={`${styles.button} ${styles[variant]} ${className ?? ""}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )}</Localized>;
}
