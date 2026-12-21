import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { HiOutlineXMark, HiOutlinePrinter, HiOutlineExclamationTriangle } from "react-icons/hi2";
import { api } from "../../../lib/api";
import { buildPrintWindow } from "../utils/printStyles";

// Dokumen cetak Pengajuan IKM — PR, PO, Form Reimbursement.
// Tampilan SAMA dengan Pengajuan Alora (PRModal / POModal / ReimburseModal):
// pratinjau = JSX Tailwind (Poppins), cetak = HTML + PRINT_CSS. Bedanya: kop PT Intersolusi
// Karya Mandiri, warna biru IKM, Jabatan (bukan Departemen), Rumah Sakit (bukan Outlet),
// dan tanpa tanda tangan Direktur/BoD karena alur IKM tidak melewati Direktur.

const KIND = { pr: "Purchase Request", po: "Purchase Order", reimburse: "Form Pengajuan Reimbursement" };

const toTitleCase = (str) => (!str ? "—" : String(str).toLowerCase().replace(/(?:^|\s+)\S/g, (c) => c.toUpperCase()));
const formatRp = (v) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(v) || 0);
const formatDate = (s) => { if (!s) return "—"; const d = new Date(s); return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" }); };
const formatDateShort = (s) => { if (!s) return "—"; const d = new Date(s); return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }); };
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ── Data dokumen dari detail Pengajuan IKM ───────────────────────────────────
function prepare(kind, d) {
    const reimb = d.type === "reimburse";
    const qty = reimb ? 1 : Number(d.ga_qty ?? d.qty ?? 1);
    const lastPay = (d.payments || [])[(d.payments || []).length - 1];
    const gaSkipped = !reimb && Number(d.requires_ga) === 0; // pengaju adalah GA
    const company = d.company_name || "PT Intersolusi Karya Mandiri";
    const rs = (d.hospitals || []).map((h) => h.hospital_name).join(", ");
    const vendor = d.vendor_name || d.vendor || d.link_title;

    // Tanda tangan per dokumen (urutan kiri → kanan)
    let sigs;
    if (kind === "pr") {
        sigs = [{ label: gaSkipped ? "Diajukan & Disetujui GA" : "Diajukan Oleh", name: d.employee_name, role: d.position_name || "Pengaju", date: d.tanggal_pengajuan || d.created_at }];
        if (Number(d.requires_spv)) sigs.push({ label: "Disetujui Supervisor", name: d.approved_spv_name, role: "Supervisor", date: d.approved_spv_at });
        if (!gaSkipped) sigs.push({ label: "Disetujui General Affair", name: d.approved_ga_name, role: "General Affair", date: d.approved_ga_at });
    } else if (kind === "po") {
        sigs = [
            { label: "Mengajukan", name: gaSkipped ? d.employee_name : d.approved_ga_name, role: "General Affair", date: gaSkipped ? d.tanggal_pengajuan : d.approved_ga_at },
            { label: "Menyetujui", name: d.approved_finance_name, role: "Finance IKM", date: d.approved_finance_at },
        ];
    } else {
        sigs = [{ label: "Pemohon", name: d.employee_name, role: d.position_name || "Pemohon", date: d.tanggal_pengajuan || d.created_at }];
        if (Number(d.requires_spv)) sigs.push({ label: "Diketahui", role: "Supervisor", name: d.approved_spv_name, date: d.approved_spv_at });
        sigs.push({ label: "Disetujui", role: "Finance IKM", name: d.approved_finance_name, date: d.approved_finance_at });
        sigs.push({ label: "Dibayar", role: "Finance IKM", name: lastPay?.paid_by_name, date: lastPay?.paid_at });
    }

    return {
        reimb, qty, company, rs, vendor, sigs,
        merk: d.ga_merk || d.merk,
        total: d.estimasi_harga ? Number(d.estimasi_harga) * qty : null,
        docDate: kind === "po" ? (d.approved_ga_at || d.approved_finance_at || d.created_at)
            : kind === "pr" ? (d.approved_spv_at || d.created_at) : d.created_at,
    };
}

// ── Pratinjau (JSX, sama dengan Pengajuan Alora) ─────────────────────────────
const Field = ({ label, children, sub }) => (
    <div>
        <div className="text-[10px] text-slate-400 uppercase">{label}</div>
        <div className="text-sm font-semibold text-slate-700">{children}</div>
        {sub && <div className="text-xs text-slate-500">{sub}</div>}
    </div>
);

