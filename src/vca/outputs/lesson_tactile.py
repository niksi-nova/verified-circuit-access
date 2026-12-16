"""Print-sized tactile lesson schematics with real vector braille dots.

Layouts follow the prepared lesson figures and text, never model predictions.
Numbers next to parts refer to the separate braille key pages. Teacher figure
issues remain in the review desk; these tactile versions need specialist review.
"""

from __future__ import annotations

import io
import zipfile
from html import escape

from vca.outputs.braille import translate


# Each symbol: part id, symbol, x/y (millimetres), rotation, braille-label x/y.
def p(part, kind, x, y, angle=0, label=None):
    return (part, kind, x, y, angle, *(label or (x - 6, y - 14)))


def layout(wires, *parts, extra=""):
    return {"wires": wires, "parts": parts, "extra": extra}


LAYOUTS = {
    "easy-01-basic-closed-circuit": layout(
        "M15 20H165V80H15Z",
        p("cell", "cell", 85, 20),
        p("bulb", "bulb", 50, 80, label=(43, 91)),
        p("key", "switch", 115, 80, label=(108, 91)),
        p("ammeter", "meter", 165, 50, 90, (145, 44)),
    ),
    "easy-02-ohms-law-circuit": layout(
        "M15 40H165V90H15ZM100 40V15H140V40",
        p("battery", "cell", 45, 90, label=(38, 101)),
        p("ammeter", "meter", 50, 40),
        p("resistor", "resistor", 120, 40),
        p("voltmeter", "meter", 120, 15, label=(143, 7)),
        p("rheostat", "rheostat", 120, 90, label=(113, 101)),
    ),
    "easy-03-two-resistors-series": layout(
        "M15 30H165V85H15Z",
        p("battery", "cell", 85, 85, label=(78, 96)),
        p("r1", "resistor", 65, 30),
        p("r2", "resistor", 120, 30),
    ),
    "easy-04-two-resistors-parallel": layout(
        "M15 50H45V25H140V50H165V90H15ZM45 50V65H140V25",
        p("battery", "cell", 85, 90, label=(78, 101)),
        p("r1", "resistor", 90, 25),
        p("r2", "resistor", 90, 65, label=(83, 76)),
        p("x", "junction", 45, 50, label=(24, 35)),
        p("y", "junction", 140, 50, label=(147, 38)),
    ),
    "easy-05-fuse-circuit": layout(
        "M15 25H165V85H15Z",
        p("source", "cell", 55, 85, label=(48, 96)),
        p("fuse", "fuse", 85, 25),
        p("load", "resistor", 120, 85, label=(113, 96)),
    ),
    "medium-01-three-resistors-series": layout(
        "M15 45H165V95H15ZM25 45V15H55V45M70 45V15H100V45M115 45V15H145V45",
        p("battery", "cell", 45, 95, label=(38, 106)),
        p("key", "switch", 115, 95, label=(108, 106)),
        p("ammeter", "meter", 165, 70, 90, (145, 65)),
        p("r1", "resistor", 40, 45, label=(34, 55)),
        p("r2", "resistor", 85, 45, label=(79, 55)),
        p("r3", "resistor", 130, 45, label=(124, 55)),
        p("v1", "meter", 40, 15),
        p("v2", "meter", 85, 15),
        p("v3", "meter", 130, 15),
    ),
    "medium-02-three-resistors-parallel": layout(
        "M15 50H45V15H155V85H45V15M45 50H155M45 85H155M15 50V110H170V50H155",
        p("battery", "cell", 90, 110, label=(82, 94)),
        p("a", "meter", 25, 50, label=(14, 62)),
        p("a1", "meter", 70, 15),
        p("a2", "meter", 70, 50),
        p("a3", "meter", 70, 85),
        p("r1", "resistor", 120, 15),
        p("r2", "resistor", 120, 50),
        p("r3", "resistor", 120, 85),
    ),
    "medium-03-series-parallel-a": layout(
        "M15 45H75V20H150V70H75V45M75 70H150M150 45H170V100H15Z",
        p("battery", "cell", 85, 100, label=(78, 84)),
        p("r4", "resistor", 45, 45),
        p("r8a", "resistor", 115, 20),
        p("r8b", "resistor", 115, 70, label=(108, 81)),
    ),
    "medium-04-series-parallel-b": layout(
        "M15 45H40V20H155V70H40V45M40 70H155M155 45H175V100H15Z",
        p("battery", "cell", 90, 100, label=(83, 84)),
        p("r10", "resistor", 70, 20),
        p("r20", "resistor", 125, 20),
        p("r5", "resistor", 70, 70, label=(63, 81)),
        p("r25", "resistor", 125, 70, label=(118, 81)),
    ),
    "medium-05-joule-heating": layout(
        "M15 45H165V95H15ZM55 45V15H95V45",
        p("battery", "cell", 45, 95, label=(38, 106)),
        p("rheostat", "rheostat", 120, 95, label=(113, 106)),
        p("ammeter", "meter", 140, 45),
        p("coil", "resistor", 75, 45, label=(68, 57)),
        p("voltmeter", "meter", 75, 15),
        extra='<rect x="54" y="34" width="42" height="23"/>',
    ),
    "medium-06-domestic-circuit": layout(
        "M10 15H175M10 45H175M10 75H175M145 45V100M151 75V100M169 45V100M175 75V100",
        p("live", "wire", 20, 45, label=(12, 32)),
        p("neutral", "wire", 20, 75, label=(12, 84)),
        p("earth", "wire", 20, 15),
        p("fuse", "fuse", 47, 45),
        p("meter", "box", 82, 60, label=(75, 84)),
        p("mainswitch", "box", 115, 60, label=(108, 84)),
        p("socket", "box", 148, 104, label=(140, 113)),
        p("load", "box", 172, 104, label=(166, 113)),
    ),
    "medium-07-oersted-experiment": layout(
        "M15 25H165V90H15Z",
        p("battery", "cell", 55, 90, label=(48, 101)),
        p("key", "switch", 125, 90, label=(118, 101)),
        p("wire", "wire", 90, 25),
        p("needle", "compass", 90, 55, label=(108, 49)),
    ),
    "medium-08-electromagnetic-induction": layout(
        "M35 25V95H80V25M115 25V95H160V25",
        p("coil1", "coil", 57.5, 25),
        p("battery", "cell", 45, 95, label=(38, 106)),
        p("key", "switch", 70, 95, label=(67, 78)),
        p("coil2", "coil", 137.5, 25),
        p("galvanometer", "meter", 137.5, 95, label=(130, 106)),
        extra='<rect x="27" y="15" width="141" height="20"/>',
    ),
    "medium-09-factors-affecting-resistance": layout(
        "M25 15H145M25 40H145M25 65H145M15 90H165V115H15Z",
        p("battery", "cell", 50, 115, label=(43, 100)),
        p("key", "switch", 100, 115, label=(93, 100)),
        p("ammeter", "meter", 165, 100, 90, (145, 94)),
        p("w1", "wire", 85, 15),
        p("w2", "wire", 85, 40),
        p("w3", "wire", 85, 65),
        p("w4", "wire", 85, 90),
    ),
    "medium-10-solenoid": layout(
        "M15 25H67.5M112.5 25H165V90H15V25",
        p("solenoid", "coil", 90, 25),
        p("battery", "cell", 55, 90, label=(48, 101)),
        p("key", "switch", 125, 90, label=(118, 101)),
    ),
    "hard-01-ladder-network": layout(
        "M15 25H165V100H15ZM85 25V100M130 25V65H165M130 65V25",
        p("battery", "cell", 55, 100, label=(48, 111)),
        p("ammeter", "meter", 15, 65, 90, (24, 57)),
        p("r1", "resistor", 50, 25),
        p("r2", "resistor", 85, 65, 90, (63, 56)),
        p("r3", "resistor", 110, 25),
        p("r4", "resistor", 130, 45, 90, (110, 42)),
        p("r5", "resistor", 165, 45, 90, (146, 42)),
    ),
    "hard-02-balanced-bridge": layout(
        "M20 50L90 10L160 50L90 90ZM90 10V90M20 50V115H160V50",
        p("battery", "cell", 90, 115, label=(83, 100)),
        p("ab", "resistor", 55, 30, -30, (34, 14)),
        p("bc", "resistor", 125, 30, 30, (132, 14)),
        p("ad", "resistor", 55, 70, 30, (34, 81)),
        p("dc", "resistor", 125, 70, -30, (132, 81)),
        p("bd", "resistor", 90, 50, 90, (101, 44)),
    ),
    "hard-03-electric-motor": layout(
        "M60 20H120V55H60ZM82 55V72M98 55V72M15 82H72M108 82H165V110H15Z",
        p("coil", "wire", 90, 20),
        p("n", "magnet", 30, 37, label=(21, 51)),
        p("s", "magnet", 150, 37, label=(143, 51)),
        p("p", "ring", 82, 72, label=(60, 61)),
        p("q", "ring", 98, 72, label=(111, 61)),
        p("x", "brush", 72, 82, label=(58, 90)),
        p("y", "brush", 108, 82, label=(113, 90)),
        p("battery", "cell", 90, 110, label=(83, 97)),
    ),
    "hard-04-multi-switch-lamps": layout(
        "M15 45H55V20H155V70H55V45M55 70H155M155 45H170V100H15Z",
        p("battery", "cell", 85, 100, label=(78, 84)),
        p("s1", "switch", 35, 45),
        p("s2", "switch", 130, 20),
        p("s3", "switch", 130, 70, label=(123, 81)),
        p("bulba", "bulb", 85, 20),
        p("bulbb", "bulb", 85, 70, label=(78, 81)),
    ),
    "hard-05-two-paths-pq": layout(
        "M20 55L90 10L160 55ZM20 55V105H160V55",
        p("battery", "cell", 90, 105, label=(83, 90)),
        p("p", "junction", 20, 55, label=(8, 66)),
        p("q", "junction", 160, 55, label=(159, 66)),
        p("r", "junction", 90, 10, label=(83, 20)),
        p("pr", "resistor", 55, 32.5, -33, (35, 16)),
        p("rq", "resistor", 125, 32.5, 33, (132, 16)),
        p("pm", "resistor", 65, 55, label=(58, 66)),
        p("mq", "resistor", 120, 55, label=(113, 66)),
    ),
}

