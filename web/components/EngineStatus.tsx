"use client";

import { Localized } from "@/lib/i18n/Localized";

import { useEngineStatus } from "@/lib/engine";
import styles from "./EngineStatus.module.css";

export function EngineStatus() {
  const status = useEngineStatus();
  return <Localized>{<span className={styles.engine} role="status">Engine {status}</span>}</Localized>;
}
