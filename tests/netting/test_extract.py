import numpy as np
import pytest
from PIL import Image, ImageDraw

from vca.netting.extract import (
    Crossing,
    Detection,
    binarize,
    extract_netlist,
    find_through_lines,
    line_width,
)
from vca.netting.terminals import rotate, terminal_layout

W = 3  # stroke width of the synthetic drawings


def canvas(size=(400, 300)):
    image = Image.new("RGB", size, "white")
    return image, ImageDraw.Draw(image)


def resistor(draw, box):
    """A box resistor; returns its detection."""
    draw.rectangle(box, outline="black", width=W)
    return Detection("resistor", box)


def wire(draw, *points):
    draw.line(points, fill="black", width=W)


def nets_of(result):
    """{frozenset of (component, terminal)} for each net."""
    return {
        frozenset((e.component_id, e.terminal_name) for e in net.endpoints)
        for net in result.netlist.nets
    }


def test_binarize_and_stroke_width():
    image, draw = canvas()
    wire(draw, (10, 10), (300, 10))
    wire(draw, (10, 50), (10, 250))
    ink = binarize(image)
    assert ink[10, 100] and not ink[100, 100]
    assert line_width(ink) == pytest.approx(W, abs=1)


@pytest.mark.parametrize("orientation,k", [("d", 1), ("r", 2), ("u", 3)])
def test_rotation_matches_image_rotation(orientation, k):
    grid = np.zeros((11, 11))
    for x, y in ((0, 5), (10, 0), (10, 10), (3, 7)):
        grid[:] = 0
        grid[y, x] = 1
        ry, rx = np.argwhere(np.rot90(grid, k))[0]
        assert rotate((x / 10, y / 10), orientation) == pytest.approx(
            (rx / 10, ry / 10)
        )


def test_mos_conventions():
    box = (0, 0, 10, 10)
    left = terminal_layout("nmos", "nmos", box, "l").anchors
    assert left == {"Gate": (0, 0.5), "Drain": (1, 0), "Source": (1, 1)}
    # Facing right keeps the drain on top by convention.
    right = terminal_layout("nmos", "nmos", box, "r")
    assert right.anchors["Gate"] == (1, 0.5) and right.anchors["Drain"][1] == 0
    assert right.mirror_source == "convention"
    assert "Body" in terminal_layout("pmos-bulk", "pmos", box, "l").anchors


def test_series_resistors_between_rails():
    image, draw = canvas()
    r1 = resistor(draw, (100, 40, 140, 100))
    r2 = resistor(draw, (100, 160, 140, 220))
    wire(draw, (120, 10), (120, 40))  # VDD - R1
    wire(draw, (120, 100), (120, 160))  # R1 - R2
    wire(draw, (120, 220), (120, 270))  # R2 - GND
    wire(draw, (120, 130), (250, 130))  # output tap
    draw.line((100, 8, 140, 8), fill="black", width=W)  # vdd bar
    draw.line((100, 272, 140, 272), fill="black", width=W)  # gnd bar
    draw.text((150, 60), "R1", fill="black")  # designator, not a wire
    result = extract_netlist(
        image,
        [
            r1,
            r2,
            Detection("vdd", (95, 0, 145, 12)),
            Detection("gnd", (95, 268, 145, 290)),
        ],
    )

    assert {n.name for n in result.netlist.nets} == {"VDD", "GND", "net1"}
    by_net = {
        n.name: {(e.component_id, e.terminal_name) for e in n.endpoints}
        for n in result.netlist.nets
    }
    assert by_net["VDD"] == {("C1", "Neg")}
    assert by_net["net1"] == {("C1", "Pos"), ("C2", "Neg")}
    assert by_net["GND"] == {("C2", "Pos")}
    assert all(not r.unconnected_terminals for r in result.components)


def crossing_drawing(dot: bool):
    """R1 -- R2 horizontally, R3 | R4 vertically, the wires cross mid-way."""
    image, draw = canvas((420, 420))
    dets = [
        resistor(draw, (20, 190, 80, 230)),
        resistor(draw, (340, 190, 400, 230)),
        resistor(draw, (190, 20, 230, 80)),
        resistor(draw, (190, 340, 230, 400)),
    ]
    wire(draw, (80, 210), (340, 210))
    wire(draw, (210, 80), (210, 340))
    if dot:
        draw.ellipse((202, 202, 218, 218), fill="black")
    return image, dets


