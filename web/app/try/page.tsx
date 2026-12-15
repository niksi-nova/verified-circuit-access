
import { Localized } from "@/lib/i18n/Localized";
import { Suspense } from "react";
import { TryFlow } from "./TryFlow";

export default function TryPage() {
  return <Localized>{(
    <Suspense fallback={<p role="status">Opening Try it…</p>}>
      <TryFlow />
    </Suspense>
  )}</Localized>;
}
