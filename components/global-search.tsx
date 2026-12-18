"use client";

import { ArrowRight, CornerDownLeft, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { MovementStaticThumb } from "@/components/movement-preview";
import { movements, type MovementRecord } from "@/lib/movements";
import { structures, STRUCTURE_TYPE_LABELS, type AnatomyStructure } from "@/lib/anatomy";

type SearchResult =
  | { kind: "movement"; movement: MovementRecord; score: number; matched: string }
  | { kind: "structure"; structure: AnatomyStructure; score: number; matched: string };

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function scoreMovement(movement: MovementRecord, q: string): SearchResult | null {
  const query = normalize(q);
  if (!query) return null;
  const terms = query.split(" ").filter(Boolean);
  const hay = [
    movement.name,
    movement.region,
    movement.joint ?? "",
    movement.category,
    movement.plane ?? "",
    movement.shortDescription,
    ...(movement.synonyms ?? []),
    ...(movement.muscles ?? []),
  ];
  const hayNorm = hay.map(normalize);
  let score = 0;
  let matched = movement.name;
  for (const term of terms) {
    let termScore = 0;
    for (let i = 0; i < hayNorm.length; i++) {
      const h = hayNorm[i];
      if (!h) continue;
      if (h === term) termScore = Math.max(termScore, 100);
      else if (h.startsWith(term)) termScore = Math.max(termScore, 70);
      else if (h.includes(term)) termScore = Math.max(termScore, 45);
      else if (term.length > 3 && h.slice(0, term.length).split("").filter((c, idx) => c === term[idx]).length >= term.length - 1) termScore = Math.max(termScore, 25);
      if (termScore >= 45 && matched === movement.name) matched = hay[i];
    }
    if (termScore === 0) return null;
    score += termScore;
  }
  const name = normalize(movement.name);
  if (name.startsWith(query)) score += 60;
  else if (name.includes(query)) score += 30;
  return { kind: "movement", movement, score, matched };
}

function scoreStructure(structure: AnatomyStructure, q: string): SearchResult | null {
  const query = normalize(q);
  if (!query) return null;
  const terms = query.split(" ").filter(Boolean);
  const hay = [structure.name, structure.region, structure.type, STRUCTURE_TYPE_LABELS[structure.type], structure.side];
  const hayNorm = hay.map(normalize);
  let score = 0;
  let matched = structure.name;
  for (const term of terms) {
    let termScore = 0;
    for (let i = 0; i < hayNorm.length; i++) {
      const h = hayNorm[i];
      if (!h) continue;
      if (h === term) termScore = Math.max(termScore, 100);
      else if (h.startsWith(term)) termScore = Math.max(termScore, 70);
      else if (h.includes(term)) termScore = Math.max(termScore, 45);
      if (termScore >= 45 && matched === structure.name) matched = hay[i];
    }
    if (termScore === 0) return null;
    score += termScore;
  }
  const name = normalize(structure.name);
  if (name.startsWith(query)) score += 60;
  else if (name.includes(query)) score += 30;
  return { kind: "structure", structure, score, matched };
}

function highlight(text: string, query: string) {
  const q = normalize(query);
  if (!q) return text;
  const terms = q.split(" ").filter(Boolean).sort((a,b)=>b.length-a.length);
  for (const term of terms) {
    const idx = text.toLowerCase().indexOf(term.toLowerCase());
    if (idx >= 0) {
      return <>{text.slice(0, idx)}<mark className="search-mark">{text.slice(idx, idx + term.length)}</mark>{text.slice(idx + term.length)}</>;
    }
  }
  return text;
}

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(t);
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim();
    if (!q) return movements.slice(0, 6).map((movement) => ({ kind: "movement" as const, movement, score: 0, matched: movement.name }));
    const movementResults = movements.map((movement) => scoreMovement(movement, q)).filter((v): v is Extract<SearchResult, {kind:"movement"}> => Boolean(v));
    const structureResults = structures.map((structure) => scoreStructure(structure, q)).filter((v): v is Extract<SearchResult, {kind:"structure"}> => Boolean(v));
    movementResults.sort((a,b)=>b.score-a.score || a.movement.name.localeCompare(b.movement.name));
    structureResults.sort((a,b)=>b.score-a.score || a.structure.name.localeCompare(b.structure.name));
    return [...movementResults.slice(0,6), ...structureResults.slice(0,6)].slice(0,10);
  }, [query]);
  const safeActive = Math.min(active, Math.max(results.length - 1, 0));

  function openResult(item: SearchResult) {
    if (item.kind === "movement") router.push(`/movements/${item.movement.slug}`);
    else router.push(`/anatomy?select=${encodeURIComponent(item.structure.id)}`);
    onClose();
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
      if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(i + 1, Math.max(results.length - 1, 0))); }
      if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
      if (e.key === "Enter") {
        const item = results[safeActive];
        if (item) {
          e.preventDefault();
          if (item.kind === "movement") router.push(`/movements/${item.movement.slug}`);
          else router.push(`/anatomy?select=${encodeURIComponent(item.structure.id)}`);
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, results, safeActive, active, onClose, router]);

  if (!open) return null;

  return (
    <div className="search-overlay" role="dialog" aria-modal="true" aria-label="Find a movement or structure" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="search-panel glass-panel">
        <div className="search-input-row">
          <Search size={18} aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0); }}
            placeholder="Search movements, bones, muscles, joints..."
            aria-label="Search movements and anatomy structures"
            className="search-input"
          />
          {query ? <button type="button" className="search-clear" onClick={() => { setQuery(""); setActive(0); }} aria-label="Clear search"><X size={15} /></button> : <kbd className="search-kbd">ESC</kbd>}
        </div>
        <div className="search-results" role="listbox" aria-label="Search results">
          {results.length === 0 ? (
            <div className="search-empty">
              <p><strong>No result found</strong></p>
              <p>Try a movement, bone, muscle, joint, or region name.</p>
            </div>
          ) : (
            results.map((r, i) => (
              <button
                key={r.kind === "movement" ? `m-${r.movement.slug}` : `s-${r.structure.id}`}
                type="button"
                role="option"
                aria-selected={i === safeActive}
                className={`search-result${i === safeActive ? " active" : ""}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => openResult(r)}
              >
                <div className="search-result-thumb">
                  {r.kind === "movement" ? <MovementStaticThumb movement={r.movement} /> : <div className="structure-search-thumb"><span>{STRUCTURE_TYPE_LABELS[r.structure.type].slice(0,1)}</span></div>}
                </div>
                <div className="search-result-copy">
                  <div className="search-result-title-row">
                    <strong>{highlight(r.kind === "movement" ? r.movement.name : r.structure.name, query)}</strong>
                    <span className="search-result-region">{r.kind === "movement" ? r.movement.region : STRUCTURE_TYPE_LABELS[r.structure.type]}</span>
                  </div>
                  <small>
                    {r.kind === "movement"
                      ? `${r.movement.joint ? `${r.movement.joint} · ` : ""}${r.movement.plane ?? r.movement.category}`
                      : `${r.structure.region} · ${r.structure.side}${r.structure.side === "center" ? "" : " side"}`}
                  </small>
                </div>
                <ArrowRight size={15} className="search-result-arrow" aria-hidden="true" />
              </button>
            ))
          )}
        </div>
        <div className="search-footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd>↵</kbd> open</span>
          <span><kbd>esc</kbd> close</span>
          <span className="search-footer-count">{movements.length} movements · {structures.length} structures</span>
        </div>
      </div>
    </div>
  );
}
