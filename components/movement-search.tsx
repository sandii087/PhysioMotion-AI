"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState } from "react";
import { MovementCard } from "@/components/movement-card";
import { movements, searchMovements } from "@/lib/movements";

const regions = ["All regions", ...Array.from(new Set(movements.map(({ region }) => region)))];

export function MovementSearch() {
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("All regions");
  const filtered = useMemo(() => {
    const results = searchMovements(query);
    return region === "All regions" ? results : results.filter((movement) => movement.region === region);
  }, [query, region]);

  return (
    <>
      <div className="library-controls">
        <label className="library-search-field">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Search movement terms</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try “palm up” or “shoulder…”" />
          {query && <button className="clear-search" onClick={() => setQuery("")} aria-label="Clear search"><X size={15} /></button>}
        </label>
        <label className="region-filter"><SlidersHorizontal size={16} aria-hidden="true" /><span className="sr-only">Filter by body region</span>
          <select value={region} onChange={(event) => setRegion(event.target.value)}>{regions.map((item) => <option key={item}>{item}</option>)}</select>
        </label>
      </div>
      <div className="results-line"><span><strong>{filtered.length}</strong> draft {filtered.length === 1 ? "term" : "terms"}</span><span>Foundational vocabulary · review pending</span></div>
      {filtered.length > 0 ? (
        <div className="movement-grid">{filtered.map((movement, index) => <MovementCard key={movement.id} movement={movement} index={index} />)}</div>
      ) : (
        <div className="empty-search"><div className="empty-search-icon"><Search size={23} /></div><h2>No movement terms found</h2><p>Try a different movement name, body region, joint or everyday phrase.</p><button className="text-button" onClick={() => { setQuery(""); setRegion("All regions"); }}>Clear filters</button></div>
      )}
    </>
  );
}
