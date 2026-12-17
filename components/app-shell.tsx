"use client";

import {
  Activity,
  BookOpen,
  ChevronDown,
  CircleHelp,
  Compass,
  Home,
  Menu,
  Moon,
  Search,
  Settings2,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

const navigation = [
  { label: "Overview", href: "/", icon: Home },
  { label: "Movement library", href: "/library", icon: BookOpen },
  { label: "3D movement lab", href: "/movements/shoulder-abduction", icon: Compass },
];

const comingSoon = ["AI tutor", "Flashcards & quizzes", "Study planner"];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? "dark" : "light";
  }, [darkMode]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase() === "k") {
        event.preventDefault();
        router.push("/library");
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [router]);

  function toggleTheme() {
    setDarkMode((current) => !current);
  }

  const sidebar = (
    <>
      <Link className="brand-lockup" href="/" onClick={() => setMobileOpen(false)}>
        <span className="brand-mark"><Activity size={21} strokeWidth={2.4} /></span>
        <span className="brand-copy"><strong>physiomotion</strong><small>AI learning studio</small></span>
      </Link>

      <div className="workspace-switcher">
        <span className="workspace-avatar">P</span>
        <span className="workspace-copy"><strong>Student workspace</strong><small>Local preview</small></span>
        <ChevronDown size={15} aria-hidden="true" />
      </div>

      <nav className="side-nav" aria-label="Main navigation">
        <p className="nav-caption">LEARN</p>
        {navigation.map(({ label, href, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              aria-current={active ? "page" : undefined}
              aria-label={label}
              className={`nav-link${active ? " active" : ""}`}
              href={href}
              key={href}
              onClick={() => setMobileOpen(false)}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {label === "3D movement lab" && <span className="nav-live-dot" aria-label="Prototype available" />}
            </Link>
          );
        })}

        <p className="nav-caption nav-caption-spaced">YOUR PRACTICE</p>
        {comingSoon.map((label) => (
          <div className="nav-link nav-link-muted" key={label} aria-disabled="true" title={`${label} is not available in this preview`}>
            <Sparkles size={18} strokeWidth={1.8} />
            <span>{label}</span>
            <span className="soon-label">SOON</span>
          </div>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-note">
          <div className="sidebar-note-icon"><CircleHelp size={17} /></div>
          <div><strong>Learning, not diagnosis</strong><p>For educational use only.</p></div>
        </div>
        <div className="profile-row">
          <div className="profile-avatar">G</div>
          <div className="profile-copy"><strong>Guest learner</strong><small>Local preview</small></div>
          <Settings2 size={17} className="profile-settings" aria-hidden="true" />
        </div>
      </div>
    </>
  );

  return (
    <div className="app-frame">
      <a className="sr-only skip-link" href="#main">Skip to main content</a>
      <aside className="desktop-sidebar">{sidebar}</aside>
      {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`mobile-sidebar${mobileOpen ? " mobile-sidebar-open" : ""}`} aria-label="Mobile navigation">
        <button className="mobile-close icon-button" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X size={20} /></button>
        {sidebar}
      </aside>

      <div className="app-main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu icon-button" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
            <div className="topbar-breadcrumb"><span>Workspace</span><span className="breadcrumb-slash">/</span><strong>Learning studio</strong></div>
          </div>
          <div className="topbar-actions">
            <div className="preview-badge"><span /> Local preview</div>
            <button className="icon-button theme-toggle" aria-label={`Switch to ${darkMode ? "light" : "dark"} theme`} onClick={toggleTheme}>
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button className="topbar-search" onClick={() => router.push("/library")}>
              <Search size={16} /><span>Find a movement</span><kbd>⌘ K</kbd>
            </button>
          </div>
        </header>
        <main className="page-content" id="main">{children}</main>
        <footer className="app-footer"><span>PhysioMotion AI</span><span>Educational preview · not medical advice</span></footer>
      </div>
    </div>
  );
}
