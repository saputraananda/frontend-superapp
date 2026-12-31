import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
    HiOutlineXMark, HiOutlineCheck, HiOutlineNoSymbol, HiOutlineBanknotes, HiOutlineDocumentArrowUp,
    HiOutlinePencilSquare, HiOutlineTrash, HiOutlineArrowTopRightOnSquare, HiOutlineCreditCard,
    HiOutlineDocumentPlus, HiOutlineDocumentText, HiOutlineClock, HiOutlinePaperAirplane,
    HiOutlineBuildingStorefront, HiOutlineLink, HiOutlinePaperClip,
} from "react-icons/hi2";
import { api, apiUpload, assetUrl } from "../../../lib/api";
import { cn, rupiah, formatRupiahInput, stripRupiah, tgl, tglJam, ATT_LABEL, logLabel, toTitleCase, getExt, isImageExt, isPdfExt } from "../utils/format";
import Toast from "./Toast";
import StatusBadge from "./StatusBadge";
import { usePengajuanIkmMeta } from "../utils/metaContext";
import ClassificationPicker from "./ClassificationPicker";
import PaidQtyField from "../../pengajuan-alora/components/PaidQtyField";
import { EditToggle, EditDataForm, EditItemForm, EditPaymentForm } from "./EditPengajuanPanels";

const inputCls = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20";

const PANEL_STYLE = {
    approve: { box: "border-blue-200 bg-blue-50/40", title: "text-[#1D4F91]", btn: "bg-[#1D4F91] hover:bg-[#173F74]" },
    pay: { box: "border-cyan-200 bg-cyan-50/40", title: "text-cyan-700", btn: "bg-cyan-600 hover:bg-cyan-700" },
    complete: { box: "border-emerald-200 bg-emerald-50/40", title: "text-emerald-700", btn: "bg-emerald-600 hover:bg-emerald-700" },
    reject: { box: "border-rose-200 bg-rose-50/40", title: "text-rose-700", btn: "bg-rose-600 hover:bg-rose-700" },
};

// Input Rupiah: tampil "Rp 1.500.000", nilai yang disimpan tetap angka murni ("1500000")
const RupiahInput = ({ value, onChange, className, placeholder = "0" }) => (
    <div className="relative mt-1">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">Rp</span>
        <input type="text" inputMode="numeric" autoComplete="off" placeholder={placeholder}
            className={cn(className, "pl-9 tabular-nums")}
            value={formatRupiahInput(value)}
            onChange={(e) => onChange(stripRupiah(e.target.value).replace(/^0+(?=\d)/, ""))} />
    </div>
);

function initForm(mode, d) {
    if (mode === "pay") {
        return Number(d.status) === 5
            ? { payment_method: "cash", nominal_bayar: Math.round(Number(d.estimasi_harga) * Number(d.ga_qty ?? d.qty ?? 1)), nominal: "", classifications: [],
                ...(d.type === "reimburse" ? {} : { paid_qty: String(Number(d.ga_qty ?? d.qty ?? 1)) }) }
            : { nominal: Math.round(d.sisa_bayar || 0) };
    }
    if (mode === "approve" && d.step === "ga") return {
        ga_qty: Number(d.qty) || 1, ga_merk: d.merk || "",
        // Sumber pembelian dipilih GA: vendor (Master Vendor IKM) atau link dari pengaju
        vendor_mode: d.vendor_id ? "vendor" : (d.link_title || d.link_url ? "link" : "vendor"),
        vendor_id: d.vendor_id || "", link_title: d.link_title || "", link_url: d.link_url || "",
    };
    return {};
}

