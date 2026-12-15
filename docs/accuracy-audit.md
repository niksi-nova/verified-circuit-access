# Circuit accuracy audit and grounded explanations

Audit date: 15 December 2026. This is a diagnosis of the existing pipeline,
not a claim that the detector or wire tracing has been retrained.

## Evidence

The reproducible artifact is `results/audit/circuit-accuracy.json`. It covers
122 saved predictions from `results/m2/pipeline/20261111T171400Z`, with the
associated verifier run `results/m2/verifier/20261111T171904Z`.

| Measure | Recorded result | What it means |
| --- | ---: | --- |
| Component count match | 97.541% | Count alone does not establish correct classes or terminals. |
| Graph isomorphism | 31.967% | About one third of complete graphs match the reference topology. |
| Mean connection precision | 74.180% | Macro average across circuits. |
| Mean connection recall | 77.411% | Macro average across circuits. |
| Verifier recall at threshold 0.5 | 15.728% | Most erroneous components are not caught by the learned checker alone. |
| Verifier AUROC | 0.6577 | Ranking performance, not the chance a particular circuit is correct. |
| Circuits with lost rail names | 21 | Topology scoring can overlook a missing ground/supply name. |
| Error components unflagged by the combined display policy | 330 | Uses component errors in the saved alignments and current strong-rule/verifier flag policy. |

These are results on the existing evaluation data, not a new independent test
set or a general accuracy guarantee. Component-level uncertainty is not a
calibrated confidence score for the entire circuit.

A fresh run of the seven bundled examples reproduced exact reference topology
for 002, 003, 014, 015, 019 and 085. Diagram 095 still failed, with connection
precision 0.5833 and recall 0.6364; its recorded problems include MOS body and
drain terminal connections. This is a regression check on known images, not
an estimate of performance on unseen textbook images.

## The supplied differential-amplifier example

The corresponding evaluation image is 015. Its five MOS transistors and bias
source, and its graph topology, match the reference. However, predicted
`net29` corresponds to reference `VDD`; the supply name was not recovered.
The old text turned that limitation into “No supply net was found.”

Graph isomorphism allows net renaming, which explains how the topology score
can be perfect while the description misses the supply. Circuit 015's C IDs
are generated identifiers, not the printed M1–M5 labels. No OCR text should be
silently treated as a confirmed printed label.

## Implemented changes

- Missing rails are described as **not identified**, and may still be present.
- Unflagged components are no longer presented as confirmed or “no concern.”
- Out-of-fold verifier probabilities are reused only if the actual graph and
  feature rows match the evaluated prediction; matching C IDs is insufficient.
- A differential-pair candidate requires both gate connections to exist.
- A new closed fact bank describes inventory, possible blocks, a guided
  walkthrough, terminal connections and uncertainties. Positional names help
  distinguish unlabelled components without inventing printed labels.
- Optional local Tesseract OCR provides nearby, class-compatible label
  suggestions. Ambiguous suggestions are withheld. A teacher can confirm or
  correct labels in Review; confirmed labels update the same explanation used
  by the reader and exports.
- Gemini receives the fact bank, not the image or reference answers. It returns
  an ordering of fact IDs within five fixed sections. No free-form model prose
  enters the student output. Every fact, including uncertainty, must occur
  exactly once in its assigned section. Unknown, duplicate, missing or moved
  IDs reject the plan. Schema compliance alone is not factual verification.
- Invalid plans, configuration failures and API failures fall back to the
  deterministic explanation. There is one bounded 30-second request, no
  automatic retry loop, and no API key in browser code or request URLs.
- Displayed sentences, “Now speaking,” automatic narration, downloaded text
  and Liblouis BRF share the accepted explanation. Old cached results are
  upgraded offline on read; stale BRF is replaced or withheld. “Simplify
  explanation” explicitly regenerates a saved result with the configured
  provider without rerunning the detector.

The real model-to-Gemini-to-Liblouis check for 015 is saved separately in
`results/audit/015-student.json`. It records an accepted Gemini plan, actual
braille output and OCR suggestions. It does not assert teacher approval.

## Configuration and use

Put credentials in the repository-root `.env`, which is gitignored:

```dotenv
VCA_EXPLANATION_PROVIDER=auto
GEMINI_API_KEY=your_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

The configured model was verified with the account during this work. Model
availability can change; select another available `generateContent` model if
needed. `offline` disables external calls. `auto` enables Gemini only when
both the key and model are configured. `gemini` requires them explicitly.
The provider protocol allows another provider to be implemented without
changing the fact validation or output pipeline; an actual local LLM provider
is not included.

Restart `scripts/serve_api.py` after changing `.env`. New analyses use the
configured provider automatically. For saved analyses, choose **Simplify
explanation**. In Review, open **Confirm labels from the drawing**, check
suggestions against the scan, and select **Save checked labels**. Confirming
labels regenerates the offline facts; Simplify can arrange them again.

The student explanations currently use English. Kannada UI labels do not
constitute a reviewed Kannada circuit explanation or Kannada braille output.

The Gemini transport follows the official
[structured-output documentation](https://aistudio.google.com/docs/structured-output).
No Gemini SDK or additional runtime Python dependency was required.

## Reproduce and test

```sh
.venv/bin/python scripts/audit_circuits.py --live 002,003,014,015,019,085,095
.venv/bin/pytest tests/explain tests/api tests/test_braille.py tests/verify -q
npm --prefix web run test
npm --prefix web run typecheck
```

The audit's live mode disables cloud explanation calls so extraction
comparisons remain independent of language generation. Its artifacts do not
alter model weights, reference labels, saved uploads or old evaluation runs.

## Remaining model work

1. Create an independently annotated, held-out set of intended student uploads,
   including photographed pages, scans, and simpler electrical circuits.
2. Track symbol class, terminal assignment, crossing/junction interpretation,
   rail naming and printed-label accuracy separately. Report uncertainty and
   confidence intervals, rather than count match alone.
3. Prioritize rail recognition and four-terminal MOS/body tracing from the
   observed failures; measure each change with the same reproducible audit.
4. Recalibrate verifier operating points on held-out data, balancing missed
   errors against teacher workload. Do not choose a lower threshold merely to
   make a recall number look better on the existing evaluation data.
5. Have electrical teachers and blind/low-vision students assess factual
   correctness and comprehension. A valid fact plan cannot repair an incorrect
   extracted graph or establish educational usability by itself.

## Reader controls

The result reader places its explanation and controls on the left and the
diagram on the right, stacking them on narrow screens. **Download braille
(.brf)** downloads the current generated BRF directly from the reader.
**Reading voice** lists available voices for the explanation's language and
remembers the selection in this browser. English narration prefers Samantha
when available, with compatible installed voices as fallbacks; neutral pitch
and the existing speed controls are retained. Voice availability and sound
depend on the browser and operating system.

On macOS, result narration now uses the local system voice to generate PCM WAV
audio. This makes the selected voice independent of the browser's speech
synthesis voice mapping. Other platforms use the browser voices. **Test voice**
previews the selection; playback controls and Now speaking are above the text,
with the source note and Simplify control in a compact footer. Upcoming
narration is prefetched to preserve prompt automatic continuation.
