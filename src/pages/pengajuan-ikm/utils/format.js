// Pengajuan IKM — tema biru (#1D4F91), pembeda dari Pengajuan Alora (hijau emerald).
export const NAVY = "#1D4F91";

export function cn(...c) { return c.filter(Boolean).join(" "); }

export const rupiah = (n) => `Rp${Number(n || 0).toLocaleString("id-ID", { maximumFractionDigits: 0 })}`;

export const tgl = (d) => {
    if (!d) return "-";
    const s = String(d);
    const dt = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00`) : new Date(s.replace(" ", "T"));
    return Number.isNaN(dt.getTime()) ? s : dt.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
};

export const tglJam = (d) => {
    if (!d) return "-";
    const dt = new Date(String(d).replace(" ", "T"));
    return Number.isNaN(dt.getTime()) ? String(d)
        : dt.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

export const todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const STATUS_STYLE = {
    1: "bg-amber-50 text-amber-700 border-amber-200",
    2: "bg-sky-50 text-sky-700 border-sky-200",
    3: "bg-indigo-50 text-indigo-700 border-indigo-200",
    4: "bg-blue-50 text-blue-800 border-blue-200",
    5: "bg-violet-50 text-violet-700 border-violet-200",
    6: "bg-cyan-50 text-cyan-700 border-cyan-200",
    7: "bg-emerald-50 text-emerald-700 border-emerald-200",
    9: "bg-rose-50 text-rose-700 border-rose-200",
};

export const LOG_LABEL = {
    DIAJUKAN: "Diajukan", DIAJUKAN_ULANG: "Diajukan ulang", DIUBAH: "Diubah", DIHAPUS: "Dihapus",
    LAMPIRAN_DIHAPUS: "Lampiran dihapus", LAMPIRAN_DITAMBAH: "Lampiran ditambah",
    DATA_DIUBAH: "Data pengajuan diubah", BARANG_DIUBAH: "Detail barang diubah", PEMBAYARAN_DIUBAH: "Info pembayaran diubah",
    ACC_SPV: "Disetujui SPV", ACC_GA: "Disetujui GA",
    ACC_FINANCE: "Disetujui Finance", DIBAYAR_SEBAGIAN: "Dibayar sebagian", DIBAYAR_LUNAS: "Dibayar lunas",
    SELESAI: "Selesai (invoice diunggah)", DITOLAK_SPV: "Ditolak SPV", DITOLAK_GA: "Ditolak GA",
    DITOLAK_FINANCE: "Ditolak Finance", DITOLAK_PAYMENT: "Ditolak saat pembayaran",
};

// Aksi log dari Pengajuan Alora (huruf kecil)
const ALORA_LOG_LABEL = {
    created: "Pengajuan dibuat", updated: "Pengajuan diubah", deleted: "Pengajuan dihapus",
    approved_spv: "Disetujui Supervisor", approved_ga: "Disetujui General Affair", skip_ga: "Tanpa approval GA",
    ga_filled: "Dilengkapi GA", vendor_updated: "Vendor diperbarui", approved_finance: "Disetujui Finance",
    approved_bod: "Disetujui Direktur", paid: "Dibayar", paid_installment: "Cicilan dibayar", paid_full: "Dibayar lunas",
    update_payment: "Pembayaran diperbarui", completed: "Selesai", rejected: "Ditolak", rejected_ga: "Ditolak GA",
    rejected_finance: "Ditolak Finance", rejected_payment: "Ditolak saat pembayaran",
};

/** Label log yang enak dibaca: kode IKM, kode Alora, atau teks rapi dari kode yang belum dikenal. */
export const logLabel = (action) => {
    const a = String(action || "");
    if (LOG_LABEL[a]) return LOG_LABEL[a];
    if (ALORA_LOG_LABEL[a.toLowerCase()]) return ALORA_LOG_LABEL[a.toLowerCase()];
    const t = a.replace(/_/g, " ").toLowerCase();
    return t.charAt(0).toUpperCase() + t.slice(1);
};

export const ATT_LABEL = { lampiran: "Lampiran", ga_invoice: "Invoice / Penawaran GA", bukti_bayar: "Bukti Bayar", invoice: "Invoice Akhir" };

// ── Gaya bersama (disamakan dengan Pengajuan Alora, warna biru tua) ──────────
export const CARD_CLS = "bg-white rounded-2xl border border-slate-200/80 shadow-lg shadow-slate-300/40";
export const INPUT_CLS = "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm shadow-slate-200/60 outline-none transition focus:ring-2 focus:ring-blue-900/20 focus:border-blue-800 placeholder:text-slate-400";
export const LABEL_CLS = "block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5";
export const FILTER_CLS = "rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-800 transition";
export const BTN_PRIMARY = "rounded-xl bg-[#1D4F91] text-white hover:bg-[#173F74] transition shadow-sm";

export const toTitleCase = (str) => !str ? str : String(str).toLowerCase().replace(/(?:^|\s+)\S/g, (c) => c.toUpperCase());

// Input rupiah: "1500000" → "1.500.000"
export const formatRupiahInput = (v) => {
    const d = String(v ?? "").replace(/\D/g, "");
    return d ? Number(d).toLocaleString("id-ID") : "";
};
export const stripRupiah = (s) => String(s || "").replace(/\D/g, "");

export const getExt = (n) => String(n || "").split(".").pop().toLowerCase();
export const isImageExt = (e) => ["jpg", "jpeg", "png", "webp", "gif"].includes(e);
export const isPdfExt = (e) => e === "pdf";

// Pilihan status di dashboard per klasifikasi (sama dengan Pengajuan Alora)
export const STATUS_NAME = {
    1: "Diajukan", 2: "Disetujui SPV", 3: "Disetujui Direktur", 4: "Disetujui GA",
    5: "Menunggu Pembayaran", 6: "Terbayar", 7: "Selesai", 9: "Ditolak",
};
export const STATUS_FILTER_OPTIONS = [
    { key: "done", label: "Terbayar + Selesai", statuses: "6,7" },
    ...[1, 2, 4, 5, 6, 7, 9].map((s) => ({ key: String(s), label: STATUS_NAME[s], statuses: String(s) })),
    { key: "all", label: "Semua Status", statuses: "1,2,3,4,5,6,7,9" },
];
export const PAID_STATUS_KEYS = ["done", "7", "6"];

// Dokumen cetak yang tersedia (sama dengan aturan Pengajuan Alora): hanya pengajuan IKM, untuk GA / Finance.
// Reimburse → Form Reimbursement (status 2/5/6/7); Pengajuan → PR (status 2–7), PO (status 4–7).
export const docKinds = (row, roles) => {
    if (!row || row.source !== "ikm" || !(roles?.ga || roles?.finance)) return [];
    const st = Number(row.status);
    if (row.type === "reimburse") return [2, 5, 6, 7].includes(st) ? ["reimburse"] : [];
    return [
        [2, 4, 5, 6, 7].includes(st) || (st === 1 && Number(row.requires_spv) === 0) ? "pr" : null,
        [4, 5, 6, 7].includes(st) ? "po" : null,
    ].filter(Boolean);
};
export const DOC_LABEL = { pr: "PR", po: "PO", reimburse: "Form Reimbursement" };
