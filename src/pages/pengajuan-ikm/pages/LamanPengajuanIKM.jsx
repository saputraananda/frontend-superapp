import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
    HiOutlinePlus, HiOutlineMagnifyingGlass, HiOutlineUser, HiOutlineInboxArrowDown, HiOutlineGlobeAlt,
    HiOutlineCreditCard, HiOutlineDocumentPlus, HiOutlineEye, HiOutlinePencilSquare, HiOutlineTrash,
    HiOutlineClipboardDocumentList, HiOutlineChevronLeft, HiOutlineChevronRight, HiOutlineDocumentText,
    HiOutlineReceiptRefund,
} from "react-icons/hi2";
import { api } from "../../../lib/api";
import { rupiah, tgl, cn, toTitleCase, FILTER_CLS, CARD_CLS, BTN_PRIMARY, docKinds, DOC_LABEL } from "../utils/format";
import { dateRange, currentMonthKey, todayStr } from "../utils/date";
import { usePengajuanIkmMeta } from "../utils/metaContext";
import StatusBadge from "../components/StatusBadge";
import DateFilter from "../components/DateFilter";
import Toast from "../components/Toast";
import DetailPengajuanIKM from "../components/DetailPengajuanIKM";
import DokumenPengajuanIKM from "../components/DokumenPengajuanIKM";

const STATUS_OPTIONS = [
    [1, "Menunggu Persetujuan"], [2, "Disetujui SPV"], [4, "Disetujui GA"],
    [5, "Menunggu Pembayaran"], [6, "Terbayar / Cicilan"], [7, "Selesai"], [9, "Ditolak"],
];

const MODE_LABEL = {
    me: { title: "Pengajuan Saya", desc: "Riwayat & progress pengajuan saya" },
    approval: { title: "Perlu Diproses", desc: "Pengajuan yang menunggu tindakan Anda" },
    all: { title: "Semua Pengajuan", desc: "Seluruh pengajuan IKM, termasuk dari Pengajuan Alora" },
};

