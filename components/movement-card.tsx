import { ArrowUpRight, Bookmark, CircleDot } from "lucide-react";
import Link from "next/link";
import type { MovementRecord } from "@/lib/movements";

const accents = ["mint", "violet", "peach", "blue"];

export function MovementCard({ movement, index = 0 }: { movement: MovementRecord; index?: number }) {
  return (
    <article className="movement-card">
      <Link className={`movement-card-art art-${accents[index % accents.length]}`} href={`/movements/${movement.slug}`} aria-label={`Open ${movement.name}`}>
        <div className="art-grid" />
        <div className="art-joint"><span className="art-joint-core" /><span className="art-bone art-bone-a" /><span className="art-bone art-bone-b" /></div>
        <span className="art-region">{movement.region}</span>
        <span className="art-open"><ArrowUpRight size={17} /></span>
      </Link>
      <div className="movement-card-copy">
        <div className="movement-card-meta"><span><CircleDot size={12} /> {movement.category}</span><button aria-label={`Save ${movement.name} (not available in preview)`} title="Bookmarks are not available in this local preview" className="bookmark-button" disabled><Bookmark size={16} /></button></div>
        <Link href={`/movements/${movement.slug}`} className="movement-card-title">{movement.name}</Link>
        <p>{movement.shortDescription}</p>
        <span className="draft-chip">Draft · source review pending</span>
      </div>
    </article>
  );
}
