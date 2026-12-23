import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
    HiOutlineXMark,
    HiOutlineCube,
    HiOutlineMagnifyingGlass,
    HiOutlineCheck,
} from "react-icons/hi2";

function cn(...c) { return c.filter(Boolean).join(" "); }

/**
 * Modal pilih "item turunan" (WMS) untuk sebuah kategori — dipakai Master Klasifikasi Pembelian
 * dan Kategori Petty Cash.
 *
 * props:
 *  - title, subtitle, note
 *  - companies?: [{ id, label, ready }] — tab unit bisnis (opsional)
 *  - load(companyId) → Promise<{ items: [{id, code, name, unit, usedIn?: string[]}], selectedIds: number[] }>
 *  - save(companyId, ids) → Promise<string message>
 *  - onClose, onSaved(msg), onError(msg)
 */
export default function InventoryItemPickerModal({
    title = "Item Turunan", subtitle, note, companies, load, save, onClose, onSaved, onError,
}) {
    const [companyId, setCompanyId] = useState(companies?.find(c => c.ready)?.id ?? null);
    const [items, setItems] = useState([]);
    const [selected, setSelected] = useState(new Set());
    const [search, setSearch] = useState("");
    const [onlySelected, setOnlySelected] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let alive = true;
        (async () => {
            setLoading(true);
            try {
                const r = await load(companyId);
                if (!alive) return;
                setItems(r.items || []);
                setSelected(new Set((r.selectedIds || []).map(Number)));
            } catch (err) {
                onError?.(err.message || "Gagal memuat item");
            } finally {
                if (alive) setLoading(false);
            }
        })();
        return () => { alive = false; };
    }, [companyId]); // eslint-disable-line react-hooks/exhaustive-deps

    const visible = useMemo(() => {
        const q = search.trim().toLowerCase();
        return items.filter(i => {
            if (onlySelected && !selected.has(Number(i.id))) return false;
            if (!q) return true;
            return `${i.name} ${i.code || ""}`.toLowerCase().includes(q);
        });
    }, [items, search, onlySelected, selected]);

    const toggle = (id) => setSelected(prev => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });

    const allVisibleChecked = visible.length > 0 && visible.every(i => selected.has(Number(i.id)));
    const toggleAllVisible = () => setSelected(prev => {
        const next = new Set(prev);
        visible.forEach(i => (allVisibleChecked ? next.delete(Number(i.id)) : next.add(Number(i.id))));
        return next;
    });

    const doSave = async () => {
        setSaving(true);
        try {
            const msg = await save(companyId, [...selected]);
            onSaved?.(msg || "Item turunan disimpan");
        } catch (err) {
            onError?.(err.message || "Gagal menyimpan item turunan");
        } finally {
            setSaving(false);
        }
    };

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={saving ? undefined : onClose} />
            <div className="relative flex w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-2xl animate-fade-in"
                style={{ maxHeight: "92vh" }}>
                {/* Header */}
                <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4">
                    <div className="flex items-center gap-2.5">
                        <span className="grid h-9 w-9 place-items-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-600">
                            <HiOutlineCube className="h-4 w-4" />
                        </span>
                        <div>
                            <h3 className="text-sm font-bold tracking-tight text-slate-800">{title}</h3>
                            {subtitle && <p className="mt-0.5 text-[11px] text-slate-400">{subtitle}</p>}
                        </div>
                    </div>
                    <button type="button" onClick={onClose} disabled={saving} aria-label="Tutup"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-50 hover:text-slate-600">
                        <HiOutlineXMark className="h-4 w-4" />
                    </button>
                </div>

                {/* Body */}
                <div className="flex min-h-0 flex-1 flex-col gap-3 px-6 py-4">
                    {note && (
                        <p className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-3.5 py-2.5 text-[11px] leading-relaxed text-indigo-700">
                            {note}
                        </p>
                    )}

                    {companies?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                            {companies.map(c => (
                                <button key={c.id} type="button" disabled={!c.ready || saving}
                                    onClick={() => setCompanyId(c.id)}
                                    title={c.ready ? "" : "Segera hadir"}
                                    className={cn("rounded-xl border px-3 py-1.5 text-xs font-semibold transition",
                                        companyId === c.id
                                            ? "border-indigo-600 bg-indigo-600 text-white"
                                            : c.ready
                                                ? "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                                                : "cursor-not-allowed border-dashed border-slate-200 bg-slate-50 text-slate-300")}>
                                    {c.label}{!c.ready && " · segera"}
                                </button>
                            ))}
                        </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative min-w-[200px] flex-1">
                            <HiOutlineMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari item..."
                                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30" />
                        </div>
                        <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-500">
                            <input type="checkbox" checked={onlySelected} onChange={e => setOnlySelected(e.target.checked)}
                                className="h-4 w-4 rounded border-slate-300 text-indigo-600" />
                            Hanya yang dipilih
                        </label>
                        <span className="rounded-lg bg-indigo-50 px-2 py-1 text-xs font-bold tabular-nums text-indigo-700">
                            {selected.size} dipilih
                        </span>
                    </div>

                    <div className="min-h-[240px] flex-1 overflow-y-auto rounded-2xl border border-slate-200">
                        {loading ? (
                            <p className="px-4 py-12 text-center text-sm text-slate-400">Memuat item...</p>
                        ) : visible.length === 0 ? (
                            <p className="px-4 py-12 text-center text-sm text-slate-400">Tidak ada item</p>
                        ) : (
                            <table className="w-full text-sm">
                                <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                                    <tr>
                                        <th className="w-10 px-3 py-2.5 text-center">
                                            <input type="checkbox" checked={allVisibleChecked} onChange={toggleAllVisible}
                                                aria-label="Pilih semua yang tampil"
                                                className="h-4 w-4 rounded border-slate-300 text-indigo-600" />
                                        </th>
                                        <th className="px-3 py-2.5 text-left font-semibold">Item</th>
                                        <th className="w-20 px-3 py-2.5 text-left font-semibold">Satuan</th>
                                        <th className="px-3 py-2.5 text-left font-semibold">Juga dipakai di</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {visible.map(i => {
                                        const id = Number(i.id);
                                        const on = selected.has(id);
                                        return (
                                            <tr key={id} onClick={() => toggle(id)}
                                                className={cn("cursor-pointer transition", on ? "bg-indigo-50/50" : "hover:bg-slate-50")}>
                                                <td className="px-3 py-2 text-center">
                                                    <input type="checkbox" checked={on} onChange={() => toggle(id)} onClick={e => e.stopPropagation()}
                                                        className="h-4 w-4 rounded border-slate-300 text-indigo-600" />
                                                </td>
                                                <td className="px-3 py-2">
                                                    <p className="font-semibold text-slate-700">{i.name}</p>
                                                    {i.code && <p className="text-[11px] text-slate-400">{i.code}</p>}
                                                </td>
                                                <td className="px-3 py-2 text-xs text-slate-500">{i.unit || "—"}</td>
                                                <td className="px-3 py-2 text-[11px] text-slate-400">{(i.usedIn || []).join(", ") || "—"}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/50 px-6 py-4">
                    <button type="button" onClick={onClose} disabled={saving}
                        className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60">
                        Batal
                    </button>
                    <button type="button" onClick={doSave} disabled={saving || loading}
                        className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-6 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60">
                        {saving
                            ? <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                            : <HiOutlineCheck className="h-4 w-4" />}
                        {saving ? "Menyimpan..." : "Simpan Item Turunan"}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
