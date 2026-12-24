// Helper Item Pembelian (WMS) untuk form bayar pengajuan — dipakai PayItemsEditor & PengajuanDetailModal.

export const digits = (v) => String(v ?? "").replace(/[^\d]/g, "");
export const fmtDigits = (v) => { const d = digits(v); return d ? new Intl.NumberFormat("id-ID").format(Number(d)) : ""; };

let seq = 0;
export const newPayItemRow = (classificationId, extra = {}) => ({
    key: `r${++seq}`, classification_id: classificationId === "" || classificationId == null ? "" : Number(classificationId), item_id: "", qty: "", unit_price: "", ...extra,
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


// ── Item inventori pilihan GA (tr_purchase_request_item_plan) ────────────────
let gaSeq = 0;
export const newGaItemRow = (extra = {}) => ({ key: `g${++gaSeq}`, item_id: "", qty: "", unit_price: "", ...extra });

/** data.ga_items → state editor GA. */
export const gaItemsToRows = (items) => (items || []).map(i => newGaItemRow({
    item_id: String(i.item_id),
    qty: String(Number(i.qty)),
    unit_price: i.unit_price != null ? fmtDigits(String(Math.round(Number(i.unit_price)))) : "",
}));

/** State editor GA → payload API `ga_items`. */
export const rowsToGaItemsPayload = (rows) => (rows || [])
    .filter(r => r.item_id)
    .map(r => ({
        item_id: Number(r.item_id),
        qty: Number(String(r.qty).replace(",", ".")) || 0,
        unit_price: digits(r.unit_price) ? Number(digits(r.unit_price)) : null,
    }));

/** Pesan error baris GA, "" bila valid. */
export const gaItemsError = (rows) => {
    if ((rows || []).some(r => !r.item_id)) return "Pilih item pada setiap baris Item Inventori (atau hapus barisnya)";
    if ((rows || []).some(r => !(Number(String(r.qty).replace(",", ".")) > 0))) return "Qty Item Inventori wajib lebih dari 0";
    return "";
};

/**
 * Isian awal form bayar dari item GA.
 * @returns {{ classIds: string[], rows: Array }} klasifikasi = gabungan induk item (yang masih aktif di daftar),
 *          baris item = klasifikasi induk pertama yang terpilih, atau "" bila item tanpa induk.
 */
export const payPrefillFromGa = (gaItems, classOptions) => {
    const active = new Set((classOptions || []).map(c => Number(c.id)));
    const classIds = [];
    for (const it of gaItems || []) {
        for (const cid of it.classification_ids || []) {
            if (active.has(Number(cid)) && !classIds.includes(String(cid))) classIds.push(String(cid));
        }
    }
    const rows = (gaItems || []).map(it => {
        const parent = (it.classification_ids || []).find(cid => classIds.includes(String(cid)));
        return newPayItemRow(parent ?? "", {
            item_id: String(it.item_id),
            qty: String(Number(it.qty)),
            unit_price: it.unit_price != null ? fmtDigits(String(Math.round(Number(it.unit_price)))) : "",
        });
    });
    return { classIds, rows };
};
