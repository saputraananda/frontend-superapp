import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
    HiOutlineArrowLeft, HiOutlineDocumentPlus, HiOutlineCreditCard, HiOutlineDocumentText,
    HiOutlineXMark, HiOutlineEye, HiOutlineCloudArrowUp, HiOutlineLockClosed,
} from "react-icons/hi2";
import { api, apiUpload, assetUrl } from "../../../lib/api";
import {
    cn, rupiah, toTitleCase, formatRupiahInput, stripRupiah, getExt, isImageExt, isPdfExt,
    CARD_CLS, INPUT_CLS, LABEL_CLS, BTN_PRIMARY,
} from "../utils/format";
import { todayStr } from "../utils/date";
import { usePengajuanIkmMeta } from "../utils/metaContext";
import MultiSelectDropdown from "../components/MultiSelectDropdown";
import Toast from "../components/Toast";
import NameSuggestInput from "../../../components/NameSuggestInput";

const EMPTY = {
    type: "pengajuan", tanggal_pengajuan: todayStr(), hospital_ids: [],
    nama_barang: "", deskripsi: "", merk: "", qty: "1", satuan_id: "", estimasi_str: "", alasan_pembelian: "",
    link_title: "", link_url: "",
    requires_spv: "0", spv_employee_id: "", position_id: "",
    bank_id: "", nomor_rekening: "", atas_nama: "", receive_method: "transfer",
};

