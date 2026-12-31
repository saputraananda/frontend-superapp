import { HiOutlineMagnifyingGlass, HiOutlineInbox } from "react-icons/hi2";
import { cn, TH } from "../utils/whFormat";

// Tabel ↔ kartu ditentukan lebar AREA tabel, bukan lebar layar, supaya tidak terpotong saat sidebar terbuka.
// Kelas ditulis utuh agar terbaca Tailwind.
const SWITCH = {
  md: { table: "hidden [@container(min-width:820px)]:block", cards: "[@container(min-width:820px)]:hidden" },
  lg: { table: "hidden [@container(min-width:1000px)]:block", cards: "[@container(min-width:1000px)]:hidden" },
};
const CARD_GRID = "grid gap-3 bg-slate-50 p-3 [@container(min-width:600px)]:grid-cols-2 [@container(min-width:600px)]:p-4 [@container(min-width:820px)]:grid-cols-3";
const CARD_SKIN = "[&>div]:rounded-2xl [&>div]:border [&>div]:border-slate-200 [&>div]:bg-white [&>div]:shadow-sm";

/**
 * Tabel WMS tanpa scroll samping. Area sempit → `cards` (array kartu, atau satu CardMessage).
 * wide: tabel berkolom banyak, baru tampil di area ≥ 1000px (biasa ≥ 820px).
 * plainCards: kartu sudah punya bingkai sendiri.
 */
export function WhTable({ head, children, cards, wide, plainCards }) {
  const at = SWITCH[wide ? "lg" : "md"];
  return (
    <div className="[container-type:inline-size]">
      <div className={at.table}>
        <table className="w-full text-[13px] text-slate-700">
          <thead className="border-b border-slate-200 bg-slate-50/80">
            <tr>
              {head.map((h) => (
                <th key={h.label} className={cn(TH, h.className)}>{h.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">{children}</tbody>
        </table>
      </div>
      <div className={cn(at.cards, Array.isArray(cards) && CARD_GRID, Array.isArray(cards) && !plainCards && CARD_SKIN)}>{cards}</div>
    </div>
  );
}

/** Pesan memuat / kosong untuk tampilan kartu. */
export function CardMessage({ loading, text }) {
  return (
    <div className="px-4 py-12 text-center">
      {loading ? (
        <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-[#5f1340]" />
      ) : (
        <p className="text-sm text-slate-400">{text}</p>
      )}
    </div>
  );
}

/** Pasangan label–nilai di kartu mobile. */
export function CardField({ label, children, className }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
      <div className="mt-0.5 text-[13px] text-slate-700">{children}</div>
    </div>
  );
}

/** Baris "Memuat..." / kosong di dalam tbody. */
export function TableMessage({ colSpan, loading, text }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-14 text-center">
        {loading ? (
          <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-[#5f1340]" />
        ) : (
          <div className="flex flex-col items-center gap-2 text-slate-400">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-slate-100">
              <HiOutlineInbox className="h-5 w-5" />
            </span>
            <p className="text-sm">{text}</p>
          </div>
        )}
      </td>
    </tr>
  );
}

export function Toolbar({ children }) {
  return <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">{children}</div>;
}

export function SearchBox({ value, onChange, placeholder, className }) {
  return (
    <div className={cn("relative w-full sm:w-72", className)}>
      <HiOutlineMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#5f1340] focus:ring-2 focus:ring-[#5f1340]/15" />
    </div>
  );
}

/** Pilihan bersegmen (mis. status). options: [{ key, label, count? }] */
export function Segmented({ options, value, onChange }) {
  return (
    <div className="inline-flex max-w-full overflow-x-auto rounded-lg bg-slate-100 p-0.5">
      {options.map((o) => (
        <button key={o.key} type="button" onClick={() => onChange(o.key)}
          className={cn("inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-3 text-[13px] font-semibold transition",
            value === o.key ? "bg-white text-[#5f1340] shadow-sm" : "text-slate-500 hover:text-slate-700")}>
          {o.label}
          {o.count > 0 && (
            <span className="rounded-full bg-amber-100 px-1.5 text-[10px] font-bold text-amber-700">{o.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Pager({ page, pages, total, unit, onPage }) {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500 sm:px-5">
      <span>{total} {unit}</span>
      <div className="flex items-center gap-1">
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}
          className="h-7 w-7 rounded-md border border-slate-200 disabled:opacity-40">‹</button>
        <span className="px-2 tabular-nums">{page} / {pages}</span>
        <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)}
          className="h-7 w-7 rounded-md border border-slate-200 disabled:opacity-40">›</button>
      </div>
    </div>
  );
}
