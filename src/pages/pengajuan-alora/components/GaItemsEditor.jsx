import { HiOutlineCube, HiOutlinePlus, HiOutlineTrash, HiOutlineExclamationTriangle } from "react-icons/hi2";
import useInventoryItems, { useClassificationNames } from "../hooks/useInventoryItems";
import { newGaItemRow, digits, fmtDigits } from "../utils/payItems";

const fmtRp = (n) => `Rp ${new Intl.NumberFormat("id-ID").format(Math.round(Number(n) || 0))}`;
const num = (v) => Number(String(v ?? "").replace(",", ".")) || 0;

/**
 * Item inventori pilihan GA (opsional) — saat mengajukan atau ACC GA.
 * Belum masuk Warehouse; Finance memakainya sebagai isian awal form bayar
 * (klasifikasi otomatis terpilih dari induk item).
 *
 */
export default function GaItemsEditor({ value, onChange, accent = "violet" }) {
    const { items, loading } = useInventoryItems();
    const classNames = useClassificationNames();
    const rows = value || [];
    const update = (key, patch) => onChange(rows.map(r => (r.key === key ? { ...r, ...patch } : r)));
    const remove = (key) => onChange(rows.filter(r => r.key !== key));
    const total = rows.reduce((s, r) => s + num(r.qty) * (Number(digits(r.unit_price)) || 0), 0);
    const ring = accent === "cyan" ? "border-cyan-200 focus:ring-cyan-200" : "border-violet-200 focus:ring-violet-200";
    const inputCls = `rounded-lg border bg-white px-2 py-1.5 text-xs outline-none focus:ring-2 ${ring}`;

    return (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                <HiOutlineCube className="h-4 w-4" /> Item Inventori <span className="font-medium normal-case tracking-normal text-slate-400">(opsional)</span>
            </p>
            <p className="mb-2 mt-0.5 text-[10px] leading-relaxed text-slate-500">
                Pilih item yang dibeli. Saat pembayaran, Finance mendapat item ini dan klasifikasinya sudah terpilih dari induk item.
            </p>

            {loading && <p className="text-[11px] text-slate-400">Memuat item inventori...</p>}

            {!loading && (
                <div className="space-y-2">
                    {rows.map(r => {
                        const it = items.find(o => String(o.item_id) === String(r.item_id));
                        const taken = new Set(rows.filter(x => x.key !== r.key).map(x => String(x.item_id)));
                        const parents = (it?.classification_ids || []).map(cid => classNames[cid]).filter(Boolean);
                        const sub = num(r.qty) * (Number(digits(r.unit_price)) || 0);
                        return (
                            <div key={r.key}>
                                <div className="grid grid-cols-12 items-center gap-1.5">
                                    <select value={r.item_id} onChange={e => update(r.key, { item_id: e.target.value })}
                                        className={`col-span-12 sm:col-span-5 ${inputCls}`}>
                                        <option value="">— Pilih item —</option>
                                        {items.map(o => (
                                            <option key={o.item_id} value={o.item_id} disabled={taken.has(String(o.item_id))}>
                                                {o.name}{o.unit ? ` (${o.unit})` : ""}
                                            </option>
                                        ))}
                                    </select>
                                    <div className="relative col-span-4 sm:col-span-2">
                                        <input inputMode="decimal" value={r.qty} placeholder="Qty"
                                            onChange={e => update(r.key, { qty: e.target.value.replace(/[^\d.,]/g, "") })}
                                            className={`w-full pr-8 tabular-nums ${inputCls}`} />
                                        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">{it?.unit || ""}</span>
                                    </div>
                                    <div className="relative col-span-6 sm:col-span-3">
                                        <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">Rp</span>
                                        <input inputMode="numeric" value={r.unit_price} placeholder="Perkiraan harga"
                                            onChange={e => update(r.key, { unit_price: fmtDigits(e.target.value) })}
                                            className={`w-full pl-7 tabular-nums ${inputCls}`} />
                                    </div>
                                    <div className="col-span-2 flex items-center justify-end gap-1">
                                        <span className="hidden truncate text-[10px] tabular-nums text-slate-500 sm:block">{sub ? fmtRp(sub) : ""}</span>
                                        <button type="button" onClick={() => remove(r.key)} aria-label="Hapus item"
                                            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                                            <HiOutlineTrash className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>
                                {it && (
                                    parents.length ? (
                                        <p className="mt-0.5 pl-1 text-[10px] text-slate-500">Klasifikasi: <b className="font-semibold text-slate-600">{parents.join(", ")}</b></p>
                                    ) : !(it.classification_ids || []).length ? (
                                        <p className="mt-0.5 flex items-center gap-1 pl-1 text-[10px] text-amber-700">
                                            <HiOutlineExclamationTriangle className="h-3 w-3" /> Item belum punya induk klasifikasi — Finance memilih saat bayar
                                        </p>
                                    ) : null
                                )}
                            </div>
                        );
                    })}
                    <button type="button" onClick={() => onChange([...rows, newGaItemRow()])}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline">
                        <HiOutlinePlus className="h-3.5 w-3.5" /> Tambah item
                    </button>
                    {total > 0 && (
                        <p className="border-t border-indigo-100 pt-2 text-right text-[11px] text-slate-500">
                            Perkiraan total: <b className="tabular-nums text-slate-700">{fmtRp(total)}</b>
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}