def test_plain_crossing_is_not_a_connection():
    image, dets = crossing_drawing(dot=False)
    result = extract_netlist(image, dets)
    assert nets_of(result) == {
        frozenset({("C1", "Neg"), ("C2", "Pos")}),
        frozenset({("C3", "Pos"), ("C4", "Neg")}),
    }
    assert result.crossings_cut == 1


def test_dotted_crossing_is_a_connection():
    image, dets = crossing_drawing(dot=True)
    result = extract_netlist(image, dets)
    assert frozenset(
        {("C1", "Neg"), ("C2", "Pos"), ("C3", "Pos"), ("C4", "Neg")}
    ) in nets_of(result)


def test_crossing_model_overrides_the_image_heuristic():
    image, dets = crossing_drawing(dot=False)
    joined = extract_netlist(
        image, dets, [Crossing("dot_junction", (195, 195, 225, 225))]
    )
    assert len(joined.netlist.nets) == 1
    image, dets = crossing_drawing(dot=True)
    hopped = extract_netlist(image, dets, [Crossing("hop", (195, 195, 225, 225))])
    assert len(hopped.netlist.nets) == 2


def test_t_junction_call_does_not_join_a_four_way_crossing():
    # The crossing model has no "plain crossing" class and calls them T.
    image, dets = crossing_drawing(dot=False)
    result = extract_netlist(
        image, dets, [Crossing("t_junction", (195, 195, 225, 225))]
    )
    assert len(result.netlist.nets) == 2


@pytest.mark.parametrize("kind", ["t_junction", "hop"])
def test_slanted_wires_crossing_stay_apart(kind):
    image, draw = canvas((420, 420))
    dets = [
        resistor(draw, (20, 100, 80, 140)),
        resistor(draw, (340, 280, 400, 320)),
        resistor(draw, (20, 280, 80, 320)),
        resistor(draw, (340, 100, 400, 140)),
    ]
    wire(draw, (80, 120), (340, 300))
    wire(draw, (80, 300), (340, 120))
    result = extract_netlist(image, dets, [Crossing(kind, (198, 198, 222, 222))])
    assert len(result.netlist.nets) == 2


def test_crossing_on_a_box_edge_is_cut():
    # R3's box reaches down to the crossing: its lead crosses the R1-R2
    # wire right at the box edge, with no dot.
    image, dets = crossing_drawing(dot=False)
    dets[2] = Detection("resistor", (190, 20, 230, 207), orientation="d")
    result = extract_netlist(image, dets)
    # (R3's far terminal has no wire of its own here, so it is not checked.)
    assert frozenset({("C3", "Pos"), ("C4", "Neg")}) in nets_of(result)
    assert result.crossings_cut == 1


def test_mos_terminals_follow_the_wires():
    image, draw = canvas((300, 300))
    draw.rectangle((120, 110, 170, 190), outline="black", width=W)
    wire(draw, (40, 150), (120, 150))  # gate from the left
    wire(draw, (170, 112), (260, 112))  # top right: drain
    wire(draw, (170, 188), (260, 188))  # bottom right: source
    wire(draw, (40, 150), (40, 40), (260, 40), (260, 112))  # gate tied to drain
    result = extract_netlist(image, [Detection("nmos", (120, 110, 170, 190))])
    (report,) = result.components
    assert report.terminal_nets["Gate"] == report.terminal_nets["Drain"]
    assert report.terminal_nets["Source"] != report.terminal_nets["Drain"]
    assert result.single_terminal_nets == [report.terminal_nets["Source"]]


def mos_strokes(draw, box):
    """Gate plate, channel and drain/source stubs of a MOS symbol (gate right)."""
    x1, y1, x2, y2 = box
    wire(draw, (x2 - 15, y1 + 15), (x2 - 15, y2 - 15))  # gate plate
    wire(draw, (x2 - 30, y1 + 10), (x2 - 30, y2 - 10))  # channel
    wire(draw, (x1, y1 + 10), (x2 - 30, y1 + 10))  # drain stub
    wire(draw, (x1, y2 - 10), (x2 - 30, y2 - 10))  # source stub


def test_symbol_strokes_are_not_a_through_line():
    image, draw = canvas()
    box = (150, 100, 230, 180)
    mos_strokes(draw, box)
    assert find_through_lines(binarize(image), box, W) == []


