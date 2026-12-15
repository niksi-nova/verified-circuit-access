
import { Localized } from "@/lib/i18n/Localized";
import { ScreenHeader } from "@/components/ScreenHeader";
import { ScreenShell } from "@/components/ScreenShell";
import { SettingsForm } from "./SettingsForm";

export default function SettingsPage() {
  return <Localized>{(
    <ScreenShell header={<ScreenHeader back={{ href: "/", label: "Home" }} title="Settings" />}>
      <SettingsForm />
    </ScreenShell>
  )}</Localized>;
}
