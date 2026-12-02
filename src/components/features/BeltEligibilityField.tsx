"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown } from "lucide-react";
import { BELTS, RED, eligibilityBelts, eligibilityText, type Belt } from "@/lib/belts";

/** A small picture of the belt: its colour, the red bar, or the red-and-white panels. */
export function BeltSwatch({ belt, small }: { belt: Belt; small?: boolean }) {
  return (
    <span
      aria-hidden
      className={`relative inline-block shrink-0 overflow-hidden rounded-full ring-1 ring-inset ring-slate-900/20 ${small ? "h-2.5 w-6" : "h-3.5 w-12"}`}
      style={{ background: belt.striped ? `repeating-linear-gradient(90deg, ${RED} 0 25%, #fff 25% 50%)` : belt.color }}
    >
      {belt.redBar && <span className="absolute inset-y-0 left-0 w-[35%]" style={{ background: RED }} />}
    </span>
  );
}

/**
 * Belts allowed in a tournament; several can be picked. Saves the labels comma-separated in grade order
 * ("Yellow Belt, Orange Belt"), or "" for open to all belts.
 * Index 0 in the list is "Open to all belts"; index i + 1 is BELTS[i].
 */
export default function BeltEligibilityField({ value, onChange, className }: {
  value: string;
  onChange: (value: string) => void;
  /** Classes for the closed field, to match the form's other inputs */
  className: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const parsed = eligibilityBelts(value);
  const selected = parsed ?? [];
  const isOn = (b: Belt) => selected.some((s) => s.value === b.value);
  const count = BELTS.length + 1;

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent | FocusEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("focusin", away);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("focusin", away);
    };
  }, [open]);

  useEffect(() => {
    if (open) list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const openList = () => {
    setActive(0);
    setOpen(true);
  };
  // Clicking a belt adds or removes it; the list stays open so several can be picked.
  const toggle = (i: number) => {
    if (i === 0) { onChange(""); return; }
    const b = BELTS[i - 1];
    onChange(eligibilityText(isOn(b) ? selected.filter((s) => s.value !== b.value) : [...selected, b]));
  };

  function onKeyDown(e: KeyboardEvent) {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); openList(); }
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(count - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(count - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(active); }
    else if (e.key === "Escape" || e.key === "Tab") { setOpen(false); }
  }

  const row = (i: number) =>
    `flex cursor-pointer items-center gap-3 px-4 py-2 text-sm ${i === active ? "bg-orange-50 text-slate-900" : "text-slate-700"}`;
  const box = (on: boolean) => (
    <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${on ? "border-[#FF7400] bg-[#FF7400] text-white" : "border-slate-300 bg-white"}`}>
      {on && <Check size={12} strokeWidth={3} />}
    </span>
  );

  let summary: React.ReactNode;
  if (!value) {
    summary = <span className="min-w-0 flex-1 truncate text-slate-500">Open to all belts</span>;
  } else if (!parsed) {
    // An old free-text value (e.g. "NA") still shows until belts are picked.
    summary = <span className="min-w-0 flex-1 truncate text-slate-900">{value}</span>;
  } else if (selected.length === 1) {
    summary = (
      <>
        <BeltSwatch belt={selected[0]} />
        <span className="min-w-0 flex-1 truncate text-slate-900">{selected[0].label}</span>
      </>
    );
  } else {
    summary = (
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <span className="flex shrink-0 items-center -space-x-2">
          {selected.slice(0, 5).map((b) => <BeltSwatch key={b.value} belt={b} small />)}
        </span>
        <span className="truncate text-slate-900">{selected.length} belts selected</span>
      </span>
    );
  }

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-haspopup="listbox"
        title={value || undefined}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={`${className} flex items-center gap-3 text-left`}
      >
        {summary}
        <ChevronDown size={16} className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <ul
          ref={list}
          id={`${id}-list`}
          role="listbox"
          aria-multiselectable
          aria-label="Allowed belts"
          className="absolute z-30 mt-1.5 max-h-80 w-full min-w-[16rem] overflow-y-auto rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl shadow-slate-900/10"
        >
          <li role="presentation">
            <div role="option" data-index={0} aria-selected={!value} onMouseEnter={() => setActive(0)}
              onMouseDown={(e) => e.preventDefault()} onClick={() => toggle(0)} className={row(0)}>
              {box(!value)}
              <span className="min-w-0 flex-1 font-semibold">Open to all belts</span>
            </div>
          </li>
          {BELTS.map((b, n) => {
            const i = n + 1;
            const on = isOn(b);
            return (
              <li key={b.value} role="presentation">
                {(n === 0 || BELTS[n - 1].group !== b.group) && (
                  <p className="mt-1.5 border-t border-slate-100 px-4 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {b.group}
                  </p>
                )}
                <div role="option" data-index={i} aria-selected={on} onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()} onClick={() => toggle(i)} className={row(i)}>
                  {box(on)}
                  <BeltSwatch belt={b} />
                  <span className="min-w-0 flex-1">{b.label}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
