"""Assignment-based upper bound on the netlist graph edit distance.

Exact GED (``networkx.optimize_edit_paths``) is exponential. On circuits
with a few dozen components it times out, and the best path it has found
by then can be far from optimal: it explores node pairings in a fixed
order, so more time barely helps. This module builds a good node mapping
directly, then prices it exactly:

1. Components are paired by category and wiring signature (Hungarian).
2. Nets and components are re-paired in turn, each given the other
   (block-coordinate descent on the shared-endpoint count).
3. Swaps, moves to a free node and unmappings that lower the exact edit
   cost are applied until none do (``descend``).

``lower_bound`` gives the BRANCH lower bound, so each circuit can report
how far its upper bound might still be from the optimum.

``mapping_cost`` is the cost of the edit path a mapping implies (unit
costs, the same as the exact search), so the result is a valid GED upper
bound and never worse than reporting the search's own path.
"""

from __future__ import annotations

from collections import Counter, defaultdict

import networkx as nx
import numpy as np
from scipy.optimize import linear_sum_assignment

Mapping = dict[str, str | None]  # predicted node -> ground-truth node or None

_FAR = 1e6


def _edges(graph: nx.MultiGraph) -> dict[tuple[str, str], Counter]:
    """(component node, net node) -> Counter of terminal labels."""
    out: dict[tuple[str, str], Counter] = defaultdict(Counter)
    for u, v, data in graph.edges(data=True):
        if graph.nodes[u]["node_type"] != "component":
            u, v = v, u
        out[(u, v)][data["terminal"]] += 1
    return out


def mapping_cost(g1: nx.MultiGraph, g2: nx.MultiGraph, mapping: Mapping) -> float:
    """Unit-cost edit distance of the edit path implied by ``mapping``."""
    cost = 0.0
    used = set()
    for u, target in mapping.items():
        if target is None:
            cost += 1
            continue
        used.add(target)
        a, b = g1.nodes[u], g2.nodes[target]
        cost += float(
            a["node_type"] != b["node_type"] or a["category"] != b["category"]
        )
    cost += sum(1 for v in g2 if v not in used)

    e1, e2 = _edges(g1), _edges(g2)
    moved: dict[tuple[str, str], Counter] = defaultdict(Counter)
    for (c, n), labels in e1.items():
        mc, mn = mapping.get(c), mapping.get(n)
        if mc is None or mn is None:
            cost += sum(labels.values())  # edge deleted with its node
        else:
            moved[
                (mc, mn) if g2.nodes[mc]["node_type"] == "component" else (mn, mc)
            ] += labels
    for key in set(moved) | set(e2):
        a, b = moved.get(key, Counter()), e2.get(key, Counter())
        common = sum((a & b).values())
        cost += max(sum(a.values()), sum(b.values())) - common
    return cost


def _assign(cost: np.ndarray, rows: list[str], cols: list[str]) -> Mapping:
    """Hungarian with a "leave unmatched" option priced at ``_FAR / 2``."""
    if not rows:
        return {}
    if not cols:
        return {r: None for r in rows}
    r, c = linear_sum_assignment(cost)
    mapping: Mapping = {row: None for row in rows}
    for i, j in zip(r, c, strict=True):
        if cost[i, j] < _FAR / 2:
            mapping[rows[i]] = cols[j]
    return mapping


def _nodes(graph: nx.MultiGraph, kind: str) -> list[str]:
    return sorted(n for n, d in graph.nodes(data=True) if d["node_type"] == kind)


def _endpoints(graph: nx.MultiGraph, net: str) -> Counter:
    return Counter((c, d["terminal"]) for _, c, d in graph.edges(net, data=True))


