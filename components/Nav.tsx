"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const primary = [
  { href: "/team-builder", label: "New squad" },
  { href: "/my-team", label: "My Team" },
  { href: "/news", label: "News" },
];

const more = [
  { href: "/strategies/balanced-plus", label: "Balanced Plus" },
  { href: "/players", label: "Players" },
  { href: "/dashboard", label: "Dashboard" },
];

export function Nav() {
  const path = usePathname();
  const moreActive = more.some((l) => path.startsWith(l.href));
  return (
    <header className="sticky top-0 z-30 bg-gradient-to-r from-fpl-purple to-fpl-purple-2 text-white shadow-md">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-3 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-extrabold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-fpl-green text-fpl-purple">⚽</span>
          <span className="hidden sm:inline">FPL Intelligence</span>
        </Link>
        <nav className="ml-auto flex min-w-0 items-center gap-0.5 whitespace-nowrap text-[13px] font-semibold sm:gap-1 sm:text-sm">
          {primary.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-full px-2.5 py-1.5 transition sm:px-3 ${path.startsWith(l.href) ? "bg-fpl-green text-fpl-purple" : "hover:bg-white/15"}`}
            >
              {l.label}
            </Link>
          ))}
          <details className="relative">
            <summary
              className={`cursor-pointer list-none rounded-full px-2.5 py-1.5 transition sm:px-3 ${moreActive ? "bg-fpl-green text-fpl-purple" : "hover:bg-white/15"}`}
            >
              More ▾
            </summary>
            <div className="absolute right-0 mt-2 min-w-40 rounded-xl bg-white p-1 text-fpl-purple shadow-lg">
              {more.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`block rounded-lg px-3 py-2 ${path.startsWith(l.href) ? "bg-fpl-green" : "hover:bg-black/5"}`}
                >
                  {l.label}
                </Link>
              ))}
            </div>
          </details>
        </nav>
      </div>
    </header>
  );
}
