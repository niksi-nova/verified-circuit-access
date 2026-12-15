import { Button } from "@/components/ui/Button";
import type { Circuit } from "@/lib/types";
import buttonStyles from "@/components/ui/Button.module.css";

export function BrailleDownload({ circuit }: { circuit: Circuit }) {
  if (!circuit.braille) {
    return <Button variant="secondary" disabled title="Braille has not been generated for this result.">
      Braille unavailable
    </Button>;
  }
  return (
    <a
      className={`${buttonStyles.button} ${buttonStyles.secondary}`}
      href={`data:application/octet-stream;charset=us-ascii,${encodeURIComponent(circuit.braille.brf)}`}
      download={`circuit-${circuit.id}.brf`}
    >
      Download braille (.brf)
    </a>
  );
}
