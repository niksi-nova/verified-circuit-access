"use client";

import { Localized } from "@/lib/i18n/Localized";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { StatusStamp } from "@/components/StatusStamp";
import { deriveStatus, loadReview } from "@/lib/reviewState";
import type { ReviewStatus } from "@/lib/types";
import styles from "./LibraryList.module.css";

export interface CircuitSummary {
  id: string;
  componentCount: number;
  flaggedCount: number;
}

type StatusFilter = "all" | "confirmed" | "machine";
type SortKey = "id" | "flagged";

const PAGE_SIZE = 6;

function matchesStatusFilter(filter: StatusFilter, status: ReviewStatus): boolean {
  if (filter === "all") return true;
  if (filter === "confirmed") return status === "teacher-confirmed";
  return status !== "teacher-confirmed";
}

export function LibraryList({ circuits, embedded = false }: { circuits: CircuitSummary[]; embedded?: boolean }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("id");
  const [statuses, setStatuses] = useState<Record<string, ReviewStatus>>({});
  const [page, setPage] = useState(1);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const next: Record<string, ReviewStatus> = {};
    for (const c of circuits) {
      const review = loadReview(c.id, window.localStorage);
      next[c.id] = deriveStatus(c.flaggedCount, review);
    }
    // localStorage is browser-only; this one-time sync after mount is
    // the standard way to read it without an SSR/client markup mismatch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatuses(next);
  }, [circuits]);

  const filtered = useMemo(() => {
    let rows = circuits.filter((c) => c.id.includes(query.trim()));
    rows = rows.filter((c) => matchesStatusFilter(statusFilter, statuses[c.id] ?? "unreviewed"));
    rows = [...rows].sort((a, b) =>
      sortKey === "id"
        ? a.id.localeCompare(b.id)
        : b.flaggedCount - a.flaggedCount || a.id.localeCompare(b.id),
    );
    return rows;
  }, [circuits, query, statusFilter, sortKey, statuses]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  function resetPage() {
    setPage(1);
  }

  function onListKeyDown(event: React.KeyboardEvent<HTMLUListElement>) {
    const rows = Array.from(listRef.current?.querySelectorAll<HTMLAnchorElement>("a.row") ?? []);
    const index = rows.indexOf(document.activeElement as HTMLAnchorElement);
    if (index === -1) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      rows[(index + 1) % rows.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      rows[(index - 1 + rows.length) % rows.length]?.focus();
    }
  }

  return <Localized>{(
    <div className={styles.book}>
      <section className={styles.leftPage} aria-labelledby="library-heading">
        <div>
          <div className={styles.runningHeader}>
            <span>INDEX</span>
            <span>Braille Press</span>
          </div>
          {embedded ? <h2 id="library-heading">Higher-level circuits</h2> : <h1 id="library-heading">Library</h1>}
          <p aria-live="polite" className={styles.liveCount}>
            Showing {filtered.length === 0 ? 0 : start + 1}–{Math.min(start + PAGE_SIZE, filtered.length)} of{" "}
            {filtered.length} · Up/Down &amp; Enter
          </p>
        </div>

        <div className={styles.controls}>
          <div className={styles.field}>
            <label htmlFor="library-search">Find in index</label>
            <input
              id="library-search"
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                resetPage();
              }}
              placeholder="Search circuits…"
            />
          </div>

          <div className={styles.field}>
            <span id="status-filter-label">Review status</span>
            <div
              role="tablist"
              aria-labelledby="status-filter-label"
              className={styles.statusTabs}
            >
              {(["all", "confirmed", "machine"] as StatusFilter[]).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === filter}
                  className={styles.statusTab}
                  onClick={() => {
                    setStatusFilter(filter);
                    resetPage();
                  }}
                >
                  {filter === "all" ? "All" : filter === "confirmed" ? "Confirmed" : "Machine"}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.field}>
            <label htmlFor="library-sort">Sort</label>
            <select
              id="library-sort"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
            >
              <option value="id">Id order</option>
              <option value="flagged">Most flagged first</option>
            </select>
          </div>
        </div>

        <div className={styles.folioFooter}>
          <span>p. i</span>
          <span>Braille Press Folio</span>
        </div>
      </section>

      <section className={styles.rightPage} aria-label="Table of contents">
        <div className={styles.rightPageHeader}>
          <h2>Table of contents</h2>
          <span>{circuits.length} circuits</span>
        </div>

        {visible.length === 0 ? (
          <p className={styles.empty}>No circuits match this search.</p>
        ) : (
          <ul className={styles.list} ref={listRef} onKeyDown={onListKeyDown}>
            {visible.map((c) => (
              <li key={c.id}>
                <Link href={`/circuit/${c.id}`} className={`row ${styles.row}`}>
                  <span className={styles.rowId}>{c.id}</span>
                  <span className={styles.rowMain}>
                    <span className={styles.rowTitle}>Circuit {c.id}</span>
                    <span className={styles.rowMeta}>{c.componentCount} components</span>
                  </span>
                  <span className={styles.leader} aria-hidden="true" />
                  <span className={styles.rowEnd}>
                    <StatusStamp status={statuses[c.id] ?? "unreviewed"} />
                    <span className={styles.rowStat}>{c.flaggedCount} flagged</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <nav aria-label="Pagination" className={styles.pagination}>
          <Button
            variant="secondary"
            disabled={currentPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeftIcon width={18} height={18} />
            Previous page
          </Button>
          <span className={styles.pageIndicator}>
            Page {currentPage} of {totalPages}
          </span>
          <Button
            variant="primary"
            disabled={currentPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next page
            <ChevronRightIcon width={18} height={18} />
          </Button>
        </nav>
      </section>
    </div>
  )}</Localized>;
}
