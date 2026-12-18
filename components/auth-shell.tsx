import { ArrowLeft, Check, ShieldCheck } from "lucide-react";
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
        <section className="auth-main-card glass-panel">
          <div className="auth-copy">
            <p className="eyebrow">
              <span className="eyebrow-line" /> {eyebrow}
            </p>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          {children}
          <Link className="auth-back" href="/">
            <ArrowLeft size={15} /> Back to the learning studio
          </Link>
        </section>
        <aside className="auth-side-panel glass-panel">
          <div className="auth-side-badge">
            <ShieldCheck size={16} /> EDUCATIONAL PROTOTYPE
          </div>
          <div className="auth-side-copy">
            <h2>{sideTitle}</h2>
            <p>{sideCopy}</p>
          </div>
          <ul className="auth-side-list">
            <li>
              <span className="auth-check"><Check size={13} /></span> Private account data is protected by row-level security.
            </li>
            <li>
              <span className="auth-check"><Check size={13} /></span> Use a password manager and never reuse passwords.
            </li>
            <li>
              <span className="auth-check"><Check size={13} /></span> Do not enter personal health information.
            </li>
            <li>
              <span className="auth-check"><Check size={13} /></span> For learning only — not diagnosis or treatment.
            </li>
          </ul>
          <div className="auth-side-art" aria-hidden="true">
            <span className="auth-art-ring" />
            <span className="auth-art-orb" />
            <span className="auth-art-grid" />
          </div>
        </aside>
      </div>
    </div>
  );
}
