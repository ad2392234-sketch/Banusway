"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS: { href: string; label: string; ownerOnly?: boolean }[] = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/doubts", label: "Doubts" },
  { href: "/admin/insights", label: "Insights" },
  { href: "/admin/materials", label: "Study material" },
  { href: "/admin/knowledge", label: "Saved answers" },
  { href: "/admin/tests", label: "Practice tests" },
  { href: "/admin/batches", label: "Batches" },
  { href: "/admin/usage", label: "Usage", ownerOnly: true },
  { href: "/admin/settings", label: "Settings" },
];

export function NavLinks({ isOwner, flaggedCount }: { isOwner: boolean; flaggedCount: number }) {
  const path = usePathname();
  const links = LINKS.filter((l) => isOwner || !l.ownerOnly);
  return (
    <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4">
      {links.map((l) => {
        const active = l.href === "/admin" ? path === "/admin" : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap ${active ? "border-brand-600 text-brand-700" : "border-transparent text-gray-600 hover:text-gray-900"}`}
          >
            {l.label}
            {l.href === "/admin/doubts" && flaggedCount > 0 && (
              <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">{flaggedCount}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
