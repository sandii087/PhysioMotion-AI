import { Activity, ArrowLeft, ShieldCheck } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type AuthShellProps = {
  eyebrow: string;
  title: ReactNode;
  description: string;
  children: ReactNode;
  sideTitle: string;
  sideCopy: string;
};

export function AuthShell({ eyebrow, title, description, children, sideTitle, sideCopy }: AuthShellProps) {
  return (
    <div className="auth-page">
      <div className="auth-frame">
        <section className="auth-main-card">
          <Link className="auth-brand" href="/">
            <span className="brand-mark"><Activity size={21} strokeWidth={2.4} /></span>
            <span className="brand-copy"><strong>physiomotion</strong><small>AI learning studio</small></span>
          </Link>
          <div className="auth-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> {eyebrow}</p>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          {children}
          <Link className="auth-back" href="/"><ArrowLeft size={14} /> Back to the learning studio</Link>
        </section>
        <aside className="auth-side-panel">
          <div className="auth-side-badge"><ShieldCheck size={16} /> EDUCATIONAL PROTOTYPE</div>
          <div>
            <h2>{sideTitle}</h2>
            <p>{sideCopy}</p>
          </div>
          <ul>
            <li>Private account data is protected by row-level security.</li>
            <li>Use a password manager and never reuse passwords.</li>
            <li>Do not enter personal health information.</li>
            <li>For learning only — not diagnosis or treatment.</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