const SigBox = ({ s, compact }) => (
    <div className={`border border-slate-200 rounded-xl text-center ${compact ? "p-3" : "p-4"}`}>
        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3">{s.label}</div>
        <div className="h-14 border-b border-dashed border-slate-300 mb-3" />
        {s.name ? (
            <>
                <div className="text-sm font-semibold text-slate-700">{toTitleCase(s.name)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{s.role}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{formatDateShort(s.date)}</div>
            </>
        ) : (
            <>
                <div className="text-[11px] text-slate-500 mt-0.5">{s.role}</div>
                <div className="text-[11px] text-amber-500 mt-0.5 italic font-medium">Menunggu</div>
            </>
        )}
    </div>
);

function Preview({ kind, d }) {
    const x = prepare(kind, d);
    const linkHref = d.link_url ? (d.link_url.trim().match(/^https?:\/\//i) ? d.link_url.trim() : `https://${d.link_url.trim()}`) : null;

    return (
        <div className="bg-white text-slate-800 font-sans">
            {/* Kop */}
            <div className="flex items-start justify-between border-b-2 border-slate-800 pb-5 mb-6">
                <div>
                    <div className="text-2xl font-extrabold text-slate-900 tracking-tight uppercase">{x.company}</div>
                    <div className="text-sm text-slate-500 mt-1">Alora Group Indonesia</div>
                </div>
                <div className="text-right">
                    <div className="text-xl font-extrabold text-[#1D4F91] tracking-widest uppercase">{KIND[kind]}</div>
                    <div className="text-base font-bold text-slate-700 mt-1">{d.pr_code}</div>
                    <div className="text-sm text-slate-400">{formatDate(x.docDate)}</div>
                </div>
            </div>

            {/* Info */}
            <div className="grid grid-cols-2 gap-8 mb-6">
                {kind === "po" ? (
                    <div className="space-y-3">
                        <div>
                            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Kategori</div>
                            <div className="text-base font-bold text-slate-800">{x.company}</div>
                            {x.rs && <div className="text-xs text-slate-500 mt-0.5">Rumah Sakit: {x.rs}</div>}
                        </div>
                        <div><div className="text-[10px] text-slate-400 uppercase">Alamat</div><div className="text-sm text-slate-700 whitespace-pre-line">{d.company_address || "—"}</div></div>
                        <Field label="Tanggal PO">{formatDate(x.docDate)}</Field>
                    </div>
                ) : (
                    <div className="space-y-3">
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Diajukan Oleh</div>
                        <div><div className="text-[10px] text-slate-400 uppercase">Nama</div><div className="text-base font-bold text-slate-800">{toTitleCase(d.employee_name)}</div></div>
                        <Field label="Jabatan">{d.position_name || d.department_name || "—"}</Field>
                        <Field label="Kategori" sub={x.rs ? `Rumah Sakit: ${x.rs}` : "Internal IKM"}>{x.company}</Field>
                        <Field label="Tanggal Pengajuan">{formatDate(d.tanggal_pengajuan)}</Field>
                    </div>
                )}

                {kind === "po" ? (
                    <div className="space-y-3">
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Kepada</div>
                        <div><div className="text-[10px] text-slate-400 uppercase">Vendor</div><div className="text-base font-bold text-slate-800">{x.vendor ? toTitleCase(x.vendor) : "—"}</div></div>
                        {d.vendor_alamat && <div><div className="text-[10px] text-slate-400 uppercase">Alamat</div><div className="text-sm text-slate-700">{d.vendor_alamat}</div></div>}
                        {d.vendor_telepon && <div><div className="text-[10px] text-slate-400 uppercase">Telepon</div><div className="text-sm text-slate-700">{d.vendor_telepon}</div></div>}
                        {linkHref && <div><div className="text-[10px] text-slate-400 uppercase">URL</div><a href={linkHref} target="_blank" rel="noopener noreferrer" className="text-xs text-[#1D4F91] hover:underline break-all">{d.link_url}</a></div>}
                        <Field label="Tipe">Pengajuan Barang</Field>
                    </div>
                ) : (
                    <div className="space-y-3">
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{x.reimb ? "Detail Reimbursement" : "Detail"}</div>
                        <Field label="Tipe">{x.reimb ? "Reimburse" : "Pengajuan Barang"}</Field>
                        {x.reimb ? (
                            <>
                                <Field label="Diterima">{d.receive_method === "tunai" ? "Tunai" : "Transfer"}</Field>
                                {d.receive_method !== "tunai" && (<>
                                <Field label="Bank">{toTitleCase(d.bank_name)}</Field>
                                <div><div className="text-[10px] text-slate-400 uppercase">No. Rekening</div><div className="text-sm font-mono font-semibold text-slate-700">{d.nomor_rekening || "—"}</div></div>
                                <Field label="Atas Nama">{toTitleCase(d.atas_nama)}</Field>
                                </>)}
                            </>
                        ) : (
                            <>
                                {x.vendor && <Field label="Vendor">{toTitleCase(x.vendor)}</Field>}
                                {linkHref && <div><div className="text-[10px] text-slate-400 uppercase">Link Referensi</div><a href={linkHref} target="_blank" rel="noopener noreferrer" className="text-xs text-[#1D4F91] hover:underline break-all">{d.link_url}</a></div>}
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* Tabel */}
            <div className="rounded-xl overflow-hidden border border-slate-200 mb-6">
                <table className="w-full text-sm">
                    <thead><tr className="bg-slate-100 text-slate-600"><th className="text-center px-3 py-3 text-[11px] font-bold uppercase w-8">#</th><th className="text-left px-4 py-3 text-[11px] font-bold uppercase">{x.reimb ? "Nama Pengeluaran" : "Nama Barang"}</th><th className="text-left px-3 py-3 text-[11px] font-bold uppercase">Merk</th><th className="text-right px-3 py-3 text-[11px] font-bold uppercase">Qty</th><th className="text-left px-3 py-3 text-[11px] font-bold uppercase">Satuan</th><th className="text-right px-3 py-3 text-[11px] font-bold uppercase">Harga</th><th className="text-right px-4 py-3 text-[11px] font-bold uppercase">Subtotal</th></tr></thead>
                    <tbody><tr className="border-t border-slate-100"><td className="px-3 py-4 text-slate-400 text-center">1</td><td className="px-4 py-4"><div className="font-bold text-slate-800">{d.nama_barang || "—"}</div>{d.deskripsi && <div className="text-xs text-slate-400 mt-0.5">{d.deskripsi}</div>}</td><td className="px-3 py-4">{x.merk || "—"}</td><td className="px-3 py-4 text-right font-bold tabular-nums">{x.qty}</td><td className="px-3 py-4">{d.satuan || "—"}</td><td className="px-3 py-4 text-right tabular-nums">{d.estimasi_harga ? formatRp(d.estimasi_harga) : "—"}</td><td className="px-4 py-4 text-right font-bold tabular-nums text-[#1D4F91]">{x.total ? formatRp(x.total) : "—"}</td></tr></tbody>
                    <tfoot><tr className="border-t-2 border-slate-200 bg-slate-50"><td colSpan={6} className="px-4 py-3 text-right text-sm font-bold text-slate-600">{x.reimb ? "Total Pengajuan" : "Total Estimasi"}</td><td className="px-4 py-3 text-right text-lg font-extrabold text-[#1D4F91] tabular-nums">{x.total ? formatRp(x.total) : "—"}</td></tr></tfoot>
                </table>
            </div>

            {/* Catatan */}
            {d.alasan_pembelian && (
                <div className="bg-white rounded-xl border border-slate-200/70 shadow-sm shadow-slate-200/50 p-4 mb-4">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{x.reimb ? "Keterangan" : "Alasan Pembelian"}</p>
                    <p className="text-sm text-slate-600">{d.alasan_pembelian}</p>
                </div>
            )}
            {kind === "po" && d.ga_note && (
                <div className="bg-white rounded-xl border border-slate-200/70 shadow-sm shadow-slate-200/50 p-4 mb-4">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Catatan General Affair</p>
                    <p className="text-sm text-slate-600">{d.ga_note}</p>
                </div>
            )}
            {kind === "po" && d.finance_note && (
                <div className="bg-white rounded-xl border border-slate-200/70 shadow-sm shadow-slate-200/50 p-4 mb-4">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Catatan Finance</p>
                    <p className="text-sm text-slate-600">{d.finance_note}</p>
                </div>
            )}

            {/* Tanda tangan — satu kotak: rata kanan selebar 1/3 seperti Alora */}
            {x.sigs.length === 1 ? (
                <div className="mt-6 flex justify-end"><div className="w-64"><SigBox s={x.sigs[0]} /></div></div>
            ) : (
                <div className="mt-6 grid gap-4" style={{ gridTemplateColumns: `repeat(${x.sigs.length}, minmax(0, 1fr))` }}>
                    {x.sigs.map((s, i) => <SigBox key={i} s={s} compact={x.sigs.length > 3} />)}
                </div>
            )}

            <div className="mt-8 pt-4 border-t border-slate-200 flex justify-between text-[10px] text-slate-400">
                <span>Dicetak: {new Date().toLocaleString("id-ID")}</span>
                <span>{d.pr_code} · {x.company}</span>
            </div>
        </div>
    );
}

// ── HTML cetak (sama dengan Pengajuan Alora) ─────────────────────────────────
function printHtml(kind, d) {
    const x = prepare(kind, d);
    const item = (label, value, sub = "") => `<div class="info-item"><div class="info-label">${label}</div><div class="info-value">${value}</div>${sub ? `<div class="info-sub">${sub}</div>` : ""}</div>`;
    const company = esc(x.company);

    const kop = `<div class="kop"><div><div class="text-2xl text-900 uppercase">${company}</div><div class="text-xs text-400" style="margin-top:4px">Alora Group Indonesia</div></div><div class="text-right"><div class="text-xl text-emerald tracking-widest uppercase">${KIND[kind]}</div><div class="text-base text-700" style="margin-top:4px">${esc(d.pr_code)}</div><div class="text-xs text-400" style="margin-top:2px">${formatDate(x.docDate)}</div></div></div>`;

    const left = kind === "po"
        ? `<div class="space-y">${item("Kategori", `<span style="font-size:14px">${company}</span>`, x.rs ? `Rumah Sakit: ${esc(x.rs)}` : "")}${item("Alamat", `<span style="font-weight:400;white-space:pre-line">${esc(d.company_address || "—")}</span>`)}${item("Tanggal PO", formatDate(x.docDate))}</div>`
        : `<div class="space-y"><div class="section-title">Diajukan Oleh</div>${item("Nama", esc(toTitleCase(d.employee_name)))}${item("Jabatan", esc(d.position_name || d.department_name || "—"))}${item("Kategori", company, x.rs ? `Rumah Sakit: ${esc(x.rs)}` : "Internal IKM")}${item("Tanggal Pengajuan", formatDate(d.tanggal_pengajuan))}</div>`;

    const url = d.link_url ? `<span style="font-weight:400;color:#1D4F91;word-break:break-all;font-size:11px">${esc(d.link_url)}</span>` : "";
    let right;
    if (kind === "po") {
        right = `<div class="space-y"><div class="section-title">Kepada</div>${item("Vendor", `<span style="font-size:14px">${x.vendor ? esc(toTitleCase(x.vendor)) : "—"}</span>`)}${d.vendor_alamat ? item("Alamat", `<span style="font-weight:400">${esc(d.vendor_alamat)}</span>`) : ""}${d.vendor_telepon ? item("Telepon", `<span style="font-weight:400">${esc(d.vendor_telepon)}</span>`) : ""}${url ? item("URL", url) : ""}${item("Tipe", "Pengajuan Barang")}</div>`;
    } else if (x.reimb) {
        right = `<div class="space-y"><div class="section-title">Detail Reimbursement</div>${item("Tipe", "Reimburse")}${d.receive_method === "tunai" ? item("Diterima", "Tunai") : `${item("Bank", esc(toTitleCase(d.bank_name)))}${item("No. Rekening", `<span class="mono">${esc(d.nomor_rekening || "—")}</span>`)}${item("Atas Nama", esc(toTitleCase(d.atas_nama)))}`}</div>`;
    } else {
        right = `<div class="space-y"><div class="section-title">Detail</div>${item("Tipe", "Pengajuan Barang")}${x.vendor ? item("Vendor", esc(toTitleCase(x.vendor))) : ""}${url ? item("Link Referensi", url) : ""}</div>`;
    }

    const table = `<table class="item-table"><thead><tr><th class="c" style="width:32px">#</th><th>${x.reimb ? "Nama Pengeluaran" : "Nama Barang"}</th><th>Merk</th><th class="r" style="width:50px">Qty</th><th style="width:60px">Satuan</th><th class="r" style="width:110px">Harga</th><th class="r" style="width:120px">Subtotal</th></tr></thead><tbody><tr><td class="c no">1</td><td><div class="item-name">${esc(d.nama_barang || "—")}</div>${d.deskripsi ? `<div class="item-desc">${esc(d.deskripsi)}</div>` : ""}</td><td>${esc(x.merk || "—")}</td><td class="r" style="font-weight:700">${x.qty}</td><td>${esc(d.satuan || "—")}</td><td class="r">${d.estimasi_harga ? formatRp(d.estimasi_harga) : "—"}</td><td class="r item-total">${x.total ? formatRp(x.total) : "—"}</td></tr></tbody><tfoot><tr><td colspan="6" class="r">${x.reimb ? "Total Pengajuan" : "Total Estimasi"}</td><td class="r total-amount">${x.total ? formatRp(x.total) : "—"}</td></tr></tfoot></table>`;

    const note = (label, text) => (text ? `<div class="note-box"><div class="note-label">${label}</div><div class="note-text">${esc(text)}</div></div>` : "");
    const notes = note(x.reimb ? "Keterangan" : "Alasan Pembelian", d.alasan_pembelian)
        + (kind === "po" ? note("Catatan General Affair", d.ga_note) + note("Catatan Finance", d.finance_note) : "");

    const box = (s) => `<div class="sig-box"><div class="sig-label">${s.label}</div><div class="sig-space"></div>${s.name
        ? `<div class="sig-name">${esc(toTitleCase(s.name))}</div><div class="sig-role">${esc(s.role)}</div><div class="sig-date">${formatDateShort(s.date)}</div>`
        : `<div class="sig-role">${esc(s.role)}</div><div class="sig-date" style="color:#d97706;font-style:italic">Menunggu</div>`}</div>`;
    const sigs = x.sigs.length === 1
        ? `<div style="margin-top:24px;display:flex;justify-content:flex-end"><div style="width:240px">${box(x.sigs[0])}</div></div>`
        : `<div style="margin-top:24px;display:grid;grid-template-columns:repeat(${x.sigs.length},1fr);gap:${x.sigs.length > 3 ? 10 : 16}px">${x.sigs.map(box).join("")}</div>`;

    return `${kop}<div class="grid-2">${left}${right}</div>${table}${notes}${sigs}<div class="doc-footer"><span>Dicetak: ${new Date().toLocaleString("id-ID")}</span><span>${esc(d.pr_code)} · ${company}</span></div>`;
}

// ── Modal (sama dengan Pengajuan Alora) ──────────────────────────────────────
export default function DokumenPengajuanIKM({ kind, prId, onClose }) {
    const [state, setState] = useState({ key: null, data: null, error: "" });
    const key = `${kind}-${prId}`;
    const loading = state.key !== key;

    useEffect(() => {
        let alive = true;
        api(`/pengajuan-ikm/ikm/${prId}`)
            .then((r) => { if (alive) setState({ key, data: r.data, error: "" }); })
            .catch((e) => { if (alive) setState({ key, data: null, error: e.message || "Gagal memuat data" }); });
        return () => { alive = false; };
    }, [key, prId]);

    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => { document.body.style.overflow = prev; };
    }, []);

    const d = state.data;

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
            <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl flex flex-col max-h-[94vh] overflow-hidden border border-slate-200">
                <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 flex-shrink-0 bg-white">
                    <div><h2 className="text-base font-bold text-slate-800">{KIND[kind]}</h2><p className="text-[11px] text-slate-400 mt-0.5">{d?.pr_code || "Memuat..."}</p></div>
                    <div className="flex items-center gap-2">
                        {d && (
                            <button onClick={() => buildPrintWindow(`${KIND[kind]} — ${d.pr_code}`, printHtml(kind, d))}
                                className="flex items-center gap-2 rounded-xl bg-[#1D4F91] px-4 py-2 text-sm font-semibold text-white hover:bg-[#173F74] transition shadow-sm">
                                <HiOutlinePrinter className="h-4 w-4" />Cetak / Save PDF
                            </button>
                        )}
                        <button onClick={onClose} className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 transition"><HiOutlineXMark className="h-4 w-4 text-slate-500" /></button>
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto p-6 bg-slate-50/60">
                    {loading ? <div className="flex items-center justify-center py-20"><div className="h-7 w-7 rounded-full border-2 border-[#1D4F91] border-t-transparent animate-spin" /></div>
                        : state.error ? <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700"><HiOutlineExclamationTriangle className="h-5 w-5 shrink-0" />{state.error}</div>
                            : d ? <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-10 py-8"><Preview kind={kind} d={d} /></div> : null}
                </div>
            </div>
        </div>,
        document.body
    );
}