SYMBOLS = {
    "wire": "M-7 0H7",
    "resistor": "M-7 0H-5L-3-3L0 3L3-3L5 0H7",
    "rheostat": "M-7 0H-5L-3-3L0 3L3-3L5 0H7M-5 6L5-6M1-6H5V-2",
    "cell": "M-7 0H-2M-2-5V5M2-3V3M2 0H7",
    "switch": "M-7 0H-4M-4 0L4-4M4 0H7",
    "bulb": "M-7 0H-5M5 0H7M-3-3L3 3M3-3L-3 3",
    "meter": "M-7 0H-5M5 0H7",
    "fuse": "M-7 0H-5V-3H5V3H-5V0M5 0H7",
    "magnet": "M-6-10H6V10H-6Z",
    "box": "M-7-6H7V6H-7Z",
    "brush": "M-4-2H4V2H-4Z",
    "ring": "M-3 0A3 3 0 1 1 3 0",
    "compass": "M-4 0L3-2L0 2Z",
}


def dots(text: str, x: float, y: float) -> str:
    result = []
    for cell, char in enumerate(text):
        bits = ord(char) - 0x2800
        if char == " ":
            continue
        if not 0 <= bits <= 63:
            raise ValueError("Non-six-dot braille character")
        for dot in range(6):
            if bits & (1 << dot):
                dx, dy = (dot // 3) * 2.5, (dot % 3) * 2.5
                result.append(
                    f'<circle cx="{x + cell * 6 + dx:.2f}" cy="{y + dy:.2f}" r="0.75"/>'
                )
    return "".join(result)


def unicode_lines(text, lang, width=30):
    output = translate(text, "kn.tbl" if lang == "kn" else None)
    lines = []
    for page in output["pages"]:
        for line in page.splitlines()[1:]:
            lines.extend(
                line[i : i + width] for i in range(0, max(1, len(line)), width)
            )
    return lines


def page_svg(body, page_size, title):
    width, height = (210, 297) if page_size == "A4" else (215.9, 279.4)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}mm" height="{height}mm" '  # noqa: E501
        f'viewBox="0 0 {width} {height}" role="img"><title>{escape(title)}</title>'
        '<rect width="100%" height="100%" fill="white"/>' + body + "</svg>"
    )


