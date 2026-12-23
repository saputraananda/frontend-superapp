// Rincian item inventori pengajuan — dipakai modal detail, PR & PO (layar + cetak).
// items final  : tr_purchase_request_item (dipilih Finance saat bayar, punya classification_name)
// items rencana: tr_purchase_request_item_plan (pilihan GA, harga = perkiraan)

const fmtRp = (v) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(v) || 0);
const fmtQty = (v) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(Number(v) || 0);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Pilih sumber rincian untuk dokumen: item final bila ada, selain itu rencana GA. */
export function pickDocItems(d) {
    if ((d?.items || []).length) return { items: d.items, variant: "final" };
    if ((d?.ga_items || []).length) return { items: d.ga_items, variant: "plan" };
    return { items: [], variant: "final" };
}

const subOf = (i) => (i.unit_price != null ? Number(i.qty) * Number(i.unit_price) : null);
const totalOf = (items) => {
    const priced = items.filter((i) => i.unit_price != null);
    return priced.length ? priced.reduce((s, i) => s + subOf(i), 0) : null;
};
const titleOf = (variant) => (variant === "plan" ? "Rincian Item (Rencana GA)" : "Rincian Item yang Dibeli");
const priceLabel = (variant) => (variant === "plan" ? "Perkiraan Harga" : "Harga Satuan");

/** Tabel layar. compact = tanpa judul (dipakai di dalam kartu yang sudah berjudul). */
export default function PurchaseItemsTable({ items = [], variant = "final", withTitle = false }) {
    if (!items.length) return null;
    const showClass = variant === "final" && items.some((i) => i.classification_name);
    const total = totalOf(items);
    return (
        <div>
            {withTitle && (
                <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">{titleOf(variant)}</div>
            )}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-xs">
                    <thead>
                        <tr className="bg-slate-100 text-slate-600">
                            <th className="w-8 px-2 py-2 text-center text-[10px] font-bold uppercase">#</th>
                            <th className="px-3 py-2 text-left text-[10px] font-bold uppercase">Item</th>
                            {showClass && <th className="px-3 py-2 text-left text-[10px] font-bold uppercase">Klasifikasi</th>}
                            <th className="px-3 py-2 text-right text-[10px] font-bold uppercase">Qty</th>
                            <th className="px-3 py-2 text-right text-[10px] font-bold uppercase">{priceLabel(variant)}</th>
                            <th className="px-3 py-2 text-right text-[10px] font-bold uppercase">Subtotal</th>
                        </tr>
                    </thead>
                    <tbody>
                        {items.map((i, idx) => (
                            <tr key={i.id ?? `${i.item_id}-${idx}`} className="border-t border-slate-100">
                                <td className="px-2 py-2 text-center text-slate-400">{idx + 1}</td>
                                <td className="px-3 py-2 font-semibold text-slate-800">{i.item_name}</td>
                                {showClass && <td className="px-3 py-2 text-slate-600">{i.classification_name || "—"}</td>}
                                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{fmtQty(i.qty)} {i.unit || ""}</td>
                                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{i.unit_price != null ? fmtRp(i.unit_price) : "—"}</td>
                                <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums text-slate-800">{subOf(i) != null ? fmtRp(subOf(i)) : "—"}</td>
                            </tr>
                        ))}
                    </tbody>
                    {total != null && (
                        <tfoot>
                            <tr className="border-t-2 border-slate-200 bg-slate-50">
                                <td colSpan={showClass ? 5 : 4} className="px-3 py-2 text-right font-bold text-slate-600">
                                    {variant === "plan" ? "Perkiraan Total" : "Total Item"}
                                </td>
                                <td className="whitespace-nowrap px-3 py-2 text-right font-extrabold tabular-nums text-emerald-700">{fmtRp(total)}</td>
                            </tr>
                        </tfoot>
                    )}
                </table>
            </div>
        </div>
    );
}

/** Versi HTML untuk jendela cetak (memakai kelas item-table dari printStyles). */
export function purchaseItemsHtml(d) {
    const { items, variant } = pickDocItems(d);
    if (!items.length) return "";
    const showClass = variant === "final" && items.some((i) => i.classification_name);
    const total = totalOf(items);
    const rows = items.map((i, idx) => `<tr><td class="c no">${idx + 1}</td><td><div class="item-name">${esc(i.item_name)}</div></td>${showClass ? `<td>${esc(i.classification_name || "—")}</td>` : ""}<td class="r">${fmtQty(i.qty)} ${esc(i.unit || "")}</td><td class="r">${i.unit_price != null ? fmtRp(i.unit_price) : "—"}</td><td class="r item-total">${subOf(i) != null ? fmtRp(subOf(i)) : "—"}</td></tr>`).join("");
    return `<div class="section-title" style="margin:18px 0 8px">${titleOf(variant)}</div>
<table class="item-table"><thead><tr><th class="c" style="width:32px">#</th><th>Item</th>${showClass ? "<th>Klasifikasi</th>" : ""}<th class="r" style="width:90px">Qty</th><th class="r" style="width:120px">${priceLabel(variant)}</th><th class="r" style="width:120px">Subtotal</th></tr></thead><tbody>${rows}</tbody>${total != null ? `<tfoot><tr><td colspan="${showClass ? 5 : 4}" class="r">${variant === "plan" ? "Perkiraan Total" : "Total Item"}</td><td class="r total-amount">${fmtRp(total)}</td></tr></tfoot>` : ""}</table>`;
}