export default function LamanPengajuanIKM() {
    const { meta } = usePengajuanIkmMeta();
    const navigate = useNavigate();
    const [sp, setSp] = useSearchParams();
    const viewAll = !!meta?.me?.roles?.viewAll;
    const deptScope = !!meta?.me?.roles?.deptScope;   // management Alora: pengajuan departemennya
    const mode = sp.get("tab") || "me";
    const setMode = (m) => setSp({ tab: m });

    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [filterStatus, setFilterStatus] = useState(sp.get("status") || "");
    const [filterType, setFilterType] = useState("");
    const [filterSource, setFilterSource] = useState("");
    const [dateF, setDateF] = useState({ mode: sp.get("status") ? "all" : "month", month: currentMonthKey(), from: todayStr(), to: todayStr(), single: todayStr() });
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [rows, setRows] = useState([]);
    const [approvalCount, setApprovalCount] = useState(0);
    const [loadedKey, setLoadedKey] = useState(null);
    const [tick, setTick] = useState(0);
    const [toast, setToast] = useState(null);
    const [detail, setDetail] = useState(null);
    const [doc, setDoc] = useState(null); // { kind, id }

    const showToast = (type, msg) => { setToast({ type, msg }); setTimeout(() => setToast(null), 3500); };

    useEffect(() => {
        const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 400);
        return () => clearTimeout(t);
    }, [searchInput]);

    const range = dateRange(dateF);
    const query = new URLSearchParams(Object.entries({
        tab: mode, q: search, status: filterStatus, type: filterType, source: filterSource, from: range.from, to: range.to,
    }).filter(([, v]) => v)).toString();
    const loading = loadedKey !== `${query}#${tick}`;

    useEffect(() => {
        let alive = true;
        const k = `${query}#${tick}`;
        api(`/pengajuan-ikm/list?${query}`)
            .then((r) => { if (alive) { setRows(r.data || []); setLoadedKey(k); } })
            .catch((e) => {
                if (!alive) return;
                setLoadedKey(k);
                setToast({ type: "error", msg: e.message || "Gagal memuat data" });
                setTimeout(() => setToast(null), 3500);
            });
        return () => { alive = false; };
    }, [query, tick]);

    // Badge jumlah "Perlu Diproses"
    useEffect(() => {
        let alive = true;
        api("/pengajuan-ikm/list?tab=approval")
            .then((r) => { if (alive) setApprovalCount((r.data || []).length); })
            .catch(() => {});
        return () => { alive = false; };
    }, [tick, mode]);

    const reload = () => setTick((t) => t + 1);
    const resetPage = (fn) => (v) => { fn(v); setPage(1); };

    const lim = limit === "all" ? Math.max(rows.length, 1) : limit;
    const totalPages = Math.max(1, Math.ceil(rows.length / lim));
    const pageRows = useMemo(() => rows.slice((page - 1) * lim, page * lim), [rows, page, lim]);

    const handleDelete = async (row) => {
        if (!window.confirm(`Hapus pengajuan ${row.pr_code}?`)) return;
        try { await api(`/pengajuan-ikm/${row.pr_id}`, { method: "DELETE" }); showToast("success", "Pengajuan dihapus"); reload(); }
        catch (e) { showToast("error", e.message); }
    };

    const tabBtn = (key, Icon, label, badge) => (
        <button key={key} onClick={() => { setMode(key); setPage(1); }}
            className={cn("flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition",
                mode === key ? "bg-[#1D4F91] border-[#1D4F91] text-white shadow-sm" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50")}>
            <Icon className="h-4 w-4" />
            {label}
            {badge > 0 && (
                <span className={cn("ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none",
                    "bg-rose-500 text-white")}>{badge}</span>
            )}
        </button>
    );

    return (
        <div className="p-6 space-y-5">
            <Toast toast={toast} />

            {/* ── Header ── */}
            <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                    <h1 className="text-lg font-bold text-slate-800">{MODE_LABEL[mode]?.title}</h1>
                    <p className="text-xs text-slate-500 mt-0.5">{MODE_LABEL[mode]?.desc}</p>
                </div>
                <button onClick={() => navigate("/pengajuan-ikm/form")} className={cn(BTN_PRIMARY, "flex items-center gap-2 px-4 py-2.5 text-sm font-semibold")}>
                    <HiOutlinePlus className="h-4 w-4" />
                    <span className="hidden sm:inline">Buat Pengajuan</span>
                </button>
            </div>

            {/* ── Mode tabs ── */}
            <div className="flex items-center gap-2 flex-wrap">
                {(viewAll || deptScope) && tabBtn("all", HiOutlineGlobeAlt, deptScope ? "Departemen Saya" : "Semua")}
                {tabBtn("me", HiOutlineUser, "Pengajuan Saya")}
                {tabBtn("approval", HiOutlineInboxArrowDown, "Perlu Diproses", approvalCount)}
            </div>

            {/* ── Filter tanggal ── */}
            <DateFilter value={dateF} onChange={resetPage(setDateF)} />

            {/* ── Search + filter ── */}
            <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
                <div className="relative flex-1 min-w-[220px]">
                    <HiOutlineMagnifyingGlass className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input value={searchInput} onChange={e => setSearchInput(e.target.value)}
                        placeholder="Cari kode, nama barang, pengaju..."
                        className={cn(FILTER_CLS, "w-full pl-10")} />
                </div>
                <select value={filterType} onChange={e => resetPage(setFilterType)(e.target.value)} className={FILTER_CLS}>
                    <option value="">Semua Tipe</option>
                    <option value="pengajuan">Pengajuan</option>
                    <option value="reimburse">Reimburse</option>
                </select>
                <select value={filterStatus} onChange={e => resetPage(setFilterStatus)(e.target.value)} className={FILTER_CLS}>
                    <option value="">Semua Status</option>
                    {STATUS_OPTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
                <select value={filterSource} onChange={e => resetPage(setFilterSource)(e.target.value)} className={FILTER_CLS}>
                    <option value="">Semua Sumber</option>
                    <option value="ikm">Menu Pengajuan IKM</option>
                    <option value="alora">Dari Pengajuan Alora</option>
                </select>
            </div>

            {/* ── Table ── */}
            <div className={cn(CARD_CLS, "overflow-hidden")}>
                {loading ? (
                    <div className="flex items-center justify-center py-16">
                        <div className="h-7 w-7 rounded-full border-2 border-[#1D4F91] border-t-transparent animate-spin" />
                    </div>
                ) : rows.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
                        <HiOutlineClipboardDocumentList className="h-10 w-10 text-slate-300" />
                        <p className="text-sm text-slate-400">{mode === "approval" ? "Tidak ada pengajuan yang perlu Anda proses" : "Belum ada pengajuan"}</p>
                        {range.from && <p className="text-[11px] text-slate-300">{tgl(range.from)} – {tgl(range.to)}</p>}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-100">
                                    {["Pengajuan", "Pengaju", "Tipe", "Estimasi", "Status", "Metode", "Tanggal", "Aksi"].map((h, i) => (
                                        <th key={h} className={cn("px-5 py-3.5 text-[11px] font-bold text-slate-400 uppercase tracking-widest",
                                            h === "Aksi" ? "text-center" : "text-left",
                                            [1, 3].includes(i) && "hidden md:table-cell", i === 2 && "hidden sm:table-cell", [5, 6].includes(i) && "hidden lg:table-cell")}>
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {pageRows.map(row => {
                                    const reimb = row.type === "reimburse";
                                    const editable = row.source === "ikm" && mode === "me" && [1, 9].includes(Number(row.status)) && !row.read_only;
                                    return (
                                        <tr key={`${row.source}-${row.pr_id}`} onClick={() => setDetail(row)}
                                            className="hover:bg-blue-50/40 transition-colors cursor-pointer">
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-2.5">
                                                    <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                                                        reimb ? "bg-sky-50 text-sky-600" : "bg-blue-50 text-[#1D4F91]")}>
                                                        {reimb ? <HiOutlineCreditCard className="h-4 w-4" /> : <HiOutlineDocumentPlus className="h-4 w-4" />}
                                                    </div>
                                                    <div className="min-w-0 max-w-[200px] sm:max-w-[300px] md:max-w-[350px] lg:max-w-[450px]">
                                                        <p className="text-sm font-semibold text-slate-800 whitespace-normal break-words">{toTitleCase(row.nama_barang)}</p>
                                                        <p className="text-[11px] text-slate-400 truncate">
                                                            {row.pr_code} · {Number(row.qty)} {row.satuan || ""}
                                                            {row.rumah_sakit ? ` · ${row.rumah_sakit}` : ""}
                                                        </p>
                                                        {(row.source === "alora" || row.can_act) && (
                                                            <div className="mt-1 flex flex-wrap gap-1">
                                                                {row.source === "alora" && (
                                                                    <span className="rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">Dari Pengajuan Alora</span>
                                                                )}
                                                                {row.can_act && (
                                                                    <span className="rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">Perlu tindakan Anda</span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-5 py-4 hidden md:table-cell min-w-[130px] lg:min-w-[160px]">
                                                <p className="text-sm text-slate-700 whitespace-normal break-words">{toTitleCase(row.employee_name) || "—"}</p>
                                                {row.requires_spv ? <p className="text-[11px] text-slate-400">SPV: {toTitleCase(row.spv_name) || "—"}</p> : null}
                                            </td>
                                            <td className="px-5 py-4 hidden sm:table-cell">
                                                <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold border",
                                                    reimb ? "bg-sky-50 text-sky-700 border-sky-200" : "bg-blue-50 text-[#1D4F91] border-blue-200")}>
                                                    {reimb ? "Reimburse" : "Pengajuan"}
                                                </span>
                                            </td>
                                            <td className="px-5 py-4 hidden md:table-cell">
                                                <span className="text-sm font-semibold text-[#1D4F91]">
                                                    {row.estimasi_harga ? rupiah(Number(row.estimasi_harga) * Number(row.qty || 1)) : "—"}
                                                </span>
                                                {Number(row.qty) > 1 && <p className="text-[10px] text-slate-400 mt-0.5">{Number(row.qty)} × {rupiah(row.estimasi_harga)}</p>}
                                                {Number(row.paid_total) > 0 && <p className="text-[10px] text-emerald-600 mt-0.5">Dibayar {rupiah(row.paid_total)}</p>}
                                            </td>
                                            <td className="px-5 py-4"><StatusBadge row={row} /></td>
                                            <td className="px-5 py-4 hidden lg:table-cell">
                                                {row.payment_method ? (
                                                    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold border",
                                                        row.payment_method === "kredit" ? "bg-violet-50 text-violet-700 border-violet-200" : "bg-slate-50 text-slate-600 border-slate-200")}>
                                                        {row.payment_method === "kredit" ? "Kredit" : "Cash"}
                                                    </span>
                                                ) : <span className="text-[11px] text-slate-300">—</span>}
                                            </td>
                                            <td className="px-5 py-4 hidden lg:table-cell">
                                                <span className="text-sm text-slate-500">{tgl(row.tanggal_pengajuan)}</span>
                                            </td>
                                            <td className="px-5 py-4 text-center" onClick={e => e.stopPropagation()}>
                                                <div className="flex items-center justify-center gap-1.5">
                                                    <button onClick={() => setDetail(row)} title="Lihat detail"
                                                        className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 transition">
                                                        <HiOutlineEye className="h-4 w-4" />
                                                    </button>
                                                    {/* Dokumen cetak: PR (indigo), PO (biru), Form Reimbursement (teal) — sama seperti Pengajuan Alora */}
                                                    {docKinds(row, meta?.me?.roles).map(k => {
                                                        const Icon = k === "pr" ? HiOutlineDocumentText : HiOutlineReceiptRefund;
                                                        const tone = k === "pr" ? "border-indigo-200 bg-indigo-50 text-indigo-600 hover:bg-indigo-100"
                                                            : k === "po" ? "border-blue-200 bg-blue-50 text-[#1D4F91] hover:bg-blue-100"
                                                            : "border-teal-200 bg-teal-50 text-teal-600 hover:bg-teal-100";
                                                        return (
                                                            <button key={k} onClick={() => setDoc({ kind: k, id: row.pr_id })} title={`Lihat / Cetak ${DOC_LABEL[k]}`}
                                                                className={cn("rounded-lg border p-1.5 transition", tone)}>
                                                                <Icon className="h-4 w-4" />
                                                            </button>
                                                        );
                                                    })}
                                                    {editable && (
                                                        <>
                                                            <button onClick={() => navigate(`/pengajuan-ikm/form?edit=${row.pr_id}`)} title="Edit"
                                                                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 transition">
                                                                <HiOutlinePencilSquare className="h-4 w-4" />
                                                            </button>
                                                            <button onClick={() => handleDelete(row)} title="Hapus"
                                                                className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 transition">
                                                                <HiOutlineTrash className="h-4 w-4" />
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                {!loading && rows.length > 0 && (
                    <div className="border-t border-slate-100 px-5 py-4 flex flex-col sm:flex-row items-center justify-between bg-slate-50/50 gap-3">
                        <div className="flex items-center gap-4 flex-wrap">
                            <p className="text-xs text-slate-500">
                                Halaman <span className="font-bold text-slate-700">{page}</span> dari{" "}
                                <span className="font-bold text-slate-700">{totalPages}</span>
                                <span className="ml-1.5 text-slate-400">({rows.length} data)</span>
                            </p>
                            <div className="flex items-center gap-1.5">
                                <span className="text-xs text-slate-400">Tampilkan:</span>
                                <select value={limit} onChange={e => { setLimit(e.target.value === "all" ? "all" : Number(e.target.value)); setPage(1); }}
                                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs outline-none focus:ring-2 focus:ring-blue-900/20 transition">
                                    <option value={10}>10</option><option value={25}>25</option><option value={100}>100</option><option value="all">ALL</option>
                                </select>
                            </div>
                        </div>
                        {totalPages > 1 && (
                            <div className="flex items-center gap-1.5">
                                <button disabled={page <= 1} onClick={() => setPage(p => p - 1)}
                                    className="flex items-center justify-center h-8 w-8 rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition">
                                    <HiOutlineChevronLeft className="h-4 w-4" />
                                </button>
                                <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}
                                    className="flex items-center justify-center h-8 w-8 rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition">
                                    <HiOutlineChevronRight className="h-4 w-4" />
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {doc && <DokumenPengajuanIKM kind={doc.kind} prId={doc.id} onClose={() => setDoc(null)} />}
            {detail && <DetailPengajuanIKM source={detail.source} id={detail.pr_id} onClose={() => setDetail(null)} onChanged={reload} />}
        </div>
    );
}