def tactile_bundle(lesson: dict, lang: str, page_size: str) -> bytes:
    spec = LAYOUTS[lesson["id"]]
    if {part[0] for part in spec["parts"]} != {part["id"] for part in lesson["parts"]}:
        raise ValueError("Tactile layout does not match lesson parts")
    labels = {part["id"]: str(i + 1) for i, part in enumerate(lesson["parts"])}

    def text(value):
        return value.get(lang) or value["en"]

    title = text(lesson["title"])
    body = f'<text x="15" y="15" font-family="sans-serif" font-size="5">{escape(title)}</text>'  # noqa: E501
    body += '<g transform="translate(15 40)" stroke="black" stroke-width="0.9" stroke-linejoin="round" fill="none">'  # noqa: E501
    body += f'<path d="{spec["wires"]}"/>' + spec["extra"]
    for part, kind, x, y, rotation, lx, ly in spec["parts"]:
        if kind == "junction":
            body += (
                f'<circle data-part="{escape(part)}" cx="{x}" cy="{y}" '
                'r="1.3" fill="black"/>'
            )
        else:
            width = 45 if kind == "coil" else 14
            body += f'<g data-part="{escape(part)}" transform="translate({x} {y}) rotate({rotation})"><rect x="{-width / 2}" y="-7" width="{width}" height="14" fill="white" stroke="none"/>'  # noqa: E501
            if kind == "coil":
                body += (
                    '<path d="M-22.5 0H-20'
                    + "".join(f"M{a} 0c0-10 5-10 5 0" for a in range(-20, 20, 5))
                    + 'M20 0H22.5"/>'
                )
            else:
                body += f'<path d="{SYMBOLS[kind]}"/>'
                if kind in {"bulb", "meter", "compass"}:
                    body += '<circle r="5"/>'
            body += "</g>"
    body += '</g><g fill="black">'
    for part, _, _, _, _, lx, ly in spec["parts"]:
        braille = unicode_lines(labels[part], "en")[0]
        body += dots(braille, 15 + lx, 40 + ly)
    footer_y = 285 if page_size == "A4" else 267
    footer = (
        "Tactile draft — teacher and tactile specialist review required."
        if lang == "en"
        else "ಸ್ಪರ್ಶಚಿತ್ರ ಕರಡು — ಶಿಕ್ಷಕರ ಮತ್ತು ಸ್ಪರ್ಶಚಿತ್ರ ತಜ್ಞರ ಪರಿಶೀಲನೆ ಅಗತ್ಯ."
    )
    body += (
        f'</g><text x="15" y="{footer_y}" font-size="3.5" '
        f'font-family="sans-serif">{escape(footer)}</text>'
    )
    output = io.BytesIO()
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("01-diagram.svg", page_svg(body, page_size, title))
        lines = []
        lines.extend(unicode_lines(title, lang))
        for part in lesson["parts"]:
            lines.append("")
            lines.extend(
                unicode_lines(labels[part["id"]] + ". " + text(part["name"]), lang)
            )
        rows = 21 if page_size == "A4" else 20
        for index in range(0, len(lines), rows):
            key = (
                '<g fill="black">'
                + "".join(
                    dots(line, 15, 20 + row * 12)
                    for row, line in enumerate(lines[index : index + rows])
                )
                + "</g>"
            )
            archive.writestr(
                f"{2 + index // rows:02d}-braille-key.svg",
                page_svg(key, page_size, title),
            )
        archive.writestr(
            "README.txt",
            "Print SVG pages at 100% scale on compatible tactile production equipment.\n"  # noqa: E501
            "Raised braille numbers on the diagram match the separate braille parts key.\n"  # noqa: E501
            "The layout follows the prepared lesson; it is not a model prediction.\n"
            "These are drafts and require teacher and tactile-graphics specialist review.\n",  # noqa: E501
        )
    return output.getvalue()