/** Panel isian aksi (gaya Pengajuan Alora: kotak putus-putus di body, tombol utama di footer). */
function ActionPanel({ d, meta, mode, onCancel, onDone }) {
    const [form, setForm] = useState(() => initForm(mode, d));
    // Klasifikasi: pilih / cari / tambah baru (sama seperti Pengajuan Alora)
    const [clsCustom, setClsCustom] = useState("");
    const [clsAdding, setClsAdding] = useState(false);
    const [clsExtra, setClsExtra] = useState([]);
    const clsOptions = [...(meta?.classifications || []), ...clsExtra.filter(x => !(meta?.classifications || []).some(c => c.id === x.id))]
        .filter(c => Number(c.is_active))
        .sort((a, b) => a.classification_name.localeCompare(b.classification_name));
    const addClassification = async () => {
        const name = clsCustom.trim();
        if (name.length < 2) return setErr("Nama klasifikasi minimal 2 karakter");
        setClsAdding(true); setErr("");
        try {
            const r = await api("/pengajuan-ikm/master-classification", { method: "POST", body: JSON.stringify({ classification_name: name }) });
            if (r?.data?.id) {
                setClsExtra(prev => [...prev, r.data]);
                setForm(f => ({ ...f, classifications: [...(f.classifications || []), { id: r.data.id, nominal: "" }] }));
            }
            setClsCustom("");
        } catch (e) { setErr(e.message); }
        finally { setClsAdding(false); }
    };
    const [files, setFiles] = useState([]);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState("");
    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    // Total bayar ikut qty dibeli selama nominalnya belum diubah manual
    const estTotal = (qty) => Math.round(Number(d.estimasi_harga || 0) * (Number(qty) || 0));
    const changePaidQty = (v) => setForm(f => ({
        ...f, paid_qty: v,
        nominal_bayar: Number(f.nominal_bayar || 0) === estTotal(f.paid_qty) ? estTotal(v) : f.nominal_bayar,
    }));

    // Saat panel dibuka: langsung gulir ke form isian & fokus ke kolom pertama
    const panelRef = useRef(null);
    useEffect(() => {
        const el = panelRef.current;
        if (!el) return undefined;
        const t = setTimeout(() => {
            el.scrollIntoView({ behavior: "smooth", block: "center" });
            el.querySelector("input:not([type=file]), select, textarea")?.focus({ preventScroll: true });
        }, 50);
        return () => clearTimeout(t);
    }, []);

    const firstPay = Number(d.status) === 5;
    const isKredit = (firstPay ? form.payment_method : d.payment_method) === "kredit";
    const st = PANEL_STYLE[mode];
    const title = {
        approve: { spv: "Persetujuan SPV", ga: "Persetujuan General Affair", finance: "Persetujuan Finance" }[d.step],
        pay: firstPay ? "Pembayaran" : "Bayar Cicilan",
        complete: "Upload Invoice & Selesaikan",
        reject: "Tolak Pengajuan",
    }[mode];
    const backup = meta?.me?.roles?.backup && ["ga", "finance", "payment"].includes(d.step);

    const submit = async () => {
        setBusy(true); setErr("");
        try {
            let res;
            if (mode === "reject") {
                if (!form.reason?.trim()) throw new Error("Alasan penolakan wajib diisi");
                res = await api(`/pengajuan-ikm/${d.pr_id}/reject`, { method: "POST", body: JSON.stringify({ reason: form.reason }) });
            } else {
                const fd = new FormData();
                Object.entries(form).forEach(([k, v]) => {
                    if (v === undefined || v === null) return;
                    fd.append(k, typeof v === "object" ? JSON.stringify(v) : v);
                });
                if (mode === "pay" && firstPay) {
                    if (d.type !== "reimburse" && !(Number(form.paid_qty) > 0)) throw new Error("Qty dibeli wajib diisi dan lebih dari 0");
                    if (!form.payment_method || form.payment_method === "cash") fd.set("nominal", form.nominal_bayar);
                    else if (!form.nominal) throw new Error("Isi nominal cicilan pertama");
                }
                files.forEach(f => fd.append("attachments", f));
                const path = mode === "approve" ? "approve" : mode === "pay" ? "pay" : "complete";
                res = await apiUpload(`/pengajuan-ikm/${d.pr_id}/${path}`, { method: "POST", body: fd });
            }
            onDone(res?.message);
        } catch (e) { setErr(e.message); }
        finally { setBusy(false); }
    };

    return (
        <div ref={panelRef} className={cn("rounded-xl border-2 border-dashed p-4 space-y-3 scroll-mt-4", st.box)}>
            <p className={cn("text-xs font-bold uppercase tracking-widest", st.title)}>{title}</p>
            {backup && <p className="text-xs text-amber-700">Anda memproses sebagai cadangan Tim Alora (IKM - GA / Finance berhalangan). Tercatat di log.</p>}
                {mode === "reject" && (
                    <textarea rows={3} className={inputCls} placeholder="Alasan penolakan (wajib)" value={form.reason || ""} onChange={e => set("reason", e.target.value)} />
                )}

                {mode === "approve" && d.step === "ga" && (
                    <div className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                                <FieldLabel>Qty disetujui</FieldLabel>
                                <div className="relative">
                                    <input type="number" step="any" min="0" className={cn(inputCls, "pr-20 tabular-nums")} value={form.ga_qty ?? ""} onChange={e => set("ga_qty", e.target.value)} />
                                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{d.satuan || "unit"}</span>
                                </div>
                                <p className="mt-1 text-[11px] text-slate-400">Diajukan: {Number(d.qty)} {d.satuan || ""}</p>
                            </div>
                            <div>
                                <FieldLabel>Merk / Spesifikasi</FieldLabel>
                                <input className={inputCls} value={form.ga_merk ?? ""} placeholder="Opsional" onChange={e => set("ga_merk", e.target.value)} />
                            </div>
                        </div>

                        <div>
                            <FieldLabel required>Sumber Pembelian</FieldLabel>
                            <div className="grid gap-2 sm:grid-cols-2">
                                {[
                                    ["vendor", "Vendor", "Dari Master Vendor IKM", HiOutlineBuildingStorefront],
                                    ["link", "Link / Toko Online", "Marketplace atau website", HiOutlineLink],
                                ].map(([v, l, sub, Icon]) => {
                                    const on = form.vendor_mode === v;
                                    return (
                                        <button key={v} type="button" onClick={() => set("vendor_mode", v)}
                                            className={cn("flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition",
                                                on ? "border-[#1D4F91] bg-white ring-2 ring-[#1D4F91]/15" : "border-slate-200 bg-white/70 hover:bg-white")}>
                                            <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg", on ? "bg-[#1D4F91] text-white" : "bg-slate-100 text-slate-500")}>
                                                <Icon className="h-5 w-5" />
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className={cn("block text-sm font-semibold", on ? "text-[#1D4F91]" : "text-slate-700")}>{l}</span>
                                                <span className="block text-[11px] text-slate-400">{sub}</span>
                                            </span>
                                            <span className={cn("grid h-4 w-4 shrink-0 place-items-center rounded-full border-2", on ? "border-[#1D4F91]" : "border-slate-300")}>
                                                {on && <span className="h-2 w-2 rounded-full bg-[#1D4F91]" />}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {form.vendor_mode === "link" ? (
                            <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
                                <div>
                                    <FieldLabel>Judul Link / Sumber</FieldLabel>
                                    <input className={inputCls} value={form.link_title ?? ""} maxLength={150} placeholder="Contoh: Shopee, Tokopedia" onChange={e => set("link_title", e.target.value)} />
                                </div>
                                <div>
                                    <FieldLabel>URL Link</FieldLabel>
                                    <input className={inputCls} value={form.link_url ?? ""} maxLength={500} placeholder="https://..." onChange={e => set("link_url", e.target.value)} />
                                </div>
                                <p className="text-[11px] text-slate-400 sm:col-span-2">Isi minimal salah satu: judul atau URL.</p>
                            </div>
                        ) : (
                            <div>
                                <FieldLabel required>Vendor</FieldLabel>
                                <select className={inputCls} value={form.vendor_id ?? ""} onChange={e => set("vendor_id", e.target.value)}>
                                    <option value="">— Pilih vendor —</option>
                                    {(meta?.vendors || []).map(v => <option key={v.id} value={v.id}>{v.nama_vendor}</option>)}
                                </select>
                                {!(meta?.vendors || []).length && <p className="mt-1 text-[11px] text-amber-600">Master Vendor IKM masih kosong — gunakan Link / Toko Online.</p>}
                                {(d.link_title || d.link_url) && <p className="mt-1 text-[11px] text-slate-400">Referensi pengaju: {d.link_title || d.link_url}</p>}
                            </div>
                        )}
                    </div>
                )}
                {mode === "approve" && (
                    <div>
                        <FieldLabel>Catatan</FieldLabel>
                        <textarea rows={2} className={cn(inputCls, "resize-none")} placeholder="Opsional" value={form.note || ""} onChange={e => set("note", e.target.value)} />
                    </div>
                )}

                {mode === "pay" && firstPay && (
                    <div className="grid gap-3 sm:grid-cols-2">
                        {d.type !== "reimburse" && (
                            <label className="text-xs text-slate-500">Metode
                                <select className={cn(inputCls, "mt-1")} value={form.payment_method} onChange={e => set("payment_method", e.target.value)}>
                                    <option value="cash">Cash (lunas sekali bayar)</option>
                                    <option value="kredit">Kredit (cicilan)</option>
                                </select>
                            </label>
                        )}
                        {d.type !== "reimburse" && (
                            <PaidQtyField value={form.paid_qty} onChange={changePaidQty}
                                requested={d.qty} approved={d.ga_qty} unit={d.satuan || ""} />
                        )}
                        <label className="text-xs text-slate-500">Total yang harus dibayar
                            <RupiahInput className={inputCls} value={form.nominal_bayar} onChange={v => set("nominal_bayar", v)} />
                        </label>
                        {isKredit && (
                            <>
                                <label className="text-xs text-slate-500">Cicilan pertama
                                    <RupiahInput className={inputCls} value={form.nominal} onChange={v => set("nominal", v)} />
                                </label>
                                <label className="text-xs text-slate-500">Jatuh tempo
                                    <input type="date" className={cn(inputCls, "mt-1")} value={form.jatuh_tempo ?? ""} onChange={e => set("jatuh_tempo", e.target.value)} />
                                </label>
                                <label className="text-xs text-slate-500">Termin
                                    <div className="mt-1 flex gap-2">
                                        <input type="number" className={inputCls} value={form.termin_value ?? ""} onChange={e => set("termin_value", e.target.value)} />
                                        <select className={inputCls} value={form.termin_unit ?? "bulan"} onChange={e => set("termin_unit", e.target.value)}>
                                            <option value="hari">Hari</option><option value="minggu">Minggu</option><option value="bulan">Bulan</option>
                                        </select>
                                    </div>
                                </label>
                            </>
                        )}
                        <label className="text-xs text-slate-500">Biaya admin (opsional)
                            <RupiahInput className={inputCls} value={form.admin_fee} onChange={v => set("admin_fee", v)} />
                        </label>
                        <div className="sm:col-span-2">
                            <p className="mb-1 text-xs text-slate-500">Klasifikasi <span className="text-rose-500">*</span></p>
                            <ClassificationPicker
                                options={clsOptions}
                                value={(form.classifications || []).map(c => String(c.id))}
                                onChange={(ids) => setForm(f => ({ ...f, classifications: ids.map(id => (f.classifications || []).find(c => String(c.id) === id) || { id: Number(id), nominal: "" }) }))}
                                custom={clsCustom}
                                onCustomChange={setClsCustom}
                                onAddCustom={addClassification}
                                adding={clsAdding}
                                splits={Object.fromEntries((form.classifications || []).map(c => [String(c.id), formatRupiahInput(c.nominal)]))}
                                onSplitsChange={(sp) => setForm(f => ({ ...f, classifications: (f.classifications || []).map(c => ({ ...c, nominal: stripRupiah(sp[String(c.id)] || "") })) }))}
                                totalNominal={Number(form.nominal_bayar) || 0} />
                        </div>
                    </div>
                )}
                {mode === "pay" && !firstPay && (
                    <label className="block text-xs text-slate-500">Nominal cicilan (sisa {rupiah(d.sisa_bayar)})
                        <RupiahInput className={inputCls} value={form.nominal} onChange={v => set("nominal", v)} />
                    </label>
                )}
                {mode === "pay" && (
                    <textarea rows={2} className={inputCls} placeholder="Catatan pembayaran (opsional)" value={form.note || ""} onChange={e => set("note", e.target.value)} />
                )}
                {mode === "complete" && (
                    <textarea rows={2} className={inputCls} placeholder="Catatan (opsional)" value={form.note || ""} onChange={e => set("note", e.target.value)} />
                )}

                {(mode === "pay" || mode === "complete" || (mode === "approve" && d.step === "ga")) && (
                    <div>
                        <FieldLabel required={mode !== "approve"}>
                            {mode === "pay" ? "Bukti bayar" : mode === "complete" ? "Invoice" : "Invoice / penawaran vendor"}
                        </FieldLabel>
                        <FilePick multiple={mode !== "pay"} files={files} onChange={setFiles} />
                    </div>
                )}

            {err && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{err}</p>}
            <div className="flex justify-end gap-2">
                <button disabled={busy} onClick={onCancel} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">Batal</button>
                <button disabled={busy} onClick={submit} className={cn("inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-sm disabled:opacity-60 transition", st.btn)}>
                    {mode !== "reject" && <HiOutlineCheck className="h-4 w-4" />}
                    {busy ? "Menyimpan..." : mode === "reject" ? "Tolak Pengajuan" : mode === "approve" ? "Setujui" : "Simpan"}
                </button>
            </div>
        </div>
    );
}

function FieldLabel({ children, required }) {
    return (
        <p className="mb-1 text-xs font-semibold text-slate-600">
            {children} {required && <span className="text-rose-500">*</span>}
        </p>
    );
}

/** Tombol pilih file + daftar file terpilih (pengganti input file bawaan browser). */
function FilePick({ multiple, files, onChange }) {
    const ref = useRef(null);
    return (
        <div className="space-y-2">
            <input ref={ref} type="file" multiple={multiple} accept="image/*,application/pdf" className="hidden"
                onChange={e => { onChange(Array.from(e.target.files || [])); e.target.value = ""; }} />
            <button type="button" onClick={() => ref.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-white/70 px-3 py-3 text-sm font-semibold text-slate-500 transition hover:border-[#1D4F91]/40 hover:bg-white hover:text-[#1D4F91]">
                <HiOutlinePaperClip className="h-4 w-4" />
                {files.length ? "Ganti file" : "Pilih file"}
                <span className="text-[11px] font-normal text-slate-400">Gambar / PDF</span>
            </button>
            {files.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                    {files.map((f, i) => (
                        <span key={i} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white py-0.5 pl-2.5 pr-1 text-[11px] font-medium text-slate-600">
                            <span className="truncate max-w-[180px]">{f.name}</span>
                            <button type="button" onClick={() => onChange(files.filter((_, j) => j !== i))}
                                className="grid h-4 w-4 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-rose-500">
                                <HiOutlineXMark className="h-3 w-3" />
                            </button>
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
}

function Info({ label, children, full }) {
    return (
        <div className={full ? "col-span-2" : undefined}>
            <p className="text-[11px] text-slate-400 uppercase">{label}</p>
            <div className="font-semibold text-slate-700 break-words">{children || "—"}</div>
        </div>
    );
}

export default function DetailPengajuanIKM({ source, id, onClose, onChanged }) {
    const { meta, reloadMeta } = usePengajuanIkmMeta();
    const navigate = useNavigate();
    const [d, setD] = useState(null);
    const [err, setErr] = useState("");
    const [toast, setToast] = useState(null);
    const [mode, setMode] = useState(null); // 'approve' | 'pay' | 'complete' | 'reject'
    const [editing, setEditing] = useState(null); // 'data' | 'item' | 'payment' — edit oleh Finance / Admin / GA
    const [uploading, setUploading] = useState(false);

    const load = async () => {
        try { setD((await api(`/pengajuan-ikm/${source}/${id}`)).data); setErr(""); }
        catch (e) { setErr(e.message); }
    };
    useEffect(() => {
        let alive = true;
        api(`/pengajuan-ikm/${source}/${id}`)
            .then((r) => { if (alive) { setD(r.data); setErr(""); } })
            .catch((e) => { if (alive) setErr(e.message); });
        return () => { alive = false; };
    }, [source, id]);
    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => { document.body.style.overflow = prev; };
    }, []);

    const showToast = (type, msg) => { setToast({ type, msg }); setTimeout(() => setToast(null), 3500); };
    const done = async (msg) => { setMode(null); showToast("success", msg || "Tersimpan"); await load(); onChanged?.(); };
    const edited = async (msg) => { setEditing(null); showToast("success", msg || "Tersimpan"); await load(); onChanged?.(); };
    const editProps = { d, meta, onSaved: edited, onError: (m) => showToast("error", m) };

    // Lampiran: tambah / hapus (Finance / Admin, GA sebelum Finance, atau pengaju sebelum diproses)
    const addFiles = async (files) => {
        if (!files?.length) return;
        setUploading(true);
        try {
            const fd = new FormData();
            [...files].forEach((f) => fd.append("attachments", f));
            const r = await apiUpload(`/pengajuan-ikm/${d.pr_id}/attachments`, { method: "POST", body: fd });
            await edited(r?.message || "Lampiran ditambahkan");
        } catch (e) { showToast("error", e.message); } finally { setUploading(false); }
    };
    const removeFile = async (a) => {
        if (!window.confirm(`Hapus lampiran "${a.original_name || "file"}"?`)) return;
        try {
            await api(`/pengajuan-ikm/attachment/${a.attachment_id}`, { method: "DELETE" });
            await edited("Lampiran dihapus");
        } catch (e) { showToast("error", e.message); }
    };

    const remove = async () => {
        if (!window.confirm(`Hapus pengajuan ${d.pr_code}?`)) return;
        try { await api(`/pengajuan-ikm/${d.pr_id}`, { method: "DELETE" }); onChanged?.(); onClose(); }
        catch (e) { showToast("error", e.message); }
    };

    const reimb = d?.type === "reimburse";
    const qtyFinal = d ? Number(d.ga_qty ?? d.qty ?? 1) : 1;
    const total = d ? Number(d.estimasi_harga || 0) * (reimb ? 1 : qtyFinal) : 0;
    const steps = d?.source === "ikm" ? [
        d.requires_spv ? { l: `SPV · ${toTitleCase(d.spv_name) || "-"}`, by: d.approved_spv_name, at: d.approved_spv_at, note: d.spv_note } : null,
        d.requires_ga && !reimb ? { l: "General Affair", by: d.approved_ga_name, at: d.approved_ga_at, note: d.ga_note } : null,
        { l: "Finance", by: d.approved_finance_name, at: d.approved_finance_at, note: d.finance_note },
    ].filter(Boolean) : [];
    // Tahap yang belum selesai (ditampilkan di bawah riwayat sebagai "Menunggu")
    const st = Number(d?.status);
    const pending = d?.source === "ikm" && st !== 9 && st !== 7 ? [
        ...steps.filter((x) => !x.at).map((x) => x.l),
        st < 6 || d.step === "payment" ? (st === 6 ? "Pelunasan" : "Pembayaran") : null,
        !reimb ? "Upload Invoice" : null,
    ].filter(Boolean) : [];

    return createPortal(
        <div className="fixed inset-0 z-[9998] flex items-center justify-center p-4">
            <Toast toast={toast} />
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
            <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden border border-slate-200">
                {/* header */}
                <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 flex-shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg shrink-0",
                            reimb ? "bg-sky-100 text-sky-700" : "bg-blue-100 text-[#1D4F91]")}>
                            {reimb ? <HiOutlineCreditCard className="h-4 w-4" /> : <HiOutlineDocumentPlus className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-base font-bold text-slate-800 truncate">Detail {reimb ? "Reimburse" : "Pengajuan"}</h2>
                            <p className="text-[11px] text-slate-400 truncate">{d?.pr_code}</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 transition shrink-0">
                        <HiOutlineXMark className="h-4 w-4 text-slate-500" />
                    </button>
                </div>

                {!d ? (
                    <div className="flex items-center justify-center py-16">
                        {err ? <p className="text-sm text-rose-600 px-6">{err}</p>
                            : <div className="h-7 w-7 rounded-full border-2 border-[#1D4F91] border-t-transparent animate-spin" />}
                    </div>
                ) : (
                    <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5 bg-slate-50/40">
                        {/* status & meta */}
                        <div className="flex items-center gap-3 flex-wrap">
                            <StatusBadge row={d} />
                            <span className="text-xs text-slate-500">{reimb ? "Reimburse" : "Pengajuan"} · {tgl(d.tanggal_pengajuan)}</span>
                            {d.source === "alora" && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md border bg-emerald-50 text-emerald-700 border-emerald-200">Dari Pengajuan Alora</span>
                            )}
                            {d.source === "ikm" && !Number(d.requires_spv) && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md border bg-slate-50 text-slate-600 border-slate-200">Tanpa SPV</span>
                            )}
                            {d.source === "ikm" && !reimb && !Number(d.requires_ga) && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md border bg-sky-50 text-sky-700 border-sky-200">Tanpa Approval GA</span>
                            )}
                        </div>

                        {d.source === "alora" && (
                            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                                <span>Pengajuan ini dibuat di Pengajuan Alora (kategori PT Intersolusi) dan diproses di sana.</span>
                                <button onClick={() => navigate("/pengajuan-alora/list")} className="inline-flex shrink-0 items-center gap-1 font-semibold hover:underline">
                                    Buka <HiOutlineArrowTopRightOnSquare className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        )}
                        {Number(d.status) === 9 && d.rejection_reason && (
                            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                                <b>Ditolak{d.rejected_name ? ` oleh ${toTitleCase(d.rejected_name)}` : ""}:</b> {d.rejection_reason}
                            </div>
                        )}

                        {/* identitas */}
                        <div className="bg-white rounded-xl border border-slate-200/70 shadow-sm shadow-slate-200/50 p-4 text-sm space-y-2">
                            {d.can_edit_data && <EditToggle open={editing === "data"} label="Edit Data" onOpen={() => setEditing("data")} onClose={() => setEditing(null)} />}
                            {editing === "data" ? <EditDataForm {...editProps} /> : (
                            <div className="grid grid-cols-2 gap-3">
                                <Info label="Pengaju">{toTitleCase(d.employee_name)}</Info>
                                <Info label="Jabatan / Departemen">{d.position_name || d.department_name}</Info>
                                <Info label="Kategori">PT Intersolusi Karya Mandiri</Info>
                                <Info label="Rumah Sakit">
                                    {(d.hospitals || []).length ? (
                                        <div className="flex flex-wrap gap-1 mt-0.5">
                                            {d.hospitals.map((h) => (
                                                <span key={h.id} className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-[#1D4F91]">{h.hospital_name}</span>
                                            ))}
                                        </div>
                                    ) : (d.rumah_sakit || "Internal IKM")}
                                </Info>
                            </div>
                            )}
                        </div>

                        {/* barang */}
                        <div className="bg-white rounded-xl border border-slate-200/70 shadow-sm shadow-slate-200/50 p-4 space-y-3 text-sm">
                            {d.can_edit_item && <EditToggle open={editing === "item"} label={reimb ? "Edit Detail" : "Edit Barang"} onOpen={() => setEditing("item")} onClose={() => setEditing(null)} />}
                            {editing === "item" ? <EditItemForm {...editProps} /> : (<>
                            <div>
                                <p className="text-[11px] text-slate-400 uppercase">{reimb ? "Keperluan" : "Nama Barang"}</p>
                                <p className="font-bold text-slate-800">{toTitleCase(d.nama_barang)}</p>
                                {d.deskripsi && <p className="text-xs text-slate-500 mt-0.5 whitespace-pre-line">{d.deskripsi}</p>}
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                {!reimb && <Info label="Jumlah">{Number(d.qty)} {d.satuan || ""}{d.ga_qty != null && Number(d.ga_qty) !== Number(d.qty) ? ` → ${Number(d.ga_qty)} (GA)` : ""}</Info>}
                                {!reimb && <Info label="Merk">{d.ga_merk || d.merk}</Info>}
                                <Info label={reimb ? "Nominal" : "Estimasi Satuan"}>{rupiah(d.estimasi_harga)}</Info>
                                {!reimb && <Info label="Estimasi Total"><span className="text-[#1D4F91]">{rupiah(total)}</span></Info>}
                                {!reimb && <Info label="Vendor">{d.vendor_name || d.vendor || (d.approved_ga_at ? null : <span className="font-normal text-slate-400">Dipilih GA</span>)}</Info>}
                                {!reimb && d.link_title && <Info label="Sumber / Link">{d.link_title}</Info>}
                            </div>
                            {d.alasan_pembelian && <Info label="Alasan">{<span className="font-normal">{d.alasan_pembelian}</span>}</Info>}
                            {d.link_url && (
                                <Info label="Link">
                                    <a href={d.link_url} target="_blank" rel="noreferrer" className="text-[#1D4F91] underline break-all font-normal">{d.link_url}</a>
                                </Info>
                            )}
                            {reimb && (
                                <div className="border-t border-slate-100 pt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
                                    <Info label="Diterima">{d.receive_method === "tunai" ? "Tunai" : "Transfer"}</Info>
                                    {d.receive_method !== "tunai" && (<>
                                        <Info label="Bank">{d.bank_name}</Info>
                                        <Info label="No. Rekening">{d.nomor_rekening}</Info>
                                        <Info label="Atas Nama">{d.atas_nama}</Info>
                                    </>)}
                                </div>
                            )}
                            </>)}
                        </div>

                        {/* pembayaran */}
                        {(d.nominal_bayar || (d.payments || []).length > 0) && (
                            <div className="bg-white rounded-xl border border-slate-200/70 shadow-sm shadow-slate-200/50 p-4 space-y-3 text-sm">
                                <div className="flex items-center justify-between">
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Pembayaran</p>
                                    {d.can_edit_payment && (editing === "payment"
                                        ? <button onClick={() => setEditing(null)} className="text-xs text-slate-500 hover:text-slate-700 font-semibold hover:underline">Batal</button>
                                        : <button onClick={() => { reloadMeta(); setEditing("payment"); }} className="text-xs text-cyan-600 hover:text-cyan-700 font-semibold hover:underline">Edit Info</button>)}
                                </div>
                                {editing === "payment" && <EditPaymentForm {...editProps} />}
                                <div className={cn("grid grid-cols-2 sm:grid-cols-3 gap-3", editing === "payment" && "hidden")}>
                                    {!reimb && d.paid_qty != null && (
                                        <Info label="Qty Dibeli">{Number(d.paid_qty)} {d.satuan || ""}{Number(d.paid_qty) !== qtyFinal && <span className="block text-[10px] text-amber-600">{d.ga_qty != null ? "Disetujui" : "Diajukan"} {qtyFinal}</span>}</Info>
                                    )}
                                    <Info label="Metode">{d.payment_method === "kredit" ? "Kredit" : d.payment_method === "cash" ? "Cash" : "—"}</Info>
                                    <Info label="Total">{rupiah(d.nominal_bayar)}</Info>
                                    <Info label="Sudah Dibayar"><span className="text-emerald-700">{rupiah(d.paid_total)}</span></Info>
                                    {d.sisa_bayar > 0 && <Info label="Sisa"><span className="text-rose-600">{rupiah(d.sisa_bayar)}</span></Info>}
                                    {d.admin_fee ? <Info label="Biaya Admin">{rupiah(d.admin_fee)}</Info> : null}
                                    {d.jatuh_tempo && <Info label="Jatuh Tempo">{tgl(d.jatuh_tempo)}{d.termin_value ? ` · ${d.termin_value} ${d.termin_unit || ""}` : ""}</Info>}
                                </div>
                                {(d.classifications || []).length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                        {d.classifications.map((c) => (
                                            <span key={c.classification_id} className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-[#1D4F91]">
                                                {c.classification_name}{d.classifications.length > 1 && c.nominal ? ` · ${rupiah(c.nominal)}` : ""}
                                            </span>
                                        ))}
                                    </div>
                                )}
                                {(d.payments || []).map((p) => (
                                    <div key={p.payment_id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                                        <span className="text-slate-500">{tglJam(p.paid_at)} · {toTitleCase(p.paid_by_name)}</span>
                                        <span className="flex items-center gap-2 font-semibold text-slate-700">{rupiah(p.nominal_bayar)}
                                            {p.proof_path && <a href={assetUrl(p.proof_path)} target="_blank" rel="noreferrer" className="text-[#1D4F91] underline">bukti</a>}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* lampiran */}
                        {((d.attachments || []).length > 0 || d.can_manage_attachments) && (
                            <div className="bg-white rounded-xl border border-slate-200/70 shadow-sm shadow-slate-200/50 p-4">
                                <div className="mb-3 flex items-center justify-between">
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Lampiran ({(d.attachments || []).length})</p>
                                    {d.can_manage_attachments && (
                                        <label className={cn("cursor-pointer text-xs font-semibold text-cyan-600 hover:text-cyan-700 hover:underline", uploading && "pointer-events-none opacity-50")}>
                                            {uploading ? "Mengunggah..." : "+ Tambah Lampiran"}
                                            <input type="file" multiple accept="image/*,application/pdf" className="hidden"
                                                onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
                                        </label>
                                    )}
                                </div>
                                {(d.attachments || []).length === 0 && <p className="text-xs text-slate-400">Belum ada lampiran.</p>}
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                    {d.attachments.map((a) => {
                                        const src = a.file_url || assetUrl(a.file_path);
                                        const ext = getExt(a.original_name || a.file_path);
                                        return (
                                            <a key={`${a.kind}-${a.attachment_id}`} href={src} target="_blank" rel="noreferrer"
                                                className="group relative flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm hover:shadow-md transition">
                                                {d.can_manage_attachments && a.kind === "lampiran" && (
                                                    <button type="button" title="Hapus lampiran"
                                                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); removeFile(a); }}
                                                        className="absolute right-1.5 top-1.5 z-10 grid h-6 w-6 place-items-center rounded-full bg-white/90 text-rose-600 shadow ring-1 ring-rose-200 hover:bg-rose-50">
                                                        <HiOutlineXMark className="h-3.5 w-3.5" />
                                                    </button>
                                                )}
                                                <div className={cn("h-24 flex items-center justify-center overflow-hidden", isImageExt(ext) ? "bg-slate-100" : "bg-rose-50")}>
                                                    {isImageExt(ext)
                                                        ? <img src={src} alt="" className="h-full w-full object-cover transition group-hover:scale-105" />
                                                        : <HiOutlineDocumentText className={cn("h-8 w-8", isPdfExt(ext) ? "text-rose-500" : "text-slate-400")} />}
                                                </div>
                                                <div className="px-2.5 py-1.5 border-t border-slate-100">
                                                    <p className="text-[11px] font-medium text-slate-700 truncate">{a.original_name || a.file_path}</p>
                                                    <p className="text-[10px] text-slate-400">{ATT_LABEL[a.kind] || "Lampiran"}</p>
                                                </div>
                                            </a>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* aksi */}
                        {d.source === "ikm" && d.can_act && mode && (
                            <ActionPanel key={mode} d={d} meta={meta} mode={mode} onCancel={() => setMode(null)} onDone={done} />
                        )}

                        {/* alur persetujuan: riwayat yang sudah terjadi + tahap yang masih menunggu */}
                        {((d.logs || []).length > 0 || pending.length > 0) && (
                            <div className="bg-white rounded-xl border border-slate-200/70 shadow-sm shadow-slate-200/50 p-5">
                                <div className="mb-4 flex items-center justify-between">
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Alur Persetujuan</p>
                                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
                                        {(d.logs || []).length} langkah{pending.length ? ` · ${pending.length} menunggu` : ""}
                                    </span>
                                </div>
                                <ol className="relative">
                                    {[...(d.logs || []).map((l) => ({ type: "log", l })), ...pending.map((p, i) => ({ type: "pending", p, current: i === 0 }))]
                                        .map((it, idx, all) => {
                                            const last = idx === all.length - 1;
                                            const line = !last && <span className={cn("absolute left-[15px] top-9 bottom-0 w-px", it.type === "log" && all[idx + 1]?.type === "log" ? "bg-slate-200" : "border-l-2 border-dashed border-slate-200 w-0")} />;
                                            if (it.type === "pending") {
                                                return (
                                                    <li key={`p-${it.p}`} className={cn("relative flex gap-3", !last && "pb-5")}>
                                                        {line}
                                                        <span className={cn("relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-dashed",
                                                            it.current ? "border-amber-300 bg-amber-50 text-amber-500" : "border-slate-200 bg-white text-slate-300")}>
                                                            <HiOutlineClock className="h-4 w-4" />
                                                        </span>
                                                        <div className="min-w-0 flex-1 pt-1">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <p className={cn("text-sm font-semibold", it.current ? "text-slate-700" : "text-slate-400")}>{it.p}</p>
                                                                <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                                                    it.current ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-400")}>
                                                                    {it.current ? "Sedang menunggu" : "Belum"}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </li>
                                                );
                                            }
                                            const l = it.l;
                                            const a = String(l.action || "").toLowerCase();
                                            const tone = a.includes("tolak") || a.includes("reject") || a.includes("hapus") || a.includes("delete")
                                                ? { cls: "bg-rose-500 text-white ring-rose-100", Icon: HiOutlineXMark }
                                                : a.includes("bayar") || a.includes("paid") || a.includes("cicil")
                                                    ? { cls: "bg-cyan-500 text-white ring-cyan-100", Icon: HiOutlineBanknotes }
                                                    : a.includes("ubah") || a.includes("edit") || a.includes("update")
                                                        ? { cls: "bg-slate-400 text-white ring-slate-100", Icon: HiOutlinePencilSquare }
                                                        : a.includes("invoice") || a.includes("selesai") || a.includes("complete")
                                                            ? { cls: "bg-emerald-600 text-white ring-emerald-100", Icon: HiOutlineDocumentArrowUp }
                                                            : a.includes("buat") || a.includes("ajukan") || a.includes("create")
                                                                ? { cls: "bg-[#1D4F91] text-white ring-blue-100", Icon: HiOutlinePaperAirplane }
                                                                : { cls: "bg-emerald-500 text-white ring-emerald-100", Icon: HiOutlineCheck };
                                            return (
                                                <li key={l.log_id} className={cn("relative flex gap-3", !last && "pb-5")}>
                                                    {line}
                                                    <span className={cn("relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-4", tone.cls)}>
                                                        <tone.Icon className="h-4 w-4" />
                                                    </span>
                                                    <div className="min-w-0 flex-1 pt-0.5">
                                                        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                                                            <p className="text-sm font-semibold text-slate-800">{logLabel(l.action)}</p>
                                                            <p className="text-[11px] tabular-nums text-slate-400">{tglJam(l.logged_at)}</p>
                                                        </div>
                                                        <p className="text-xs text-slate-500">oleh <span className="font-medium text-slate-600">{toTitleCase(l.by_name) || "—"}</span></p>
                                                        {l.note && (
                                                            <p className="mt-1.5 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600 ring-1 ring-slate-100">{l.note}</p>
                                                        )}
                                                    </div>
                                                </li>
                                            );
                                        })}
                                </ol>
                            </div>
                        )}
                    </div>
                )}

                {d?.source === "ikm" && !mode && (d.can_act || d.can_edit || d.can_delete) && (
                    <div className="border-t border-slate-200 px-6 py-4 flex flex-wrap justify-end gap-2 flex-shrink-0 bg-white">
                        {d.can_delete && (
                            <button onClick={remove} className="mr-auto flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 transition">
                                <HiOutlineTrash className="h-4 w-4" /> Hapus
                            </button>
                        )}
                        {d.can_edit && (
                            <button onClick={() => navigate(`/pengajuan-ikm/form?edit=${d.pr_id}`)}
                                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition">
                                <HiOutlinePencilSquare className="h-4 w-4" /> {Number(d.status) === 9 ? "Perbaiki & Ajukan Ulang" : "Edit"}
                            </button>
                        )}
                        {d.can_act && d.can_reject && (
                            <button onClick={() => setMode("reject")} className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-5 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 transition">
                                <HiOutlineNoSymbol className="h-4 w-4" /> Tolak
                            </button>
                        )}
                        {d.can_act && ["spv", "ga", "finance"].includes(d.step) && (
                            <button onClick={() => setMode("approve")} className="flex items-center gap-1.5 rounded-xl bg-[#1D4F91] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#173F74] transition">
                                <HiOutlineCheck className="h-4 w-4" /> {{ spv: "Setujui (SPV)", ga: "Setujui (GA)", finance: "Setujui (Finance)" }[d.step]}
                            </button>
                        )}
                        {d.can_act && d.step === "payment" && (
                            <button onClick={() => { reloadMeta(); setMode("pay"); }} className="flex items-center gap-1.5 rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-cyan-700 transition">
                                <HiOutlineBanknotes className="h-4 w-4" /> {Number(d.status) === 5 ? "Proses Pembayaran" : "Bayar Cicilan"}
                            </button>
                        )}
                        {d.can_act && d.step === "invoice" && (
                            <button onClick={() => setMode("complete")} className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition">
                                <HiOutlineDocumentArrowUp className="h-4 w-4" /> Upload Invoice
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>,
        document.body,
    );
}
