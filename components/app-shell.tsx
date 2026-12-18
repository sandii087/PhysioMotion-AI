"use client";

import {
  Activity,
  BookOpen,
  ChevronDown,
  CircleHelp,
  Compass,
  Home,
  Layers,
  ListChecks,
  LogIn,
  LogOut,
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
import { signOutAction } from "@/app/auth/actions";
import type { SessionUser } from "@/lib/auth-types";

const learningNavigation = [
  { label: "Overview", href: "/", icon: Home },
  { label: "Movement library", href: "/library", icon: BookOpen },
  { label: "3D movement lab", href: "/movements/shoulder-abduction", icon: Compass },
];

const practiceNavigation = [
  { label: "AI study partner", href: "/tutor", icon: Sparkles },
  { label: "Flashcards", href: "/flashcards", icon: Layers },
  { label: "Study planner", href: "/study", icon: ListChecks },
];

function displayNameFor(user: SessionUser) {
  if (user.displayName) return user.displayName;
  if (user.email) return user.email.split("@")[0];
  return "Student";
}

function initialFor(value: string) {
  return value.trim().charAt(0).toLocaleUpperCase() || "S";
}

export function AppShell({ children, user }: { children: ReactNode; user: SessionUser | null }) {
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

  const accountLabel = user ? displayNameFor(user) : "Guest learner";
  const workspaceLabel = user ? (user.role === "content_admin" ? "Content admin" : "Student workspace") : "Guest preview";

  const sidebar = (
    <>
      <Link className="brand-lockup" href="/" onClick={() => setMobileOpen(false)}>
        <span className="brand-mark"><Activity size={21} strokeWidth={2.4} /></span>
        <span className="brand-copy"><strong>physiomotion</strong><small>AI learning studio</small></span>
      </Link>

      <div className="workspace-switcher">
        <span className="workspace-avatar">{initialFor(accountLabel)}</span>
        <span className="workspace-copy">
          <strong>{workspaceLabel}</strong>
          <small>{user ? "Signed in" : "Sign in to save progress"}</small>
        </span>
        <ChevronDown size={15} aria-hidden="true" />
      </div>

      <nav className="side-nav" aria-label="Main navigation">
        <p className="nav-caption">LEARN</p>
        {learningNavigation.map(({ label, href, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={`nav-link${active ? " active" : ""}`}
              href={href}
              key={href}
              onClick={() => setMobileOpen(false)}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {label === "3D movement lab" && <span className="nav-live-dot" aria-label="Concept preview available" />}
            </Link>
          );
        })}

        <p className="nav-caption nav-caption-spaced">YOUR PRACTICE</p>
        {practiceNavigation.map(({ label, href, icon: Icon }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={`nav-link${active ? " active" : ""}`}
              href={href}
              key={href}
              onClick={() => setMobileOpen(false)}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {!user && <span className="soon-label" aria-hidden="true">SIGN IN</span>}
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-note">
          <div className="sidebar-note-icon"><CircleHelp size={17} /></div>
          <div><strong>Learning, not diagnosis</strong><p>For educational use only.</p></div>
        </div>
        {user ? (
          <div className="profile-row">
            <div className="profile-avatar">{initialFor(accountLabel)}</div>
            <div className="profile-copy">
              <strong>{accountLabel}</strong>
              <small>{user.email ?? "Signed in"}</small>
            </div>
            <Link className="profile-settings" href="/account" aria-label="Account settings"><Settings2 size={17} /></Link>
            <form action={signOutAction}>
              <button className="profile-signout" type="submit" aria-label="Sign out" title="Sign out"><LogOut size={16} /></button>
            </form>
          </div>
        ) : (
          <div className="profile-row">
            <div className="profile-avatar">G</div>
            <div className="profile-copy"><strong>Guest learner</strong><small>Progress is not saved</small></div>
            <Link className="profile-settings" href="/login" aria-label="Sign in"><LogIn size={17} /></Link>
          </div>
        )}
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
            <div className="preview-badge"><span /> Educational prototype</div>
            {user ? (
              <Link className="topbar-account" href="/account">{accountLabel}</Link>
            ) : (
              <Link className="topbar-account topbar-signin" href="/login"><LogIn size={14} /> Sign in</Link>
            )}
            <button className="icon-button theme-toggle" aria-label={`Switch to ${darkMode ? "light" : "dark"} theme`} onClick={() => setDarkMode((current) => !current)}>
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button className="topbar-search" onClick={() => router.push("/library")}>
              <Search size={16} /><span>Find a movement</span><kbd>⌘ K</kbd>
            </button>
          </div>
        </header>
        <main className="page-content" id="main">{children}</main>
        <footer className="app-footer"><span>PhysioMotion AI</span><span>Educational prototype · not medical advice</span></footer>
      </div>
    </div>
  );
}