def heuristic_mapping(g1: nx.MultiGraph, g2: nx.MultiGraph) -> tuple[Mapping, float]:
    comps1, comps2 = _nodes(g1, "component"), _nodes(g2, "component")
    nets1, nets2 = _nodes(g1, "net"), _nodes(g2, "net")

    def signature(graph, comp):
        return Counter(
            (d["terminal"], graph.degree(net))
            for _, net, d in graph.edges(comp, data=True)
        )

    sig1 = {c: signature(g1, c) for c in comps1}
    sig2 = {c: signature(g2, c) for c in comps2}
    cost = np.full((len(comps1), len(comps2)), _FAR)
    for i, a in enumerate(comps1):
        for j, b in enumerate(comps2):
            if g1.nodes[a]["category"] == g2.nodes[b]["category"]:
                total = sum((sig1[a] | sig2[b]).values())
                cost[i, j] = 1 - sum((sig1[a] & sig2[b]).values()) / max(total, 1)
            else:
                cost[i, j] = 10.0
    comp_map = _assign(cost, comps1, comps2)

    ends1 = {n: _endpoints(g1, n) for n in nets1}
    ends2 = {n: _endpoints(g2, n) for n in nets2}
    net_map: Mapping = {}
    for _ in range(4):
        cost = np.zeros((len(nets1), len(nets2)))
        for i, a in enumerate(nets1):
            moved = Counter({(comp_map.get(c), t): k for (c, t), k in ends1[a].items()})
            for j, b in enumerate(nets2):
                cost[i, j] = -sum((moved & ends2[b]).values())
        net_map = _assign(cost, nets1, nets2)

        # Components given nets: shared (net, terminal) endpoints.
        inv = {v: k for k, v in net_map.items() if v}
        cost = np.full((len(comps1), len(comps2)), _FAR)
        for i, a in enumerate(comps1):
            mine = Counter(
                (net_map.get(n), d["terminal"]) for _, n, d in g1.edges(a, data=True)
            )
            for j, b in enumerate(comps2):
                theirs = Counter(
                    (n, d["terminal"]) for _, n, d in g2.edges(b, data=True) if n in inv
                )
                shared = sum((mine & theirs).values())
                same = g1.nodes[a]["category"] == g2.nodes[b]["category"]
                cost[i, j] = (0 if same else 10.0) - shared
        new_map = _assign(cost, comps1, comps2)
        if new_map == comp_map:
            break
        comp_map = new_map

    return descend(g1, g2, comp_map | net_map)


def mip_mapping(
    g1: nx.MultiGraph, g2: nx.MultiGraph, time_limit: float = 20.0
) -> Mapping | None:
    """Optimal node mapping (nodes only paired within their type) as a MILP.

    x[i, j] pairs node i of g1 with node j of g2; y[e, f] pairs edge e with
    edge f and needs both endpoint pairs (one row per edge and target node).
    Minimises the unit-cost edit path of ``mapping_cost``. Returns the best
    mapping found within ``time_limit`` seconds, or None if none was.
    """
    from scipy.optimize import Bounds, LinearConstraint, milp
    from scipy.sparse import coo_matrix

    pairs, sub = [], []
    for kind in ("component", "net"):
        for u in _nodes(g1, kind):
            for v in _nodes(g2, kind):
                pairs.append((u, v))
                sub.append(float(g1.nodes[u]["category"] != g2.nodes[v]["category"]))
    xi = {p: k for k, p in enumerate(pairs)}

    def edge_list(graph):
        out = []
        for u, v, d in graph.edges(data=True):
            if graph.nodes[u]["node_type"] != "component":
                u, v = v, u
            out.append((u, v, d["terminal"]))
        return out

    e1, e2 = edge_list(g1), edge_list(g2)
    nx_, ny = len(pairs), len(e1) * len(e2)
    cost = np.concatenate(
        [
            np.array(sub) - 2,
            np.array([float(a[2] != b[2]) - 2 for a in e1 for b in e2]),
        ]
    )
    rows, cols, vals, row = [], [], [], 0

    def add(entries):
        nonlocal row
        for col, val in entries:
            rows.append(row)
            cols.append(col)
            vals.append(val)
        row += 1

    by_node: dict[str, list[int]] = defaultdict(list)
    for (u, _), k in xi.items():
        by_node["1" + u].append(k)
    for (_, v), k in xi.items():
        by_node["2" + v].append(k)
    for ks in by_node.values():
        add((k, 1.0) for k in ks)
    n_assign = row
    # Edge e of g1 matched into edges at node w of g2 needs x[end of e, w].
    for i, (c, n, _) in enumerate(e1):
        for end, pos in ((c, 0), (n, 1)):
            groups: dict[str, list[int]] = defaultdict(list)
            for j, f in enumerate(e2):
                groups[f[pos]].append(nx_ + i * len(e2) + j)
            for w, ys in groups.items():
                add([(y, 1.0) for y in ys] + [(xi[(end, w)], -1.0)])
    for j, (c, n, _) in enumerate(e2):
        for end, pos in ((c, 0), (n, 1)):
            groups = defaultdict(list)
            for i, e in enumerate(e1):
                groups[e[pos]].append(nx_ + i * len(e2) + j)
            for u, ys in groups.items():
                add([(y, 1.0) for y in ys] + [(xi[(u, end)], -1.0)])
    a = coo_matrix((vals, (rows, cols)), shape=(row, nx_ + ny)).tocsr()
    upper = np.zeros(row)
    upper[:n_assign] = 1
    res = milp(
        cost,
        constraints=LinearConstraint(a, -np.inf, upper),
        integrality=np.ones(nx_ + ny),
        bounds=Bounds(0, 1),
        options={"time_limit": time_limit, "disp": False},
    )
    if res.x is None:
        return None
    mapping: Mapping = {u: None for u in g1}
    for (u, v), k in xi.items():
        if res.x[k] > 0.5:
            mapping[u] = v
    return mapping


