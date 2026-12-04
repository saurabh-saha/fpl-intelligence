"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export interface ConfirmOptions {
  title: string;
  /** short lines; shown as bullets when there is more than one */
  lines?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  /** red confirm button for destructive actions */
  danger?: boolean;
}

/** In-app replacement for window.confirm: `const [dialog, ask] = useConfirm()`, render `{dialog}`, then `if (!(await ask({...}))) return;`. */
export function useConfirm(): [React.ReactNode, (o: ConfirmOptions) => Promise<boolean>] {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const okRef = useRef<HTMLButtonElement>(null);

  const ask = useCallback((o: ConfirmOptions) => new Promise<boolean>((resolve) => { resolver.current = resolve; setOpts(o); }), []);
  const close = (ok: boolean) => { resolver.current?.(ok); resolver.current = null; setOpts(null); };

  useEffect(() => {
    if (!opts) return;
    okRef.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(false); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts]);

  const dialog = opts && (
    <div className="fixed inset-0 z-50 grid place-items-center bg-fpl-purple/40 p-4" onClick={() => close(false)} data-testid="confirm-dialog">
      <div role="alertdialog" aria-modal="true" aria-labelledby="cd-title" className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 id="cd-title" className="text-lg font-black text-fpl-purple">{opts.title}</h2>
        {opts.lines && opts.lines.length === 1 && <p className="mt-2 text-sm text-slate-600">{opts.lines[0]}</p>}
        {opts.lines && opts.lines.length > 1 && <ul className="mt-2 space-y-1.5 text-sm text-slate-600">{opts.lines.map((l, i) => <li key={i} className="flex gap-2"><span className="text-fpl-purple">•</span><span>{l}</span></li>)}</ul>}
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={() => close(false)} className="rounded-full bg-fpl-bg px-4 py-2 text-sm font-bold text-fpl-purple" data-testid="confirm-cancel">{opts.cancelLabel ?? "Cancel"}</button>
          <button ref={okRef} onClick={() => close(true)} className={`rounded-full px-4 py-2 text-sm font-extrabold ${opts.danger ? "bg-rose-600 text-white" : "bg-fpl-green text-fpl-purple"}`} data-testid="confirm-ok">{opts.confirmLabel ?? "OK"}</button>
        </div>
      </div>
    </div>
  );
  return [dialog, ask];
}
