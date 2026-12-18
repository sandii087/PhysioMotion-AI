"use client";

import {
  Activity,
  BookOpen,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  Home,
  Layers,
  ListChecks,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Rotate3D,
  Search,
  Settings2,
  Sparkles,
  Sun,
  X,
  CreditCard,
  Crown,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { signOutAction } from "@/app/auth/actions";
import { PageTransition } from "@/components/page-transition";
import { GlobalSearch } from "@/components/global-search";
import type { SessionUser } from "@/lib/auth-types";
import type { Entitlements } from "@/lib/entitlements";

type NavItem = {
  label: string;
  href: string;
  icon: typeof Home;
  requiresAuth?: boolean;
  soon?: boolean;
  match?: string[];
};

type NavSection = {
  caption: string;
  items: NavItem[];
};

const navigation: NavSection[] = [
  {
    caption: "Learn",
    items: [
      { label: "Overview", href: "/", icon: Home },
      { label: "Movement library", href: "/library", icon: BookOpen, match: ["/library", "/movements"] },
      { label: "3D anatomy lab", href: "/anatomy", icon: Rotate3D },
    ],
  },
  {
    caption: "Practice",
    items: [
      { label: "AI study partner", href: "/tutor", icon: Sparkles, requiresAuth: true },
      { label: "Flashcards", href: "/flashcards", icon: Layers, requiresAuth: true },
      { label: "Quizzes & viva practice", href: "/quiz-viva", icon: CircleHelp },
    ],
  },
  {
    caption: "Plan",
    items: [
      { label: "Study planner", href: "/study", icon: CalendarDays, requiresAuth: true },
      { label: "Learning progress", href: "/progress", icon: ListChecks, requiresAuth: true },
      { label: "Plans & pricing", href: "/pricing", icon: CreditCard },
      { label: "Account settings", href: "/account", icon: Settings2, requiresAuth: true },
    ],
  },
];

const routeLabels: Array<[string, string]> = [
  ["/library", "Movement library"],
  ["/movements", "Movement detail"],
  ["/anatomy", "3D anatomy lab"],
  ["/tutor", "AI study partner"],
  ["/flashcards", "Flashcards"],
  ["/study", "Study planner"],
  ["/progress", "Learning progress"],
  ["/pricing", "Plans & pricing"],
  ["/account", "Account settings"],
  ["/quiz-viva", "Quizzes & viva practice"],
  ["/", "Overview"],
];

const AUTH_ROUTES = ["/login", "/register", "/forgot-password", "/reset-password"];

function displayNameFor(user: SessionUser) {
  if (user.displayName) return user.displayName;
  if (user.email) return user.email.split("@")[0];
  return "Student";
}

function initialFor(value: string) {
  return value.trim().charAt(0).toLocaleUpperCase() || "S";
}

function routeLabelFor(pathname: string) {
  if (pathname.startsWith("/movements/")) return "Movement detail";
  const match = routeLabels.find(([prefix]) => prefix !== "/" && (pathname === prefix || pathname.startsWith(`${prefix}/`)));
  return match?.[1] ?? "Overview";
}

function isItemActive(item: NavItem, pathname: string) {
  if (item.href === "/") return pathname === "/";
  if (item.match?.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) return true;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function persistPreference(name: string, value: string) {
  try {
    window.localStorage.setItem(name, value);
  } catch {
    // Storage can be unavailable in hardened browsing modes.
  }
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; samesite=lax`;
}

export function AppShell({
  children,
  user,
  entitlements,
  initialTheme = "light",
  initialCollapsed = false,
}: {
  children: ReactNode;
  user: SessionUser | null;
  entitlements: Entitlements;
  initialTheme?: "light" | "dark";
  initialCollapsed?: boolean;
}) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const [mobilePath, setMobilePath] = useState<string | null>(null);
  const mobileOpen = mobilePath === pathname;
  const setMobileOpen = (open: boolean) => setMobilePath(open ? pathname : null);
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [theme, setTheme] = useState<"light" | "dark">(initialTheme);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchKey, setSearchKey] = useState(0);
  const mobileCloseRef = useRef<HTMLButtonElement | null>(null);

  const isAuthRoute = AUTH_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
  const accountLabel = user ? displayNameFor(user) : "Guest learner";
  const workspaceLabel = user ? (user.role === "content_admin" ? "Content admin" : "Student workspace") : "Guest preview";

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => {
          const next = !v;
          if (next) setSearchKey((k) => k + 1);
          return next;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    if (searchOpen) setSearchOpen(false);
  }

  function changeTheme(next: "light" | "dark") {
    persistPreference("physiomotion-theme", next);
    setTheme(next);
  }

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    mobileCloseRef.current?.focus();
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMobilePath(null);
    }
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [mobileOpen]);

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

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      persistPreference("physiomotion-nav-collapsed", next ? "1" : "0");
      return next;
    });
  }

  function renderNav(onNavigate?: () => void) {
    return (
      <nav className="dock-nav" aria-label="Main navigation">
        {navigation.map((section) => (
          <div className="nav-section" key={section.caption}>
            <p className="nav-caption">{section.caption}</p>
            <ul>
              {section.items.map((item) => {
                const Icon = item.icon;
                if (item.soon) {
                  return (
                    <li key={item.href}>
                      <span
                        className="nav-link nav-link-soon"
                        role="link"
                        aria-disabled="true"
                        title="Quizzes & viva practice — coming soon"
                      >
                        <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
                        <span className="nav-label">{item.label}</span>
                        <span className="soon-label">Soon</span>
                      </span>
                    </li>
                  );
                }
                const active = isItemActive(item, pathname);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={`nav-link${active ? " active" : ""}`}
                      aria-current={active ? "page" : undefined}
                      aria-label={collapsed && !mobileOpen ? item.label : undefined}
                      title={collapsed ? item.label : undefined}
                      onClick={onNavigate}
                    >
                      <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
                      <span className="nav-label">{item.label}</span>
                      {item.requiresAuth && !user && (
                        <Lock className="nav-lock" size={13} aria-label="Sign in required" />
                      )}
                      {active && <span className="nav-active-dot" aria-hidden="true" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    );
  }

  function renderProfile(onNavigate?: () => void) {
    if (user) {
      return (
        <div className="dock-profile">
          <div className="profile-row">
            <div className="profile-avatar">{initialFor(accountLabel)}</div>
            <div className="profile-copy">
              <strong>{accountLabel}</strong>
              <small>{user.email ?? "Signed in"}</small>
            </div>
            <Link className="profile-settings" href="/account" aria-label="Account settings" onClick={onNavigate}>
              <Settings2 size={17} />
            </Link>
            <form action={signOutAction}>
              <button className="profile-signout" type="submit" aria-label="Sign out" title="Sign out">
                <LogOut size={16} />
              </button>
            </form>
          </div>
          <p className="dock-workspace">{workspaceLabel} · signed in</p>
        </div>
      );
    }
    return (
      <div className="dock-profile">
        <div className="profile-row">
          <div className="profile-avatar">G</div>
          <div className="profile-copy">
            <strong>Guest learner</strong>
            <small>Progress is not saved</small>
          </div>
          <Link className="profile-settings" href="/login" aria-label="Sign in" onClick={onNavigate}>
            <LogIn size={17} />
          </Link>
        </div>
        <Link className="dock-signin-link" href="/login" onClick={onNavigate}>
          Sign in to save progress
        </Link>
      </div>
    );
  }

  function renderBrand(onNavigate?: () => void) {
    return (
      <Link className="brand-lockup" href="/" onClick={onNavigate}>
        <span className="brand-mark" aria-hidden="true">
          <Activity size={21} strokeWidth={2.4} />
        </span>
        <span className="brand-copy">
          <strong>physiomotion</strong>
          <small>AI anatomy studio</small>
        </span>
      </Link>
    );
  }

  if (isAuthRoute) {
    return (
      <div className="app-frame app-frame-auth">
        <a className="skip-link" href="#main">
          Skip to main content
        </a>
        <div className="ambient-field" aria-hidden="true">
          <span className="ambient-orb orb-one" />
          <span className="ambient-orb orb-two" />
          <span className="ambient-orb orb-three" />
        </div>
        <header className="auth-topbar">
          {renderBrand()}
          <div className="auth-topbar-actions">
            <span className="preview-badge">
              <span aria-hidden="true" /> Educational prototype
            </span>
            <button
              className="icon-button theme-toggle"
              type="button"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              onClick={() => changeTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>
        <main className="auth-page-content" id="main">
          <PageTransition>{children}</PageTransition>
        </main>
        <footer className="app-footer app-footer-auth">
          <span>PhysioMotion AI</span>
          <span>Educational prototype · not medical advice</span>
        </footer>
      </div>
    );
  }

  return (
    <div className={`app-frame${collapsed ? " nav-collapsed" : ""}`}>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <div className="ambient-field" aria-hidden="true">
        <span className="ambient-orb orb-one" />
        <span className="ambient-orb orb-two" />
        <span className="ambient-orb orb-three" />
      </div>

      <aside className="desktop-dock glass-panel" aria-label="Primary sidebar">
        <div className="dock-head">
          {renderBrand()}
          <button
            className="dock-collapse icon-button"
            type="button"
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
            title={collapsed ? "Expand navigation" : "Collapse navigation"}
            onClick={toggleCollapsed}
          >
            <ChevronDown size={17} className={collapsed ? "collapse-icon collapse-icon-reversed" : "collapse-icon"} />
          </button>
        </div>
        <div className="dock-workspace-chip">
          <span className="workspace-avatar">{initialFor(accountLabel)}</span>
          <span className="workspace-copy">
            <strong>{workspaceLabel}</strong>
            <small>{user ? "Signed in" : "Sign in to save progress"}</small>
          </span>
        </div>
        {renderNav()}
        <div className="dock-bottom">
          <Link className="dock-upgrade" href={entitlements.isActivePaid ? "/account" : "/pricing"} onClick={undefined}>
            <span className="dock-upgrade-icon" aria-hidden="true"><Crown size={16} /></span>
            <span className="dock-upgrade-copy">
              <strong>{entitlements.isActivePaid ? `${entitlements.tier.charAt(0).toUpperCase() + entitlements.tier.slice(1)} active` : "Upgrade to Premium"}</strong>
              <small>{entitlements.isActivePaid ? "Manage subscription" : "Plans from $9.99 USD/mo"}</small>
            </span>
          </Link>
          <div className="sidebar-note">
            <div className="sidebar-note-icon">
              <CircleHelp size={17} />
            </div>
            <div>
              <strong>Learning, not diagnosis</strong>
              <p>Educational draft content only.</p>
            </div>
          </div>
          {renderProfile()}
        </div>
      </aside>

      {mobileOpen && (
        <>
          <button
            className="mobile-scrim"
            type="button"
            aria-label="Dismiss navigation overlay"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="mobile-drawer glass-panel" aria-label="Mobile navigation">
            <div className="mobile-drawer-head">
              {renderBrand(() => setMobileOpen(false))}
              <button
                ref={mobileCloseRef}
                className="mobile-close icon-button"
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <div className="dock-workspace-chip">
              <span className="workspace-avatar">{initialFor(accountLabel)}</span>
              <span className="workspace-copy">
                <strong>{workspaceLabel}</strong>
                <small>{user ? "Signed in" : "Sign in to save progress"}</small>
              </span>
            </div>
            {renderNav(() => setMobileOpen(false))}
            <div className="dock-bottom">
              <Link className="dock-upgrade" href={entitlements.isActivePaid ? "/account" : "/pricing"} onClick={() => setMobileOpen(false)}>
                <span className="dock-upgrade-icon" aria-hidden="true"><Crown size={16} /></span>
                <span className="dock-upgrade-copy">
                  <strong>{entitlements.isActivePaid ? `${entitlements.tier.charAt(0).toUpperCase() + entitlements.tier.slice(1)} active` : "Upgrade to Premium"}</strong>
                  <small>{entitlements.isActivePaid ? "Manage subscription" : "Plans from $9.99 USD/mo"}</small>
                </span>
              </Link>
              <div className="sidebar-note">
                <div className="sidebar-note-icon">
                  <CircleHelp size={17} />
                </div>
                <div>
                  <strong>Learning, not diagnosis</strong>
                  <p>Educational draft content only.</p>
                </div>
              </div>
              {renderProfile(() => setMobileOpen(false))}
            </div>
          </aside>
        </>
      )}

      <div className="app-main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu icon-button"
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div className="topbar-breadcrumb">
              <span>Workspace</span>
              <span className="breadcrumb-slash" aria-hidden="true">
                /
              </span>
              <strong>{routeLabelFor(pathname)}</strong>
            </div>
          </div>
          <div className="topbar-actions">
            <span className="preview-badge">
              <span aria-hidden="true" /> Educational prototype
            </span>
            <button
              className="topbar-search"
              type="button"
              onClick={() => { setSearchKey((k) => k + 1); setSearchOpen(true); }}
              title="Find a movement (Ctrl/⌘ K)"
              aria-haspopup="dialog"
              aria-expanded={searchOpen}
            >
              <Search size={16} aria-hidden="true" />
              <span>Find a movement</span>
              <kbd>⌘ K</kbd>
            </button>
            {user ? (
              <Link className="topbar-account" href="/account" aria-label={`Account settings for ${accountLabel}`}>
                <span className="topbar-avatar">{initialFor(accountLabel)}</span>
                <span className="topbar-account-name">{accountLabel}</span>
              </Link>
            ) : (
              <Link className="topbar-account topbar-signin" href="/login">
                <LogIn size={15} /> Sign in
              </Link>
            )}
            <button
              className="icon-button theme-toggle"
              type="button"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              onClick={() => changeTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>
        <main className="page-content" id="main">
          <PageTransition>{children}</PageTransition>
        </main>
        <footer className="app-footer">
          <span>PhysioMotion AI</span>
          <span>Educational prototype · licensed anatomy (CC BY-SA 4.0) · draft content · not medical advice</span>
        </footer>
        <GlobalSearch key={searchKey} open={searchOpen} onClose={() => setSearchOpen(false)} />
      </div>
    </div>
  );
}