def descend(
    g1: nx.MultiGraph, g2: nx.MultiGraph, mapping: Mapping, rounds: int = 20
) -> tuple[Mapping, float]:
    """Local search from ``mapping``: swap two nodes' targets, move a node to
    a free target, or unmap it, while the exact cost drops."""
    mapping = {u: mapping.get(u) for u in g1}
    best = mapping_cost(g1, g2, mapping)
    for _ in range(rounds):
        improved = False
        for kind in ("net", "component"):
            ours = _nodes(g1, kind)
            theirs = _nodes(g2, kind)
            for i, a in enumerate(ours):
                taken = set(mapping.values())
                trials = [(b, "swap") for b in ours[i + 1 :]]
                trials += [(f, "move") for f in theirs if f not in taken]
                trials += [(None, "unmap")] if mapping[a] is not None else []
                for target, how in trials:
                    trial = dict(mapping)
                    if how == "swap":
                        trial[a], trial[target] = mapping[target], mapping[a]
                    else:
                        trial[a] = target
                    cost = mapping_cost(g1, g2, trial)
                    if cost < best:
                        mapping, best, improved = trial, cost, True
                        break
        if not improved:
            break
    return mapping, best


def lower_bound(g1: nx.MultiGraph, g2: nx.MultiGraph) -> float:
    """BRANCH lower bound on unit-cost GED (Blumenthal & Gamper).

    Each node is priced with its own substitution cost plus half the
    mismatch between its incident edge labels; every edge is shared by two
    nodes, so the optimal assignment of these prices never exceeds GED.
    """
    n1, n2 = list(g1), list(g2)

    def labels(graph, node):
        return Counter(d["terminal"] for *_, d in graph.edges(node, data=True))

    lab1 = [labels(g1, u) for u in n1]
    lab2 = [labels(g2, v) for v in n2]
    size = len(n1) + len(n2)
    cost = np.full((size, size), _FAR)
    for i, u in enumerate(n1):
        a, deg_a = g1.nodes[u], sum(lab1[i].values())
        for j, v in enumerate(n2):
            b, deg_b = g2.nodes[v], sum(lab2[j].values())
            node = float(
                a["node_type"] != b["node_type"] or a["category"] != b["category"]
            )
            common = sum((lab1[i] & lab2[j]).values())
            cost[i, j] = node + 0.5 * (max(deg_a, deg_b) - common)
        cost[i, len(n2) + i] = 1 + 0.5 * deg_a  # delete u
    for j in range(len(n2)):
        cost[len(n1) + j, j] = 1 + 0.5 * sum(lab2[j].values())  # insert v
    cost[len(n1) :, len(n2) :] = 0
    rows, cols = linear_sum_assignment(cost)
    return float(cost[rows, cols].sum())
