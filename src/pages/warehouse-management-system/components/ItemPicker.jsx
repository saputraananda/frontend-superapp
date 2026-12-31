import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HiOutlineChevronDown, HiOutlineMagnifyingGlass, HiCheck } from "react-icons/hi2";
import { cn, fmtQty } from "../utils/whFormat";

const PANEL_H = 300;

const stockText = (i) => (i.qty_current == null ? i.unit : `Stok ${fmtQty(i.qty_current)} ${i.unit || ""}`);

/** Pilih item dengan pencarian. metaOf: teks kanan tiap item (bawaan: stok); bila diisi, tampil juga setelah dipilih. Daftar dirender di body supaya tidak terpotong area scroll modal. */
export default function ItemPicker({ items, value, onChange, placeholder = "Pilih item", metaOf }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const panelRef = useRef(null);
  const listRef = useRef(null);

  const selected = items.find((i) => String(i.item_id) === String(value));
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? items.filter((i) => `${i.name} ${i.code || ""}`.toLowerCase().includes(s)) : items;
  }, [items, q]);

  const place = useCallback(() => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom - 12;
    const up = below < PANEL_H && r.top > below;
    const width = Math.min(Math.max(r.width, 260), window.innerWidth - 16);
    setPos({
      left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)),
      width,
      maxHeight: Math.min(PANEL_H, Math.max(160, up ? r.top - 12 : below)),
      ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
    });
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => {
      if (!btnRef.current?.contains(e.target) && !panelRef.current?.contains(e.target)) setOpen(false);
    };
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    document.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open, place]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const pick = (i) => { onChange(String(i.item_id)); setOpen(false); btnRef.current?.focus(); };
  const onKey = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, list.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (list[active]) pick(list[active]); }
    else if (e.key === "Escape" || e.key === "Tab") { setOpen(false); btnRef.current?.focus(); }
  };

  return (
    <>
      <button ref={btnRef} type="button" aria-haspopup="listbox" aria-expanded={open}
        onClick={() => { setQ(""); setActive(0); place(); setOpen((o) => !o); }}
        className={cn("flex h-10 w-full items-center gap-2 rounded-xl border bg-white px-3 text-left text-[13px] outline-none transition focus-visible:ring-2 focus-visible:ring-[#5f1340]/20",
          open ? "border-[#5f1340] ring-2 ring-[#5f1340]/20" : "border-slate-200 hover:border-slate-300")}>
        <span className={cn("min-w-0 flex-1 truncate", selected ? "font-semibold text-slate-800" : "text-slate-400")}>
          {selected?.name || placeholder}
        </span>
        {selected && metaOf && <span className="shrink-0 text-xs tabular-nums text-slate-500">{metaOf(selected)}</span>}
        <HiOutlineChevronDown className={cn("h-4 w-4 shrink-0 text-slate-400 transition", open && "rotate-180")} />
      </button>

      {open && pos && createPortal(
        <div ref={panelRef} style={{ position: "fixed", zIndex: 10001, ...pos }}
          className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 px-3">
            <HiOutlineMagnifyingGlass className="h-4 w-4 shrink-0 text-slate-400" />
            <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} onKeyDown={onKey}
              placeholder="Cari nama item" aria-label="Cari item"
              className="h-10 w-full bg-transparent text-[13px] text-slate-800 outline-none placeholder:text-slate-400" />
          </div>
          <div ref={listRef} role="listbox" className="min-h-0 flex-1 overflow-y-auto p-1">
            {list.length === 0 && <p className="px-3 py-6 text-center text-xs text-slate-400">Item tidak ditemukan</p>}
            {list.map((i, idx) => {
              const on = String(i.item_id) === String(value);
              return (
                <button key={i.item_id} type="button" role="option" aria-selected={on} data-idx={idx}
                  onClick={() => pick(i)} onMouseEnter={() => setActive(idx)}
                  className={cn("flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left", idx === active && "bg-[#5f1340]/5")}>
                  <span className={cn("min-w-0 flex-1 text-[13px] leading-tight", on ? "font-semibold text-[#5f1340]" : "text-slate-700")}>{i.name}</span>
                  <span className="shrink-0 text-[11px] tabular-nums text-slate-400">
                    {(metaOf || stockText)(i)}
                  </span>
                  {on && <HiCheck className="h-4 w-4 shrink-0 text-[#5f1340]" />}
                </button>
              );
            })}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
