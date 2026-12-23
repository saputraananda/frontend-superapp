// Helper Item Pembelian (WMS) untuk form bayar pengajuan — dipakai PayItemsEditor & PengajuanDetailModal.

export const digits = (v) => String(v ?? "").replace(/[^\d]/g, "");
export const fmtDigits = (v) => { const d = digits(v); return d ? new Intl.NumberFormat("id-ID").format(Number(d)) : ""; };

let seq = 0;
export const newPayItemRow = (classificationId, extra = {}) => ({
    key: `r${++seq}`, classification_id: Number(classificationId), item_id: "", qty: "", unit_price: "", ...extra,
});

/** Baris dari detail pengajuan (data.items) → state editor. */
export const prItemsToRows = (items) => (items || []).map(i => newPayItemRow(i.classification_id, {
    item_id: String(i.item_id),
    qty: String(Number(i.qty)),
    unit_price: i.unit_price != null ? fmtDigits(String(Math.round(Number(i.unit_price)))) : "",
}));

/** State editor → payload API `items`. */
export const rowsToPrItemsPayload = (rows) => (rows || [])
    .filter(r => r.item_id)
    .map(r => ({
        classification_id: Number(r.classification_id),
        item_id: Number(r.item_id),
        qty: Number(String(r.qty).replace(",", ".")) || 0,
        unit_price: digits(r.unit_price) ? Number(digits(r.unit_price)) : null,
    }));

