"use client";

import Link from "next/link";

type NavKey = "explore" | "learn" | "train" | "chords" | "band" | "songs" | "review";

const NAV_ITEMS: { key: NavKey; label: string; href: string }[] = [
  { key: "explore", label: "Explore", href: "/" },
  { key: "learn", label: "Learn", href: "/learn" },
  { key: "train", label: "Train", href: "/train" },
  { key: "chords", label: "Chords", href: "/chords" },
  { key: "band", label: "Band", href: "/band" },
  { key: "songs", label: "Songs", href: "/songs" },
  { key: "review", label: "Review", href: "/review" },
];

export function FretwiseHeader({ active, status = "Saved on this device" }: { active: NavKey; status?: string }) {
  return (
    <header className="topbar">
      <Link className="brand" href="/" aria-label="Fretwise home">
        <span className="brand-mark"><span /></span>
        <span>Fretwise</span>
      </Link>
      <nav className="topbar-center app-nav" aria-label="Fretwise sections">
        {NAV_ITEMS.map((item) => (
          <Link key={item.key} className={active === item.key ? "active" : ""} href={item.href} aria-current={active === item.key ? "page" : undefined}>{item.label}</Link>
        ))}
      </nav>
      <div className="topbar-right">
        <span className="saved-state"><span className="status-dot" />{status}</span>
      </div>
    </header>
  );
}
