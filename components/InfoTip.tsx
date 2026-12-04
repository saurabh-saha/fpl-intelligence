"use client";
import { useEffect, useRef } from "react";

/** A small ⓘ that opens a short explanation (tap or hover-free, works on mobile). Closes on outside click or Escape. */
export function InfoTip({ children, label = "More info", align = "right" }: { children: React.ReactNode; label?: string; align?: "left" | "right" }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      if (ref.current?.open && !(e.target instanceof Node && ref.current.contains(e.target))) ref.current.open = false;
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && ref.current && (ref.current.open = false);
    document.addEventListener("click", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", esc); };
  }, []);
  return (
    <details ref={ref} className="relative shrink-0">
      <summary aria-label={label} title={label} className="grid h-7 w-7 cursor-pointer list-none place-items-center rounded-full bg-fpl-bg text-xs font-black text-fpl-purple hover:bg-fpl-purple/10 [&::-webkit-details-marker]:hidden">i</summary>
      <div className={`absolute z-30 mt-2 w-64 rounded-xl bg-white p-3 text-[12px] leading-snug text-slate-600 shadow-xl ring-1 ring-black/10 ${align === "right" ? "right-0" : "left-0"}`}>{children}</div>
    </details>
  );
}
