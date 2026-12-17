import { ArrowLeft, BookOpenCheck } from "lucide-react";
import Link from "next/link";
import { MovementSearch } from "@/components/movement-search";

export const metadata = { title: "Movement library | PhysioMotion AI" };

export default function LibraryPage() {
  return (
    <div className="library-page">
      <Link href="/" className="back-link"><ArrowLeft size={15} /> Learning studio</Link>
      <section className="library-intro"><div><p className="eyebrow"><span className="eyebrow-line" /> MOVEMENT LIBRARY</p><h1>Start with the <em>language</em><br />of movement.</h1><p className="library-lede">Browse a small set of foundational terms. Search by technical name, region, joint, or everyday phrase.</p></div><div className="library-count-card"><BookOpenCheck size={19} /><strong>08</strong><span>draft terms<br />in this preview</span></div></section>
      <div className="draft-notice"><span className="draft-notice-dot" /><p><strong>Early content preview.</strong> Entries are draft vocabulary for interface testing. Source verification, review and publication have not happened yet.</p></div>
      <MovementSearch />
    </div>
  );
}
