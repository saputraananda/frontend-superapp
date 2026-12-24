import { useEffect, useMemo } from "react";
import useInventoryItems from "../hooks/useInventoryItems";
import { newPayItemRow, digits, fmtDigits } from "../utils/payItems";
import { HiOutlineCube, HiOutlinePlus, HiOutlineTrash, HiOutlineLockClosed, HiOutlineExclamationTriangle } from "react-icons/hi2";

const fmtRp = (n) => `Rp ${new Intl.NumberFormat("id-ID").format(Math.round(Number(n) || 0))}`;
const num = (v) => Number(String(v ?? "").replace(",", ".")) || 0;

/**
 * Item Pembelian (WMS) di form bayar Finance.
 * - Bisa terisi otomatis dari item pilihan GA (lihat payPrefillFromGa).
 * - Item boleh dari seluruh inventori; tiap baris memilih salah satu klasifikasi terpilih.
 *   Item yang bukan turunan klasifikasinya hanya diberi peringatan.
 * - Wajib ≥1 item bila salah satu klasifikasi terpilih punya item turunan.
 * Item yang disimpan masuk Gudang Sentral sebagai "Menunggu Diterima".
 */
export default function PayItemsEditor({ classIds, classOptions, value, onChange, locked }) {
    const { items, loading } = useInventoryItems();
    const chosen = useMemo(() => (classIds || []).map(Number).filter(n => n > 0), [classIds]);
    const chosenKey = chosen.join(",");
    const rows = value || [];

    const itemById = useMemo(() => new Map(items.map(i => [String(i.item_id), i])), [items]);
    const classesWithItems = useMemo(
        () => chosen.filter(cid => items.some(i => (i.classification_ids || []).includes(cid))),
        [chosen, items]
    );

    // Sinkron baris saat klasifikasi berubah:
    //  - klasifikasi baris tidak lagi dipilih → dikosongkan (item tetap, Finance pilih ulang)
    //  - baris tanpa klasifikasi → otomatis ke induk item yang terpilih (atau satu-satunya klasifikasi)
    //  - belum ada baris & ada klasifikasi ber-item → 1 baris kosong
    useEffect(() => {
        if (locked || loading) return;
        let changed = false;
        const next = rows.map(r => {
            let cid = r.classification_id === "" ? "" : Number(r.classification_id);
            if (cid !== "" && !chosen.includes(cid)) cid = "";
            if (cid === "") {
                const parents = itemById.get(String(r.item_id))?.classification_ids || [];
                const auto = parents.find(p => chosen.includes(p)) ?? (chosen.length === 1 ? chosen[0] : "");
                cid = auto;
            }
            if (cid !== r.classification_id) { changed = true; return { ...r, classification_id: cid }; }
            return r;
        });
        if (!next.length && classesWithItems.length) {
            next.push(newPayItemRow(classesWithItems[0]));
            changed = true;
        }
        if (changed) onChange(next);
    }, [chosenKey, loading, locked, classesWithItems.length]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!chosen.length) return null;
    if (loading) return <p className="mt-2 text-[11px] text-slate-400">Memuat item inventori...</p>;
    if (!classesWithItems.length && !rows.length) return null;

    const nameOf = (cid) => classOptions?.find(c => Number(c.id) === Number(cid))?.classification_name || `Klasifikasi #${cid}`;
    const update = (key, patch) => onChange(rows.map(r => (r.key === key ? { ...r, ...patch } : r)));
    const remove = (key) => onChange(rows.filter(r => r.key !== key));
    const total = rows.reduce((s, r) => s + num(r.qty) * (Number(digits(r.unit_price)) || 0), 0);
    const inputCls = "rounded-lg border border-indigo-200 bg-white px-2 py-1.5 text-xs outline-none focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-50";

    return (
        <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                    <HiOutlineCube className="h-4 w-4" /> Item Pembelian {classesWithItems.length > 0 && <span className="text-rose-500">*</span>}
                </p>
                {locked && (
                    <span className="flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                        <HiOutlineLockClosed className="h-3 w-3" /> Sudah diproses Warehouse
                    </span>
                )}
            </div>
            <p className="mb-2 text-[10px] leading-relaxed text-slate-500">
                Qty dalam satuan item inventory. Setelah disimpan, item masuk <b>Gudang Sentral</b> sebagai "Menunggu Diterima".
            </p>

            <div className="space-y-2">
                {rows.map(r => {
                    const it = itemById.get(String(r.item_id));
                    const taken = new Set(rows.filter(x => x.key !== r.key).map(x => String(x.item_id)));
                    const cid = r.classification_id === "" ? null : Number(r.classification_id);
                    const parents = it?.classification_ids || [];
                    const sub = num(r.qty) * (Number(digits(r.unit_price)) || 0);
                    const children = items.filter(i => cid && (i.classification_ids || []).includes(cid));
                    const others = items.filter(i => !(cid && (i.classification_ids || []).includes(cid)));
                    const opt = (o) => (
                        <option key={o.item_id} value={o.item_id} disabled={taken.has(String(o.item_id))}>
                            {o.name}{o.unit ? ` (${o.unit})` : ""}
                        </option>
                    );
                    let warn = null;
                    if (it && cid && !parents.includes(cid)) {
                        warn = parents.length
                            ? `Item ini turunan ${parents.map(nameOf).join(", ")}, bukan ${nameOf(cid)} — ganti item atau klasifikasi bila tidak sesuai`
                            : `Item ini belum punya induk klasifikasi — dicatat di ${nameOf(cid)}`;
                    }
                    return (
                        <div key={r.key}>
                            <div className="grid grid-cols-12 items-center gap-1.5">
                                <select disabled={locked} value={r.item_id}
                                    onChange={e => update(r.key, { item_id: e.target.value })}
                                    className={`col-span-12 sm:col-span-4 ${inputCls}`}>
                                    <option value="">— Pilih item —</option>
                                    {children.length > 0 ? (
                                        <>
                                            <optgroup label={`Turunan ${nameOf(cid)}`}>{children.map(opt)}</optgroup>
                                            <optgroup label="Item lain">{others.map(opt)}</optgroup>
                                        </>
                                    ) : others.map(opt)}
                                </select>
                                <select disabled={locked} value={r.classification_id === "" ? "" : String(r.classification_id)}
                                    onChange={e => update(r.key, { classification_id: e.target.value === "" ? "" : Number(e.target.value) })}
                                    className={`col-span-12 sm:col-span-3 ${inputCls} ${cid ? "" : "border-rose-300 text-rose-600"}`}>
                                    <option value="">— Klasifikasi —</option>
                                    {chosen.map(c => <option key={c} value={c}>{nameOf(c)}</option>)}
                                </select>
                                <div className="relative col-span-4 sm:col-span-2">
                                    <input disabled={locked} inputMode="decimal" value={r.qty} placeholder="Qty"
                                        onChange={e => update(r.key, { qty: e.target.value.replace(/[^\d.,]/g, "") })}
                                        className={`w-full pr-8 tabular-nums ${inputCls}`} />
                                    <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">{it?.unit || ""}</span>
                                </div>
                                <div className="relative col-span-6 sm:col-span-2">
                                    <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">Rp</span>
                                    <input disabled={locked} inputMode="numeric" value={r.unit_price} placeholder="Harga satuan"
                                        onChange={e => update(r.key, { unit_price: fmtDigits(e.target.value) })}
                                        className={`w-full pl-7 tabular-nums ${inputCls}`} />
                                </div>
                                <div className="col-span-2 flex items-center justify-end sm:col-span-1">
                                    {!locked && (
                                        <button type="button" onClick={() => remove(r.key)} aria-label="Hapus item"
                                            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                                            <HiOutlineTrash className="h-3.5 w-3.5" />
                                        </button>
                                    )}
                                </div>
                            </div>
                            {(warn || sub > 0) && (
                                <div className="mt-0.5 flex items-start justify-between gap-2 pl-1">
                                    {warn ? (
                                        <p className="flex items-start gap-1 text-[10px] text-amber-700">
                                            <HiOutlineExclamationTriangle className="mt-px h-3 w-3 shrink-0" /> {warn}
                                        </p>
                                    ) : <span />}
                                    {sub > 0 && <span className="shrink-0 text-[10px] tabular-nums text-slate-500">{fmtRp(sub)}</span>}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {!locked && rows.length < items.length && (
                <button type="button" onClick={() => onChange([...rows, newPayItemRow(chosen.length === 1 ? chosen[0] : "")])}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline">
                    <HiOutlinePlus className="h-3.5 w-3.5" /> Tambah item
                </button>
            )}

            {total > 0 && (
                <p className="mt-2 border-t border-indigo-100 pt-2 text-right text-[11px] text-slate-500">
                    Total item: <b className="tabular-nums text-slate-700">{fmtRp(total)}</b>
                </p>
            )}
        </div>
    );
}
