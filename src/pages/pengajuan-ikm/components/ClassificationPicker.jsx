import { useEffect, useRef, useState } from "react";
import { HiOutlineCheck, HiOutlineChevronDown, HiOutlineMagnifyingGlass, HiOutlinePlus, HiOutlineXMark } from "react-icons/hi2";
import { cn, rupiah, formatRupiahInput, stripRupiah } from "../utils/format";

// Disalin dari Pengajuan Alora (PengajuanDetailModal) agar cara memilih klasifikasi sama persis.
// Pilihan klasifikasi (multi) — dipakai di panel Proses Pembayaran & Edit Info
export default function ClassificationPicker({ options, value, onChange, custom, onCustomChange, onAddCustom, adding,
    splits = {}, onSplitsChange, totalNominal = 0 }) {
    const toggle = (id) => {
        const s = String(id);
        const next = value.includes(s) ? value.filter(v => v !== s) : [...value, s];
        onChange(next);
        if (onSplitsChange && value.includes(s)) {
            const rest = { ...splits };
            delete rest[s];
            onSplitsChange(rest);
        }
    };
    // Satu input dipakai ganda: filter daftar, sekaligus nama klasifikasi baru
    const q = custom.trim().toLowerCase();
    const shown = q ? options.filter(c => c.classification_name?.toLowerCase().includes(q)) : options;
    const exactExists = options.some(c => c.classification_name?.toLowerCase() === q);
    const canCreate = q.length >= 2 && !exactExists;
    const selected = value
        .map(id => options.find(c => String(c.id) === id))
        .filter(Boolean);
    const splitSum = selected.reduce((a, c) => a + (Number(stripRupiah(splits[String(c.id)] || "")) || 0), 0);
    const splitTotal = Number(totalNominal || 0);

    const showSplit = !!onSplitsChange && selected.length > 1;

    // Tutup dropdown saat klik di luar
    const boxRef = useRef(null);
    const [openList, setOpenList] = useState(false);
    useEffect(() => {
        if (!openList) return;
        const onDocDown = (e) => {
            if (boxRef.current && !boxRef.current.contains(e.target)) setOpenList(false);
        };
        document.addEventListener("mousedown", onDocDown);
        return () => document.removeEventListener("mousedown", onDocDown);
    }, [openList]);

    const summary = selected.length === 0
        ? "— Pilih klasifikasi —"
        : selected.length === 1
            ? selected[0].classification_name
            : `${selected.length} klasifikasi dipilih`;

    return (
        <div ref={boxRef} className="relative">
            {/* Trigger — tampil seperti select biasa */}
            <button type="button" onClick={() => setOpenList(o => !o)}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-cyan-200 bg-white px-3 py-2 text-left text-sm outline-none transition focus:ring-2 focus:ring-cyan-200">
                <span className={cn("min-w-0 flex-1 truncate", selected.length ? "text-slate-700" : "text-slate-400")}>
                    {summary}
                </span>
                <HiOutlineChevronDown className={cn("h-4 w-4 shrink-0 text-slate-400 transition", openList && "rotate-180")} />
            </button>

            {/* Panel dropdown */}
            {openList && (
                <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-xl border border-cyan-200 bg-white shadow-lg shadow-slate-200/70">
                    <div className="relative border-b border-slate-200">
                        <HiOutlineMagnifyingGlass className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                            autoFocus
                            className="w-full bg-white py-2 pl-8 pr-3 text-xs outline-none placeholder:text-slate-400"
                            value={custom}
                            maxLength={100}
                            onChange={e => onCustomChange(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); if (canCreate) onAddCustom(); } }}
                            placeholder="Cari klasifikasi, atau ketik nama baru..." />
                    </div>

                    <div className="max-h-52 overflow-y-auto">
                        {options.length === 0 && (
                            <p className="px-2.5 py-2 text-xs text-slate-400">Memuat klasifikasi...</p>
                        )}
                        {options.length > 0 && shown.length === 0 && !canCreate && (
                            <p className="px-2.5 py-2 text-xs text-slate-400">Tidak ada yang cocok.</p>
                        )}
                        {shown.map(c => {
                            const on = value.includes(String(c.id));
                            return (
                                <button key={c.id} type="button" onClick={() => toggle(c.id)}
                                    className={cn(
                                        "flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs transition",
                                        on ? "bg-cyan-50/60 font-semibold text-cyan-700" : "text-slate-600 hover:bg-slate-50"
                                    )}>
                                    <span className={cn(
                                        "grid h-4 w-4 shrink-0 place-items-center rounded border transition",
                                        on ? "border-cyan-600 bg-cyan-600 text-white" : "border-slate-300 bg-white"
                                    )}>
                                        {on && <HiOutlineCheck className="h-3 w-3" />}
                                    </span>
                                    <span className="min-w-0 flex-1 truncate">{c.classification_name}</span>
                                </button>
                            );
                        })}
                    </div>

                    {canCreate && (
                        <button type="button" onClick={onAddCustom} disabled={adding}
                            className="flex w-full items-center justify-center gap-1.5 border-t border-dashed border-cyan-300 bg-cyan-50/60 px-3 py-2 text-[11px] font-semibold text-cyan-700 transition hover:bg-cyan-50 disabled:opacity-50">
                            <HiOutlinePlus className="h-3.5 w-3.5" />
                            {adding ? "Menambahkan..." : `Tambah "${custom.trim()}" sebagai klasifikasi baru`}
                        </button>
                    )}

                    <button type="button" onClick={() => setOpenList(false)}
                        className="w-full border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100">
                        Selesai
                    </button>
                </div>
            )}

            {/* Terpilih — satu baris per klasifikasi, nominal langsung di sampingnya */}
            {selected.length > 0 && (
                <div className="mt-1.5 divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200">
                    {selected.map(c => (
                        <div key={c.id} className="flex items-center gap-2 bg-cyan-50/40 px-2.5 py-1.5">
                            <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-700">
                                {c.classification_name}
                            </span>
                            {showSplit && (
                                <div className="relative w-32 shrink-0">
                                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">Rp</span>
                                    <input
                                        className="w-full rounded-lg border border-slate-200 bg-white py-1 pl-6 pr-2 text-right text-xs tabular-nums outline-none focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100"
                                        inputMode="numeric"
                                        value={splits[String(c.id)] || ""}
                                        onChange={e => onSplitsChange({ ...splits, [String(c.id)]: formatRupiahInput(e.target.value) })}
                                        placeholder="0" />
                                </div>
                            )}
                            <button type="button" onClick={() => toggle(c.id)} aria-label={`Hapus ${c.classification_name}`}
                                className="grid h-5 w-5 shrink-0 place-items-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-rose-600">
                                <HiOutlineXMark className="h-4 w-4" />
                            </button>
                        </div>
                    ))}
                    {showSplit && (
                        <div className="flex items-center justify-between bg-white px-2.5 py-1.5 text-[11px]">
                            <span className="text-slate-500">Total split</span>
                            <span className={cn("font-semibold tabular-nums",
                                splitSum > 0 && splitSum === splitTotal ? "text-emerald-600" : "text-slate-700")}>
                                {rupiah(splitSum)}
                            </span>
                        </div>
                    )}
                </div>
            )}
            {showSplit && splitTotal > 0 && splitSum > 0 && splitSum !== splitTotal && (
                <p className="mt-1 text-[10px] font-medium text-amber-600">
                    {splitTotal > splitSum
                        ? `Kurang ${rupiah(splitTotal - splitSum)} dari Nominal Bayar (${rupiah(splitTotal)}).`
                        : `Lebih ${rupiah(splitSum - splitTotal)} dari Nominal Bayar (${rupiah(splitTotal)}).`}
                </p>
            )}
        </div>
    );
}
