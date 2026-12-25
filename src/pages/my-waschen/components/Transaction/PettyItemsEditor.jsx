import { Plus, Trash2, AlertTriangle } from "lucide-react";

const digits = (v) => String(v ?? "").replace(/[^\d]/g, "");
const fmtDigits = (v) => { const d = digits(v); return d ? new Intl.NumberFormat("id-ID").format(Number(d)) : ""; };
const num = (v) => Number(String(v ?? "").replace(",", ".")) || 0;
const fmtRp = (n) => `Rp ${new Intl.NumberFormat("id-ID").format(Math.round(Number(n) || 0))}`;

let seq = 0;
export const newPettyItemRow = (extra = {}) => ({ key: `pi${++seq}`, itemId: "", qty: "1", unitPrice: "", ...extra });

/** row.items (API) → state editor */
export const pettyItemsToRows = (items) => (items || []).map((i) => newPettyItemRow({
  itemId: String(i.itemId),
  qty: String(Number(i.qty) || 1).replace(".", ","),
  unitPrice: i.unitPrice != null ? fmtDigits(String(Math.round(Number(i.unitPrice)))) : "",
}));

/** state editor → payload API */
export const rowsToPettyItemsPayload = (rows) => (rows || []).filter((r) => r.itemId).map((r) => ({
  itemId: Number(r.itemId),
  qty: Math.round(num(r.qty) * 100) / 100,
  unitPrice: digits(r.unitPrice) ? Number(digits(r.unitPrice)) : null,
}));

export const pettyItemsError = (rows) => {
  if ((rows || []).some((r) => !r.itemId)) return "Pilih item pada setiap baris (atau hapus barisnya)";
  if ((rows || []).some((r) => !(num(r.qty) > 0))) return "Qty item wajib lebih dari 0";
  return "";
};

/**
 * Item barang petty cash — multi item, qty + harga per item (seperti Item Pembelian pengajuan).
 * catItems : turunan kategori [{item_id, name, unit}] — tampil di grup atas
 * allItems : semua item inventori [{id, name, unit}] — item di luar kategori boleh (peringatan)
 */
export default function PettyItemsEditor({ value, onChange, catItems = [], allItems = [], category, nominal, required, disabled, inputCls }) {
  const rows = value || [];
  const catIds = new Set(catItems.map((i) => String(i.item_id)));
  const others = allItems.filter((i) => !catIds.has(String(i.id)));
  const infoOf = (id) => catItems.find((i) => String(i.item_id) === String(id)) || allItems.find((i) => String(i.id) === String(id));
  const update = (key, patch) => onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const total = rows.reduce((s, r) => s + num(r.qty) * (Number(digits(r.unitPrice)) || 0), 0);
  const priced = rows.some((r) => digits(r.unitPrice));
  const cls = inputCls || "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none";

  return (
    <div className="space-y-2">
      {rows.length === 0 && (
        <p className="text-[12px] text-slate-400">{required ? "Belum ada item — wajib dipilih sebelum disetujui." : "Tanpa item (opsional)."}</p>
      )}
      {rows.map((r) => {
        const it = infoOf(r.itemId);
        const taken = new Set(rows.filter((x) => x.key !== r.key).map((x) => String(x.itemId)));
        const sub = num(r.qty) * (Number(digits(r.unitPrice)) || 0);
        const outside = r.itemId && !catIds.has(String(r.itemId));
        return (
          <div key={r.key} className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5">
            <div className="flex items-start gap-2">
              <select disabled={disabled} value={r.itemId} onChange={(e) => update(r.key, { itemId: e.target.value })}
                className={`${cls} min-w-0 flex-1 ${!r.itemId ? "border-amber-300" : ""}`}>
                <option value="">— Pilih item —</option>
                {catItems.length > 0 && (
                  <optgroup label={`Item kategori ${category || ""}`.trim()}>
                    {catItems.map((o) => (
                      <option key={o.item_id} value={o.item_id} disabled={taken.has(String(o.item_id))}>{o.name}{o.unit ? ` (${o.unit})` : ""}</option>
                    ))}
                  </optgroup>
                )}
                {others.length > 0 && (
                  <optgroup label={catItems.length ? "Item lain" : "Item inventori"}>
                    {others.map((o) => (
                      <option key={o.id} value={o.id} disabled={taken.has(String(o.id))}>{o.name}{o.unit ? ` (${o.unit})` : ""}</option>
                    ))}
                  </optgroup>
                )}
              </select>
              {!disabled && (
                <button type="button" onClick={() => onChange(rows.filter((x) => x.key !== r.key))} aria-label="Hapus item"
                  className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="relative">
                <input disabled={disabled} inputMode="decimal" value={r.qty} placeholder="Qty"
                  onChange={(e) => update(r.key, { qty: e.target.value.replace(/[^\d.,]/g, "") })}
                  className={`${cls} pr-12 tabular-nums`} />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">{it?.unit || "qty"}</span>
              </div>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">Rp</span>
                <input disabled={disabled} inputMode="numeric" value={r.unitPrice} placeholder="Harga satuan"
                  onChange={(e) => update(r.key, { unitPrice: fmtDigits(e.target.value) })}
                  className={`${cls} pl-9 tabular-nums`} />
              </div>
            </div>
            {(outside || sub > 0) && (
              <div className="mt-1.5 flex items-start justify-between gap-2">
                {outside ? (
                  <p className="flex items-start gap-1 text-[11px] font-semibold text-amber-700">
                    <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
                    Bukan turunan kategori {category || "ini"} — tetap boleh dipakai.
                  </p>
                ) : <span />}
                {sub > 0 && <span className="shrink-0 text-[11px] font-semibold tabular-nums text-slate-500">{fmtRp(sub)}</span>}
              </div>
            )}
          </div>
        );
      })}

      {!disabled && rows.length < catItems.length + others.length && (
        <button type="button" onClick={() => onChange([...rows, newPettyItemRow()])}
          className="inline-flex items-center gap-1 text-[12px] font-bold text-[#5f1340] hover:underline">
          <Plus className="h-4 w-4" /> Tambah item
        </button>
      )}

      {priced && (
        <p className={`border-t border-slate-100 pt-2 text-right text-[12px] ${nominal && Math.round(total) !== Math.round(nominal) ? "text-amber-700" : "text-slate-500"}`}>
          Total item <b className="tabular-nums">{fmtRp(total)}</b>
          {nominal ? (Math.round(total) === Math.round(nominal) ? " · sama dengan nominal" : ` · nominal pengajuan ${fmtRp(nominal)}`) : ""}
        </p>
      )}
    </div>
  );
}
