export type FlagLevel = "needs check" | "no concern";

export interface ComponentFlags {
  component_id: string;
  level: FlagLevel;
  strong_flags: string[];
  weak_flags: string[];
  verifier_p_wrong: number | null;
  reasons: string[];
}

export interface BBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CircuitComponent {
  id: string;
  category: string;
  display_name?: string;
  bbox: BBox | null;
  flags: ComponentFlags;
}

export interface CircuitNet {
  id: string;
  label: string;
  fanout: number;
  components: string[];
}

export interface ExplanationSentence {
  text: string;
  components: string[];
  nets: string[];
}

export interface CircuitFlags {
  circuit: {
    no_ground: boolean;
    no_supply: boolean;
    rail_conflict: boolean;
  };
  flagged_count: number;
}

export interface Evaluation {
  evaluation_only: true;
  ned: number;
  ned_lower_bound: number;
  graph_isomorphic: boolean;
  connection_precision: number;
  connection_recall: number;
  true_error_count: number;
  true_error_component_ids: string[];
  note: string;
}

export interface BrailleOutput {
  table: string;
  brf: string;
  pages: string[];
}

export interface Circuit {
  id: string;
  image: string;
  image_width: number | null;
  image_height: number | null;
  components: CircuitComponent[];
  nets: CircuitNet[];
  flags: CircuitFlags;
  explanation: {
    layer1_overview: ExplanationSentence[];
    layer2_blocks: ExplanationSentence[];
    layer3_details: ExplanationSentence[];
  };
  flagged_count: number;
  evaluation?: Evaluation | null;
  braille?: BrailleOutput | null;
  tactile?: Record<"A4" | "Letter", { kind: "diagram" | "connections"; svg: string }>;
  netlist?: {
    components: { id: string; canonical_category: string }[];
    nets: { name: string; endpoints?: { component_id: string; terminal_name: string }[] }[];
  };
  image_url?: string;
  student_explanation?: {
    version: number;
    language: "en" | "kn";
    source: string;
    model: string | null;
    status: "offline" | "accepted" | "fallback";
    text: string;
    text_sha256: string;
    sections: { id: string; title: string; sentences: ExplanationSentence[] }[];
  };
  label_candidates?: { component_id: string; label: string; confidence: number; confirmed: boolean }[];
  confirmed_labels?: Record<string, string>;
  verification_note?: string;
  verifier_source?: string;
  warnings?: string[];
}

export type ReviewStatus = "unreviewed" | "needs-check" | "teacher-confirmed";

export type MetricsBlock = Record<string, unknown> | "not available";

export interface StatusData {
  pipeline: MetricsBlock;
  verifier: MetricsBlock;
  detector: MetricsBlock;
  crossing: MetricsBlock;
  orientation: MetricsBlock;
  verifier_note: string;
}