const formatBytes = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`);


function Thumb({ name, src, kind, ext, badge, sub, onOpen, onRemove }) {
    const previewable = kind === "image" || kind === "pdf";
    return (
        <div className={cn("group relative flex flex-col rounded-xl border bg-white overflow-hidden shadow-sm",
            badge ? "border-blue-200 shadow-blue-200/40" : "border-slate-200 shadow-slate-200/60")}>
            <button type="button" onClick={() => previewable && onOpen()} disabled={!previewable}
                className={cn("relative h-28 w-full flex items-center justify-center overflow-hidden",
                    kind === "image" ? "bg-slate-100" : kind === "pdf" ? "bg-rose-50" : "bg-slate-50",
                    previewable ? "cursor-pointer" : "cursor-default")}>
                {kind === "image" ? (
                    <img src={src} alt={name} className="h-full w-full object-cover transition group-hover:scale-105" />
                ) : (
                    <div className="flex flex-col items-center gap-1.5">
                        <HiOutlineDocumentText className={cn("h-9 w-9", kind === "pdf" ? "text-rose-500" : "text-slate-400")} />
                        <span className={cn("text-[10px] font-bold uppercase", kind === "pdf" ? "text-rose-600" : "text-slate-500")}>{kind === "pdf" ? "PDF" : ext || "FILE"}</span>
                    </div>
                )}
                {previewable && (
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition flex items-center justify-center">
                        <HiOutlineEye className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition" />
                    </div>
                )}
                {badge && <span className="absolute top-1.5 left-1.5 rounded-full bg-[#1D4F91] text-white text-[9px] font-bold px-1.5 py-0.5">BARU</span>}
            </button>
            <div className="flex items-center justify-between gap-1 px-2.5 py-2 border-t border-slate-100 bg-white">
                <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium text-slate-700 truncate" title={name}>{name}</p>
                    {sub && <p className="text-[10px] text-slate-400">{sub}</p>}
                </div>
                <button type="button" onClick={onRemove} className="rounded-md p-1 text-rose-500 hover:bg-rose-50 transition shrink-0" title="Hapus">
                    <HiOutlineXMark className="h-3.5 w-3.5" />
                </button>
            </div>
        </div>
    );
}

export default function FormPengajuanIKM() {
    const { meta } = usePengajuanIkmMeta();
    const navigate = useNavigate();
    const [sp] = useSearchParams();
    const editId = sp.get("edit");
    const fromAlora = sp.get("from") === "alora";
    const [form, setForm] = useState({ ...EMPTY, type: sp.get("type") === "reimburse" ? "reimburse" : "pengajuan" });
    const [prefilled, setPrefilled] = useState(false);
    const [files, setFiles] = useState([]);
    const [existing, setExisting] = useState([]);
    const [saving, setSaving] = useState(false);
    const [loadingEdit, setLoadingEdit] = useState(!!editId);
    const [toast, setToast] = useState(null);
    const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));
    const showToast = (type, msg) => { setToast({ type, msg }); setTimeout(() => setToast(null), 3500); };

    // Rekening default dari data karyawan (form baru)
    if (meta?.me && !editId && !prefilled) {
        setPrefilled(true);
        setForm((p) => ({
            ...p,
            bank_id: p.bank_id || meta.me.bank_id || "",
            nomor_rekening: p.nomor_rekening || meta.me.bank_account_number || "",
            atas_nama: p.atas_nama || toTitleCase(meta.me.full_name || ""),
            // Jabatan default = posisi karyawan sendiri (IKM → posisi IKM, management Alora → posisi WAI)
            position_id: p.position_id || ((meta.positions || []).some((x) => Number(x.position_id) === Number(meta.me.position_id))
                ? String(meta.me.position_id) : ""),
        }));
    }

    useEffect(() => {
        if (!editId) return undefined;
        let alive = true;
        api(`/pengajuan-ikm/ikm/${editId}`).then((r) => {
            if (!alive) return;
            const d = r.data;
            if (!d.can_edit) { setToast({ type: "error", msg: "Pengajuan ini sudah diproses, tidak bisa diubah lagi." }); setLoadingEdit(false); return; }
            setForm({
                type: d.type, tanggal_pengajuan: String(d.tanggal_pengajuan).slice(0, 10),
                hospital_ids: (d.hospitals || []).map((h) => String(h.id)),
                nama_barang: d.nama_barang || "", deskripsi: d.deskripsi || "", merk: d.merk || "",
                qty: String(Number(d.qty) || 1), satuan_id: d.satuan_id || "",
                estimasi_str: formatRupiahInput(Math.round(Number(d.estimasi_harga) || 0)),
                alasan_pembelian: d.alasan_pembelian || "", link_title: d.link_title || "", link_url: d.link_url || "",
                requires_spv: Number(d.requires_spv) ? "1" : "0", spv_employee_id: d.spv_employee_id || "",
                position_id: d.position_id ? String(d.position_id) : "",
                bank_id: d.bank_id || "", nomor_rekening: d.nomor_rekening || "", atas_nama: d.atas_nama || "",
                receive_method: d.receive_method === "tunai" ? "tunai" : "transfer",
            });
            setExisting((d.attachments || []).filter((a) => a.kind === "lampiran"));
            setLoadingEdit(false);
        }).catch((e) => { if (alive) { setToast({ type: "error", msg: e.message }); setLoadingEdit(false); } });
        return () => { alive = false; };
    }, [editId]);

    const previews = useMemo(() => files.map((f) => {
        const ext = getExt(f.name);
        return { file: f, ext, url: URL.createObjectURL(f), kind: isImageExt(ext) ? "image" : isPdfExt(ext) ? "pdf" : "other" };
    }), [files]);
    useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews]);

    const onFileChange = (e) => {
        const incoming = Array.from(e.target.files || []);
        const ok = [];
        for (const f of incoming) {
            if (f.size > 10 * 1024 * 1024) { showToast("error", `${f.name} > 10MB`); continue; }
            ok.push(f);
        }
        setFiles((fs) => [...fs, ...ok].slice(0, 10));
        e.target.value = "";
    };
    const removeExisting = async (a) => {
        if (!window.confirm("Hapus lampiran ini?")) return;
        try {
            await api(`/pengajuan-ikm/attachment/${a.attachment_id}`, { method: "DELETE" });
            setExisting((x) => x.filter((y) => y.attachment_id !== a.attachment_id));
            showToast("success", "Lampiran dihapus");
        } catch (err) { showToast("error", err.message); }
    };

    const reimb = form.type === "reimburse";
    const harga = Number(stripRupiah(form.estimasi_str)) || 0;
    const qty = Number(form.qty) || 0;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.nama_barang.trim()) return showToast("error", reimb ? "Keperluan wajib diisi" : "Nama barang wajib diisi");
        if (!harga) return showToast("error", reimb ? "Nominal wajib diisi" : "Estimasi harga wajib diisi");
        if (!form.position_id) return showToast("error", "Pilih jabatan");
        if (!meta.me.roles?.isSpvLevel && form.requires_spv === "1" && !form.spv_employee_id) return showToast("error", "Pilih SPV yang akan menyetujui");
        const tunai = reimb && form.receive_method === "tunai";
        if (reimb && !tunai && (!form.bank_id || !form.nomor_rekening || !form.atas_nama.trim())) return showToast("error", "Rekening tujuan reimburse wajib diisi");

        const fd = new FormData();
        fd.append("type", form.type);
        fd.append("tanggal_pengajuan", form.tanggal_pengajuan);
        fd.append("hospital_ids", JSON.stringify(form.hospital_ids));
        fd.append("nama_barang", form.nama_barang.trim());
        fd.append("deskripsi", form.deskripsi || "");
        fd.append("merk", reimb ? "" : form.merk || "");
        fd.append("qty", reimb ? 1 : form.qty || 1);
        fd.append("satuan_id", reimb ? "" : form.satuan_id || "");
        fd.append("estimasi_harga", String(harga));
        fd.append("alasan_pembelian", form.alasan_pembelian || "");
        fd.append("link_title", reimb ? "" : form.link_title || "");
        fd.append("link_url", form.link_url || "");
        fd.append("position_id", form.position_id);
        const spvOn = !meta.me.roles?.isSpvLevel && form.requires_spv === "1";
        fd.append("requires_spv", spvOn ? "1" : "0");
        fd.append("spv_employee_id", spvOn ? form.spv_employee_id : "");
        fd.append("requires_ga", reimb || meta.me.roles?.ga ? "0" : "1"); // Pengajuan wajib GA (kecuali pengaju GA), reimburse langsung Finance
        if (reimb) {
            fd.append("receive_method", tunai ? "tunai" : "transfer");
        }
        if (reimb && !tunai) {
            fd.append("bank_id", form.bank_id);
            fd.append("nomor_rekening", form.nomor_rekening);
            fd.append("atas_nama", form.atas_nama.trim());
        }
        files.forEach((f) => fd.append("attachments", f));

        setSaving(true);
        try {
            await apiUpload(editId ? `/pengajuan-ikm/${editId}` : "/pengajuan-ikm", { method: editId ? "PUT" : "POST", body: fd });
            showToast("success", editId ? "Pengajuan berhasil diperbarui" : "Pengajuan berhasil dibuat");
            setTimeout(() => navigate("/pengajuan-ikm/list?tab=me"), 600);
        } catch (err) {
            showToast("error", err.message || "Gagal menyimpan");
        } finally {
            setSaving(false);
        }
    };

    if (!meta || loadingEdit) {
        return (
            <div className="flex items-center justify-center py-24">
                <div className="h-7 w-7 rounded-full border-2 border-[#1D4F91] border-t-transparent animate-spin" />
            </div>
        );
    }

    const isSpv = !!meta.me.roles?.isSpvLevel;
    const spvOn = !isSpv && form.requires_spv === "1";
    const spvName = toTitleCase((meta.spvs || []).find((x) => String(x.employee_id) === String(form.spv_employee_id))?.full_name || "");
    const isGA = !!meta.me.roles?.ga;   // pengaju GA tidak meng-ACC dirinya sendiri
    const flow = [spvOn && (spvName ? `SPV · ${spvName}` : "SPV"), !reimb && !isGA && "GA", "Finance", "Bayar", !reimb && "Invoice", "Selesai"].filter(Boolean);

    return (
        <div className="p-6 space-y-5">
            <Toast toast={toast} />

            {/* Header */}
            <div className="flex items-center gap-3">
                <button onClick={() => navigate(-1)} className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-50 transition">
                    <HiOutlineArrowLeft className="h-5 w-5" />
                </button>
                <div>
                    <h1 className="text-lg font-bold text-slate-800">
                        {editId ? (reimb ? "Edit Reimburse" : "Edit Pengajuan") : (reimb ? "Buat Reimburse Baru" : "Buat Pengajuan Baru")}
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                        {reimb ? "Lengkapi data berikut untuk mengajukan penggantian biaya operasional IKM" : "Lengkapi data berikut untuk mengajukan kebutuhan IKM"}
                    </p>
                </div>
            </div>

            {fromAlora && !editId && (
                <div className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-[#1D4F91]">
                    <p className="font-semibold">Dialihkan dari Pengajuan Alora</p>
                    <p className="mt-0.5 text-slate-600">Kategori yang dipilih hanya PT Intersolusi Karya Mandiri (IKM), jadi pengajuan ini mengikuti alur IKM
                        (SPV IKM opsional → GA IKM untuk pengajuan barang → Finance IKM). Setelah diajukan, pantau di menu Pengajuan IKM.</p>
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
                {/* Tipe */}
                {!editId && (
                    <div className="grid grid-cols-2 gap-3">
                        {[
                            { k: "pengajuan", Icon: HiOutlineDocumentPlus, t: "Pengajuan", d: "Pengadaan barang / jasa", on: "border-[#1D4F91] bg-blue-50/50", ic: "bg-[#1D4F91] text-white" },
                            { k: "reimburse", Icon: HiOutlineCreditCard, t: "Reimburse", d: "Penggantian biaya operasional", on: "border-sky-500 bg-sky-50/50", ic: "bg-sky-600 text-white" },
                        ].map(({ k, Icon, t, d, on, ic }) => (
                            <button key={k} type="button" onClick={() => set("type", k)}
                                className={cn("flex items-center gap-3 rounded-2xl border-2 px-5 py-4 text-left transition",
                                    form.type === k ? on : "border-slate-200 bg-white hover:border-slate-300")}>
                                <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", form.type === k ? ic : "bg-slate-100 text-slate-500")}>
                                    <Icon className="h-5 w-5" />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-slate-800">{t}</p>
                                    <p className="text-xs text-slate-500">{d}</p>
                                </div>
                            </button>
                        ))}
                    </div>
                )}

                {/* Identitas */}
                <div className={cn(CARD_CLS, "p-5 space-y-4")}>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Identitas Pengaju</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label className={LABEL_CLS}>Nama</label>
                            <input className={cn(INPUT_CLS, "bg-slate-50")} value={toTitleCase(meta.me.full_name) || ""} readOnly />
                        </div>
                        <div>
                            <label className={LABEL_CLS}>Jabatan <span className="text-rose-500">*</span></label>
                            <select className={INPUT_CLS} value={form.position_id} onChange={(e) => set("position_id", e.target.value)}>
                                <option value="">— Pilih jabatan —</option>
                                {(meta.positions || []).map((x) => <option key={x.position_id} value={x.position_id}>{x.position_name}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className={LABEL_CLS}>Tanggal Pengajuan</label>
                            <input type="date" className={INPUT_CLS} value={form.tanggal_pengajuan} onChange={(e) => set("tanggal_pengajuan", e.target.value)} />
                        </div>
                    </div>
                </div>

                {/* Kategori */}
                <div className={cn(CARD_CLS, "p-5 space-y-4")}>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Kategori</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className={LABEL_CLS}>Kategori Pengajuan</label>
                            <div aria-disabled="true" title="Kategori terkunci untuk Pengajuan IKM"
                                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2.5 text-sm font-semibold text-slate-600 cursor-not-allowed select-none">
                                <span className="truncate">PT Intersolusi Karya Mandiri (IKM)</span>
                                <HiOutlineLockClosed className="h-4 w-4 shrink-0 text-slate-400" />
                            </div>
                        </div>
                        <div>
                            <label className={LABEL_CLS}>Rumah Sakit <span className="normal-case font-normal text-slate-400">(opsional)</span></label>
                            <MultiSelectDropdown
                                options={(meta.hospitals || []).map((h) => ({ value: String(h.id), label: h.hospital_name }))}
                                value={form.hospital_ids} onChange={(v) => set("hospital_ids", v)}
                                placeholder="— Internal IKM (tanpa rumah sakit) —" searchPlaceholder="Cari rumah sakit..." />
                        </div>
                    </div>
                </div>

                {/* Persetujuan */}
                <div className={cn(CARD_CLS, "p-5 space-y-4")}>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Alur Persetujuan</p>

                    {/* SPV: satu saklar + pilihan nama */}
                    {isSpv ? (
                        <p className="text-xs text-slate-500">Anda Supervisor — tahap SPV dilewati.</p>
                    ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                            <label className="flex items-center gap-3 cursor-pointer select-none">
                                <button type="button" role="switch" aria-checked={spvOn}
                                    onClick={() => setForm((p) => ({ ...p, requires_spv: spvOn ? "0" : "1", spv_employee_id: spvOn ? "" : p.spv_employee_id }))}
                                    className={cn("relative h-6 w-11 shrink-0 rounded-full transition", spvOn ? "bg-[#1D4F91]" : "bg-slate-300")}>
                                    <span className={cn("absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition", spvOn && "translate-x-5")} />
                                </button>
                                <span className="text-sm font-semibold text-slate-700">Perlu approval SPV</span>
                            </label>
                            {spvOn && (
                                <select className={cn(INPUT_CLS, "sm:ml-auto sm:max-w-xs")} value={form.spv_employee_id} onChange={(e) => set("spv_employee_id", e.target.value)}>
                                    <option value="">— Pilih SPV IKM —</option>
                                    {(meta.spvs || []).map((s) => (
                                        <option key={s.employee_id} value={s.employee_id}>{toTitleCase(s.full_name)}</option>
                                    ))}
                                </select>
                            )}
                        </div>
                    )}

                    {isGA && !reimb && <p className="text-xs text-slate-500">Anda General Affair — tahap GA dilewati, langsung ke Finance.</p>}

                    {/* Langkah alur */}
                    <ol className="flex flex-wrap items-center gap-y-2 rounded-xl bg-slate-50 px-4 py-3">
                        {flow.map((f, i) => (
                            <li key={f} className="flex items-center">
                                <span className="flex items-center gap-1.5">
                                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#1D4F91] text-[10px] font-bold text-white">{i + 1}</span>
                                    <span className="text-xs font-semibold text-slate-700">{f}</span>
                                </span>
                                {i < flow.length - 1 && <span className="mx-2 h-px w-5 bg-slate-300" />}
                            </li>
                        ))}
                    </ol>
                </div>

                {/* Detail */}
                <div className={cn(CARD_CLS, "p-5 space-y-4")}>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Detail {reimb ? "Reimburse" : "Pengajuan"}</p>
                    <div>
                        <label className={LABEL_CLS}>{reimb ? "Keperluan" : "Nama Barang"} <span className="text-rose-500">*</span></label>
                        <NameSuggestInput endpoint="/pengajuan-ikm/name-suggestions" type={reimb ? "reimburse" : "pengajuan"}
                            className={INPUT_CLS} value={form.nama_barang} maxLength={200} style={{ textTransform: "capitalize" }}
                            onChange={(v) => set("nama_barang", v)}
                            placeholder={reimb ? "Contoh: Bensin ke RS Atma Jaya" : "Contoh: Timbangan Digital 150 kg"} />
                    </div>
                    <div>
                        <label className={LABEL_CLS}>Deskripsi Lengkap</label>
                        <textarea rows={3} className={cn(INPUT_CLS, "resize-none")} value={form.deskripsi}
                            onChange={(e) => set("deskripsi", e.target.value)} placeholder="Spesifikasi, ukuran, warna, dsb." />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {!reimb && (
                            <div>
                                <label className={LABEL_CLS}>Merk / Brand</label>
                                <input className={INPUT_CLS} value={form.merk} maxLength={120} style={{ textTransform: "capitalize" }}
                                    onChange={(e) => set("merk", e.target.value)} placeholder="Contoh: Camry, Krisbow" />
                            </div>
                        )}
                        <div>
                            <label className={LABEL_CLS}>{reimb ? "Nominal (Rp)" : "Estimasi Harga Satuan (Rp)"} <span className="text-rose-500">*</span></label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">Rp</span>
                                <input className={cn(INPUT_CLS, "pl-9 tabular-nums")} value={form.estimasi_str} inputMode="numeric"
                                    onChange={(e) => set("estimasi_str", formatRupiahInput(e.target.value))} placeholder="0" />
                            </div>
                            {!reimb && harga > 0 && qty > 1 && (
                                <p className="text-[11px] text-[#1D4F91] font-semibold mt-1">
                                    Estimasi Total: {rupiah(harga * qty)} <span className="text-slate-400 font-normal">({qty} × {rupiah(harga)})</span>
                                </p>
                            )}
                        </div>
                    </div>
                    {!reimb && (
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className={LABEL_CLS}>Jumlah / Qty</label>
                                <input type="number" min={0.01} step="0.01" className={INPUT_CLS} value={form.qty} onChange={(e) => set("qty", e.target.value)} />
                            </div>
                            <div>
                                <label className={LABEL_CLS}>Satuan</label>
                                <select className={INPUT_CLS} value={form.satuan_id} onChange={(e) => set("satuan_id", e.target.value)}>
                                    <option value="">— Pilih satuan —</option>
                                    {(meta.satuan || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                                </select>
                            </div>
                        </div>
                    )}
                    <div>
                        <label className={LABEL_CLS}>{reimb ? "Alasan" : "Alasan Pembelian"}</label>
                        <textarea rows={3} className={cn(INPUT_CLS, "resize-none")} value={form.alasan_pembelian}
                            onChange={(e) => set("alasan_pembelian", e.target.value)} placeholder="Tuliskan alasan kebutuhan ini..." />
                    </div>
                    {!reimb && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className={LABEL_CLS}>Judul Link / Sumber (opsional)</label>
                                <input className={INPUT_CLS} value={form.link_title} maxLength={150}
                                    onChange={(e) => set("link_title", e.target.value)} placeholder="Contoh: Shopee, Tokopedia, Astro" />
                            </div>
                            <div>
                                <label className={LABEL_CLS}>URL Link (opsional)</label>
                                <input className={INPUT_CLS} value={form.link_url} maxLength={500}
                                    onChange={(e) => set("link_url", e.target.value)} placeholder="https://..." />
                            </div>
                        </div>
                    )}

                    {/* Lampiran */}
                    <div>
                        <label className={LABEL_CLS}>Lampiran (max 10 MB / file, gambar atau PDF)</label>
                        {existing.length > 0 && (
                            <div className="mb-3">
                                <p className="text-[11px] font-semibold text-slate-500 uppercase mb-2">Lampiran tersimpan ({existing.length})</p>
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                                    {existing.map((a) => {
                                        const ext = getExt(a.original_name || a.file_path);
                                        const src = a.file_url || assetUrl(a.file_path);
                                        return (
                                            <Thumb key={a.attachment_id} name={a.original_name || a.file_path} src={src} ext={ext}
                                                kind={isImageExt(ext) ? "image" : isPdfExt(ext) ? "pdf" : "other"}
                                                onOpen={() => window.open(src, "_blank", "noopener")} onRemove={() => removeExisting(a)} />
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                        <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/40 px-5 py-8 cursor-pointer hover:border-blue-300 hover:bg-blue-50/30 transition">
                            <HiOutlineCloudArrowUp className="h-7 w-7 text-slate-400" />
                            <p className="text-sm font-semibold text-slate-600">Klik untuk upload</p>
                            <p className="text-[11px] text-slate-400">PNG, JPG, PDF — max 10 MB per file</p>
                            <input type="file" multiple accept=".jpg,.jpeg,.png,.webp,.pdf" className="hidden" onChange={onFileChange} />
                        </label>
                        {previews.length > 0 && (
                            <div className="mt-3">
                                <p className="text-[11px] font-semibold text-[#1D4F91] uppercase mb-2">Akan diupload ({previews.length})</p>
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                                    {previews.map((p, i) => (
                                        <Thumb key={i} name={p.file.name} src={p.url} ext={p.ext} kind={p.kind} badge sub={formatBytes(p.file.size)}
                                            onOpen={() => window.open(p.url, "_blank", "noopener")}
                                            onRemove={() => setFiles((fs) => fs.filter((_, j) => j !== i))} />
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Detail reimburse */}
                {reimb && (
                    <div className="bg-white rounded-2xl border border-sky-200/80 shadow-lg shadow-sky-200/40 p-5 space-y-4">
                        <div className="flex items-center justify-between">
                            <p className="text-xs font-bold text-sky-700 uppercase tracking-widest">Penerimaan Dana</p>
                            {form.receive_method !== "tunai" && <span className="text-[10px] text-slate-400 italic">Terisi dari data karyawan, bisa diubah</span>}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            {[["transfer", "Transfer"], ["tunai", "Tunai"]].map(([v, l]) => (
                                <button key={v} type="button" onClick={() => set("receive_method", v)}
                                    className={cn("flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm font-semibold transition",
                                        form.receive_method === v ? "border-[#1D4F91] bg-blue-50 text-[#1D4F91]" : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100")}>
                                    <span className={cn("grid h-4 w-4 place-items-center rounded-full border-2", form.receive_method === v ? "border-[#1D4F91]" : "border-slate-300")}>
                                        {form.receive_method === v && <span className="h-2 w-2 rounded-full bg-[#1D4F91]" />}
                                    </span>
                                    {l}
                                </button>
                            ))}
                        </div>
                        {form.receive_method !== "tunai" && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className={LABEL_CLS}>Nama Bank <span className="text-rose-500">*</span></label>
                                <select className={INPUT_CLS} value={form.bank_id} onChange={(e) => set("bank_id", e.target.value)}>
                                    <option value="">— Pilih bank —</option>
                                    {(meta.banks || []).map((b) => <option key={b.bank_id} value={b.bank_id}>{b.bank_name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className={LABEL_CLS}>Nomor Rekening <span className="text-rose-500">*</span></label>
                                <input className={cn(INPUT_CLS, "tabular-nums")} value={form.nomor_rekening} inputMode="numeric"
                                    onChange={(e) => set("nomor_rekening", e.target.value.replace(/\D/g, ""))} placeholder="Nomor rekening" />
                            </div>
                            <div className="sm:col-span-2">
                                <label className={LABEL_CLS}>Atas Nama <span className="text-rose-500">*</span></label>
                                <input className={INPUT_CLS} value={form.atas_nama} maxLength={200}
                                    onChange={(e) => set("atas_nama", toTitleCase(e.target.value))} placeholder="Nama pemilik rekening" />
                            </div>
                        </div>
                        )}
                    </div>
                )}

                {/* Action bar */}
                <div className="flex justify-end gap-3 sticky bottom-0 bg-slate-100/80 -mx-6 px-6 py-3 backdrop-blur">
                    <button type="button" onClick={() => navigate(-1)}
                        className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition">
                        Batal
                    </button>
                    <button type="submit" disabled={saving} className={cn(BTN_PRIMARY, "px-6 py-2.5 text-sm font-semibold disabled:opacity-50")}>
                        {saving ? "Menyimpan..." : editId ? "Simpan & Ajukan Ulang" : "Ajukan"}
                    </button>
                </div>
            </form>
        </div>
    );
}