def test_bus_drawn_through_a_transistor_stays_one_net():
    image, draw = canvas()
    box = (150, 100, 230, 180)
    mos_strokes(draw, box)
    left = resistor(draw, (20, 125, 50, 155))
    right = resistor(draw, (350, 125, 380, 155))
    wire(draw, (50, 140), (350, 140))  # gate bus straight through the symbol
    ink = binarize(image)
    assert find_through_lines(ink, box, W) == [("row", 140)]

    mos = Detection("nmos", box, orientation="r")
    result = extract_netlist(image, [left, mos, right], detect_plain_crossings=False)
    assert frozenset({("C1", "Neg"), ("C2", "Gate"), ("C3", "Pos")}) in nets_of(result)


def test_tall_capacitor_wired_left_right_takes_the_wire_axis():
    image, draw = canvas()
    # Two vertical plates: the box is taller than wide, the wires horizontal.
    wire(draw, (190, 110), (190, 190))
    wire(draw, (210, 110), (210, 190))
    left = resistor(draw, (40, 135, 80, 165))
    right = resistor(draw, (320, 135, 360, 165))
    wire(draw, (80, 150), (190, 150))
    wire(draw, (210, 150), (320, 150))
    cap = Detection("capacitor", (185, 105, 215, 195))
    result = extract_netlist(image, [left, cap, right], detect_plain_crossings=False)
    report = result.components[1]
    assert report.layout.orientation == "l"
    assert report.layout.orientation_source == "contacts"
    assert not report.unconnected_terminals
    assert len(result.netlist.nets) == 2


def test_diode_loop_hugging_the_symbol_feeds_gate_and_drain():
    image, draw = canvas((300, 300))
    box = (120, 110, 170, 190)
    draw.rectangle(box, outline="black", width=W)
    # Gate tied to drain by a loop that runs just outside the box.
    wire(draw, (120, 150), (112, 150), (112, 102), (178, 102), (178, 112), (170, 112))
    wire(draw, (170, 188), (260, 188))  # source
    left = resistor(draw, (230, 60, 260, 90))
    wire(draw, (245, 90), (245, 102), (178, 102))  # the loop's net goes on
    result = extract_netlist(image, [Detection("nmos", box), left])
    report = result.components[0]
    assert report.terminal_nets["Gate"] == report.terminal_nets["Drain"]
    assert not report.unconnected_terminals


def test_wire_passing_a_ground_symbol_is_not_grounded():
    image, draw = canvas((400, 300))
    top = resistor(draw, (185, 40, 215, 90))
    wire(draw, (200, 90), (200, 140))  # stem down to the ground symbol
    for half, y in ((25, 140), (15, 148), (5, 156)):
        wire(draw, (200 - half, y), (200 + half, y))
    gnd = Detection("gnd", (172, 135, 228, 160))
    left = resistor(draw, (20, 150, 60, 180))
    right = resistor(draw, (340, 150, 380, 180))
    wire(draw, (60, 168), (340, 168))  # passes 8 px below the symbol
    result = extract_netlist(image, [top, gnd, left, right])
    nets = {e.component_id: n.name for n in result.netlist.nets for e in n.endpoints}
    assert nets["C2"] == nets["C3"] != "GND"


def test_designator_text_does_not_take_a_terminal_from_a_wire():
    image, draw = canvas((400, 300))
    box = (113, 88, 155, 131)
    rail = resistor(draw, (300, 55, 340, 90))
    wire(draw, (60, 73), (300, 73))  # supply rail along the top
    wire(draw, (115, 73), (115, 88))  # source stub up to it
    draw.rectangle((90, 90, 108, 104), fill="black")  # "M3" beside the box
    gate = resistor(draw, (220, 95, 260, 125))
    wire(draw, (155, 110), (220, 110))
    drain = resistor(draw, (100, 200, 130, 240))
    wire(draw, (115, 131), (115, 200))
    mos = Detection("pmos", box, orientation="r")
    result = extract_netlist(image, [mos, rail, gate, drain])
    assert frozenset({("C1", "Source"), ("C2", "Pos")}) in nets_of(result)


def test_wire_grazing_a_hop_corner_stays_on_its_own_side():
    from vca.netting.extract import _side_labels

    labels = np.zeros((40, 40), int)
    labels[18:22, 0:10] = 1  # left wire, its end grazes the bottom strip
    labels[20:23, 10:12] = 1
    labels[20:40, 18:22] = 2  # wire leaving the bottom
    sides = _side_labels(labels, (10, 10, 30, 20), 5)
    assert sides["left"] == {1} and sides["bottom"] == {2}
