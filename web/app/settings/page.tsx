import { SettingsForm } from "./SettingsForm";
import styles from "./page.module.css";

export default function SettingsPage() {
  return (
    <div className={styles.wrap}>
      <h1>Settings</h1>
      <p>
        These preferences are saved in this browser only, and apply across every
        screen.
      </p>
      <SettingsForm />
    </div>
  );
}
