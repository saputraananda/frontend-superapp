import { useEffect, useMemo, useState } from "react";
import { api } from "../../../lib/api";
import { newPayItemRow, digits, fmtDigits } from "../utils/payItems";
import { HiOutlineCube, HiOutlinePlus, HiOutlineTrash, HiOutlineLockClosed } from "react-icons/hi2";

function cn(...c) { return c.filter(Boolean).join(" "); }
const fmtRp = (n) => `Rp ${new Intl.NumberFormat("id-ID").format(Math.round(Number(n) || 0))}`;

/**
 * Item Pembelian (WMS) di form bayar Finance.
 * Hanya tampil untuk klasifikasi yang punya item turunan (atur di menu Klasifikasi).
 * Item yang disimpan masuk Warehouse Alora sebagai "Menunggu Diterima".
 */
export default function PayItemsEditor({ classIds, classOptions, value, onChange, locked }) {
    const idsKey = (classIds || []).map(Number).sort((a, b) => a - b).join(",");
    // Opsi item per kumpulan klasifikasi; loading = hasil terakhir belum untuk idsKey sekarang
    const [fetched, setFetched] = useState({ key: "", data: {} });
    const loading = !!idsKey && fetched.key !== idsKey;
    const options = useMemo(() => (idsKey && fetched.key === idsKey ? fetched.data : {}), [idsKey, fetched]);

    useEffect(() => {
        if (!idsKey) return;
        let alive = true;
        api(`/pengajuan/classification-items?ids=${idsKey}`)
            .then(r => { if (alive) setFetched({ key: idsKey, data: r.data || {} }); })
            .catch(() => { if (alive) setFetched({ key: idsKey, data: {} }); });
        return () => { alive = false; };
    }, [idsKey]);

    const withItems = useMemo(
        () => (classIds || []).map(Number).filter(id => (options[id] || []).length),
        [classIds, options]
    );

    // Buang baris milik klasifikasi yang sudah tidak dipilih; tambah 1 baris kosong untuk klasifikasi ber-item.
    useEffect(() => {
        if (locked || loading) return;
        const keep = (value || []).filter(r => withItems.includes(Number(r.classification_id)));
        const missing = withItems.filter(cid => !keep.some(r => Number(r.classification_id) === cid));
        if (keep.length !== (value || []).length || missing.length) {
            onChange([...keep, ...missing.map(cid => newPayItemRow(cid))]);
        }
    }, [withItems, loading, locked]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!idsKey) return null;
    if (loading) return <p className="mt-2 text-[11px] text-slate-400">Memuat item turunan...</p>;
    if (!withItems.length) return null;

    const nameOf = (cid) => classOptions?.find(c => Number(c.id) === Number(cid))?.classification_name || `Klasifikasi #${cid}`;
    const update = (key, patch) => onChange((value || []).map(r => (r.key === key ? { ...r, ...patch } : r)));
    const remove = (key) => onChange((value || []).filter(r => r.key !== key));
    const total = (value || []).reduce((s, r) =>
        s + (Number(String(r.qty).replace(",", ".")) || 0) * (Number(digits(r.unit_price)) || 0), 0);

    return (
        <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                    <HiOutlineCube className="h-4 w-4" /> Item Pembelian <span className="text-rose-500">*</span>
                </p>
                {locked && (
                    <span className="flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                        <HiOutlineLockClosed className="h-3 w-3" /> Sudah diproses Warehouse
                    </span>
                )}
            </div>
            <p className="mb-2 text-[10px] leading-relaxed text-slate-500">
                Qty dalam satuan item inventory. Setelah disimpan, item masuk <b>Warehouse Alora</b> sebagai "Menunggu Diterima".
            </p>

            <div className="space-y-3">
                {withItems.map(cid => {
                    const opts = options[cid] || [];
                    const rows = (value || []).filter(r => Number(r.classification_id) === cid);
                    return (
                        <div key={cid}>
                            {withItems.length > 1 && <p className="mb-1 text-[11px] font-semibold text-slate-600">{nameOf(cid)}</p>}
                            <div className="space-y-1.5">
                                {rows.map(r => {
                                    const opt = opts.find(o => String(o.item_id) === String(r.item_id));
                                    const taken = new Set(rows.filter(x => x.key !== r.key).map(x => String(x.item_id)));
                                    const sub = (Number(String(r.qty).replace(",", ".")) || 0) * (Number(digits(r.unit_price)) || 0);
                                    return (
                                        <div key={r.key} className="grid grid-cols-12 items-center gap-1.5">
                                            <select disabled={locked} value={r.item_id}
                                                onChange={e => update(r.key, { item_id: e.target.value })}
                                                className="col-span-12 rounded-lg border border-indigo-200 bg-white px-2 py-1.5 text-xs outline-none focus:ring-2 focus:ring-indigo-200 sm:col-span-5">
                                                <option value="">— Pilih item —</option>
                                                {opts.map(o => (
                                                    <option key={o.item_id} value={o.item_id} disabled={taken.has(String(o.item_id))}>
                                                        {o.name}{o.unit ? ` (${o.unit})` : ""}
                                                    </option>
                                                ))}
                                            </select>
                                            <div className="relative col-span-4 sm:col-span-2">
                                                <input disabled={locked} inputMode="decimal" value={r.qty} placeholder="Qty"
                                                    onChange={e => update(r.key, { qty: e.target.value.replace(/[^\d.,]/g, "") })}
                                                    className="w-full rounded-lg border border-indigo-200 bg-white px-2 py-1.5 pr-8 text-xs tabular-nums outline-none focus:ring-2 focus:ring-indigo-200" />
                                                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">{opt?.unit || ""}</span>
                                            </div>
                                            <div className="relative col-span-5 sm:col-span-3">
                                                <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">Rp</span>
                                                <input disabled={locked} inputMode="numeric" value={r.unit_price} placeholder="Harga satuan"
                                                    onChange={e => update(r.key, { unit_price: fmtDigits(e.target.value) })}
                                                    className="w-full rounded-lg border border-indigo-200 bg-white py-1.5 pl-7 pr-2 text-xs tabular-nums outline-none focus:ring-2 focus:ring-indigo-200" />
                                            </div>
                                            <div className="col-span-2 flex items-center justify-end gap-1 sm:col-span-2">
                                                <span className="hidden truncate text-[10px] tabular-nums text-slate-500 sm:block">{sub ? fmtRp(sub) : ""}</span>
                                                {!locked && (
                                                    <button type="button" onClick={() => remove(r.key)} aria-label="Hapus item"
                                                        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                                                        <HiOutlineTrash className="h-3.5 w-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                            {!locked && rows.length < opts.length && (
                                <button type="button" onClick={() => onChange([...(value || []), newPayItemRow(cid)])}
                                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline">
                                    <HiOutlinePlus className="h-3.5 w-3.5" /> Tambah item
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>

            {total > 0 && (
                <p className={cn("mt-2 border-t border-indigo-100 pt-2 text-right text-[11px] text-slate-500")}>
                    Total item: <b className="tabular-nums text-slate-700">{fmtRp(total)}</b>
                </p>
            )}
        </div>
    );
}
