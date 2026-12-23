import XLSXStyle from "xlsx-js-style";
import { saveAs } from "file-saver";

// Excel dashboard Pengajuan IKM (per klasifikasi) — satu baris per pengajuan.
const BLUE = "1D4F91";
const border = { style: "thin", color: { rgb: "CBD5E1" } };
const BORDER = { top: border, bottom: border, left: border, right: border };
const toTitle = (s) => (s ? String(s).toLowerCase().replace(/(?:^|\s+)\S/g, (c) => c.toUpperCase()) : "");

const COLS = [
    ["#", 5], ["Kode", 16], ["Sumber", 10], ["Tipe", 11], ["Tanggal", 12], ["Pengaju", 24], ["Posisi", 28],
    ["Rumah Sakit", 26], ["Nama Barang / Keperluan", 34], ["Qty", 7], ["Satuan", 9], ["Klasifikasi", 24],
    ["Status", 20], ["Metode", 9], ["Nominal", 15], ["Sudah Dibayar", 15],
];

export function exportPengajuanIkmExcel({ records, periodLabel, filters = [], fileName = "pengajuan_ikm_per_klasifikasi" }) {
    const head = { font: { bold: true, color: { rgb: "FFFFFF" }, sz: 10, name: "Calibri" }, fill: { fgColor: { rgb: BLUE } }, alignment: { horizontal: "center", vertical: "center", wrapText: true }, border: BORDER };
    const cs = { font: { sz: 10, name: "Calibri" }, alignment: { vertical: "top", wrapText: true }, border: BORDER };
    const money = { ...cs, numFmt: '"Rp"#,##0', alignment: { horizontal: "right", vertical: "top" } };

    const rows = [
        [{ v: "LAPORAN PENGAJUAN IKM PER KLASIFIKASI", s: { font: { bold: true, sz: 14, color: { rgb: BLUE }, name: "Calibri" } } }],
        [{ v: `PT Intersolusi Karya Mandiri · Periode: ${periodLabel}`, s: { font: { sz: 10, color: { rgb: "475569" }, name: "Calibri" } } }],
        [{ v: filters.length ? `Filter: ${filters.join(" · ")}` : "Filter: -", s: { font: { sz: 10, color: { rgb: "475569" }, name: "Calibri" } } }],
        [],
        COLS.map(([h]) => ({ v: h, s: head })),
    ];
    let total = 0, paid = 0;
    records.forEach((r, i) => {
        total += Number(r.pr_nominal) || 0;
        paid += Number(r.paid_total) || 0;
        rows.push([
            { v: i + 1, s: cs }, { v: r.pr_code || "", s: cs }, { v: r.source === "alora" ? "Alora" : "IKM", s: cs },
            { v: r.type === "reimburse" ? "Reimburse" : "Pengajuan", s: cs }, { v: r.tanggal_pengajuan || "", s: cs },
            { v: toTitle(r.pengaju_name), s: cs }, { v: r.position_name || "", s: cs }, { v: r.rumah_sakit || "Internal IKM", s: cs },
            { v: toTitle(r.nama_barang), s: cs }, { v: Number(r.qty) || 0, s: cs }, { v: r.satuan || "", s: cs },
            { v: r.classification_name || "Belum Diklasifikasi", s: cs }, { v: r.status_label || "", s: cs },
            { v: r.payment_method === "kredit" ? "Kredit" : r.payment_method === "cash" ? "Cash" : "", s: cs },
            { v: Number(r.pr_nominal) || 0, t: "n", s: money }, { v: Number(r.paid_total) || 0, t: "n", s: money },
        ]);
    });
    const bold = { ...money, font: { bold: true, sz: 10, name: "Calibri" } };
    rows.push([
        ...Array.from({ length: 13 }, (_, i) => ({ v: i === 0 ? "TOTAL" : "", s: { ...cs, font: { bold: true, sz: 10, name: "Calibri" } } })),
        { v: "", s: cs }, { v: total, t: "n", s: bold }, { v: paid, t: "n", s: bold },
    ]);

    const ws = XLSXStyle.utils.aoa_to_sheet(rows);
    ws["!cols"] = COLS.map(([, w]) => ({ wch: w }));
    ws["!merges"] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: COLS.length - 1 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: COLS.length - 1 } },
        { s: { r: 2, c: 0 }, e: { r: 2, c: COLS.length - 1 } },
        { s: { r: rows.length - 1, c: 0 }, e: { r: rows.length - 1, c: 12 } },
    ];
    const wb = XLSXStyle.utils.book_new();
    XLSXStyle.utils.book_append_sheet(wb, ws, "Pengajuan IKM");
    const buf = XLSXStyle.write(wb, { bookType: "xlsx", type: "array" });
    saveAs(new Blob([buf], { type: "application/octet-stream" }), `${fileName}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
