import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    HiOutlineDocumentPlus, HiOutlineCreditCard, HiOutlineArrowRight, HiOutlineBuildingOffice2,
    HiOutlineExclamationTriangle, HiOutlineBanknotes, HiOutlineBriefcase, HiOutlineMagnifyingGlass,
} from "react-icons/hi2";
import { api } from "../../../lib/api";
import { rupiah, tgl, cn, toTitleCase, STATUS_FILTER_OPTIONS, PAID_STATUS_KEYS } from "../utils/format";
import { dateRange, currentMonthKey, todayStr } from "../utils/date";
import { usePengajuanIkmMeta } from "../utils/metaContext";
import { exportPengajuanIkmExcel } from "../utils/exportPengajuanIkmExcel";
import DateFilter from "../components/DateFilter";
import CheckboxFilter from "../components/CheckboxFilter";
import ClassificationPanel from "../components/ClassificationPanel";
import DetailPengajuanIKM from "../components/DetailPengajuanIKM";

const CLS_LIMIT = 5;       // klasifikasi per halaman
const REFRESH_MS = 30000;
const DEFAULT_STATUS_FILTER = "done";
const EMPTY_SUMMARY = { pengajuan: { count: 0, nominal: 0 }, reimburse: { count: 0, nominal: 0 }, grandTotal: 0 };
const EMPTY_CREDIT = { totalTarget: 0, totalPaid: 0, totalSisa: 0, countAll: 0, countUnpaid: 0, countPaid: 0 };

// ── StatCard (sama dengan Pengajuan Alora) ──────────────────────────────────
function StatCard({ icon: Icon, label, value, sub, iconBg, iconText, onClick, active }) {
    const Component = onClick ? "button" : "div";
    return (
        <Component
            onClick={onClick}
            className={cn(
                "bg-white rounded-2xl border shadow-lg shadow-slate-300/40 flex items-start gap-4 text-left w-full transition p-4",
                onClick && "cursor-pointer hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0",
                active ? "border-cyan-400 ring-2 ring-cyan-200" : "border-slate-200/80",
            )}
        >
            <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", iconBg)}>
                <Icon className={cn("h-5 w-5", iconText)} />
            </div>
            <div className="min-w-0">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider leading-none">{label}</p>
                <p className="font-bold text-slate-800 mt-1.5 leading-none tabular-nums text-lg sm:text-xl">{value}</p>
                {sub && <p className="text-xs text-slate-500 mt-1.5">{sub}</p>}
            </div>
        </Component>
    );
}

// ── main ─────────────────────────────────────────────────────────────────────
export default function DashboardPengajuanIKM() {
    const navigate = useNavigate();
    const { meta } = usePengajuanIkmMeta();
    const roles = meta?.me?.roles || {};
    const viewAll = !!roles.viewAll;                       // Finance/GA/Direktur
    const deptScope = !!roles.deptScope;                   // management Alora: departemennya saja
    const isFinanceOrGA = !!(roles.finance || roles.ga || roles.direktur);

    // ── Opsi filter scope: Posisi + Rumah Sakit (null = semua) ───────────
    const [positions, setPositions] = useState([]);
    const [clsOptions, setClsOptions] = useState([]);
    const [posSel, setPosSel] = useState(null);
    const [hosSel, setHosSel] = useState(null);
    const [clsSel, setClsSel] = useState(null);

    useEffect(() => {
        let alive = true;
        Promise.all([
            api("/pengajuan-ikm/positions").then((r) => r.data || []).catch(() => []),
            api("/pengajuan-ikm/classification-options").then((r) => r.data || []).catch(() => []),
        ]).then(([p, k]) => { if (alive) { setPositions(p); setClsOptions(k); } });
        return () => { alive = false; };
    }, []);

    const posOptions = useMemo(() => positions.map((p) => ({ value: p.position_id, label: p.position_name })), [positions]);
    const hosOptions = useMemo(() => [
        { value: 0, label: "Internal IKM (tanpa rumah sakit)" },
        ...(meta?.hospitals || []).map((h) => ({ value: h.id, label: h.hospital_name })),
    ], [meta]);

    // ── Periode ──────────────────────────────────────────────────────────
    const [dateF, setDateF] = useState({ mode: "month", month: currentMonthKey(), from: todayStr(), to: todayStr(), single: todayStr() });
    const range = dateRange(dateF);
    const periodLabel = range.from ? (range.from === range.to ? tgl(range.from) : `${tgl(range.from)} – ${tgl(range.to)}`) : "Semua Periode";

    // ── Search + tipe + status (panel klasifikasi) ───────────────────────
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [typeFilter, setTypeFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState(DEFAULT_STATUS_FILTER);
    const statusOption = STATUS_FILTER_OPTIONS.find((o) => o.key === statusFilter) || STATUS_FILTER_OPTIONS[0];

    useEffect(() => {
        const t = setTimeout(() => setSearch(searchInput.trim()), 400);
        return () => clearTimeout(t);
    }, [searchInput]);

    // ── Query scope + periode (posisi/rumah sakit/tanggal) ───────────────
    const baseQuery = useMemo(() => {
        const p = new URLSearchParams();
        const setIfSubset = (key, sel, opts) => {
            if (sel !== null && opts.length && sel.length < opts.length) p.set(key, sel.join(","));
        };
        if (viewAll) setIfSubset("position_ids", posSel, posOptions.map((o) => o.value));
        setIfSubset("hospital_ids", hosSel, hosOptions.map((o) => o.value));
        if (range.from) { p.set("date_from", range.from); p.set("date_to", range.to); }
        return p.toString();
    }, [viewAll, posSel, hosSel, posOptions, hosOptions, range.from, range.to]);

    const filterQuery = useMemo(() => {
        const p = new URLSearchParams(baseQuery);
        p.set("statuses", statusOption.statuses);
        if (typeFilter) p.set("type", typeFilter);
        if (search) p.set("search", search);
        if (clsSel !== null && clsOptions.length && clsSel.length < clsOptions.length) p.set("classification_keys", clsSel.join(","));
        return p.toString();
    }, [baseQuery, statusOption, typeFilter, search, clsSel, clsOptions]);

    // ── Auto-refresh ─────────────────────────────────────────────────────
    const [refreshTick, setRefreshTick] = useState(0);
    useEffect(() => {
        const t = setInterval(() => setRefreshTick((x) => x + 1), REFRESH_MS);
        return () => clearInterval(t);
    }, []);

    // ── Data per klasifikasi + ringkasan kartu ───────────────────────────
    const [clsSort, setClsSort] = useState("desc");
    const [pageState, setPageState] = useState({ key: "", page: 1 });
    const pageKey = `${filterQuery}|${clsSort}`;
    const clsPage = pageState.key === pageKey ? pageState.page : 1;   // kembali ke hal 1 saat filter berubah
    const setClsPage = (page) => setPageState({ key: pageKey, page });

    const [cls, setCls] = useState({ data: [], total: 0, summary: EMPTY_SUMMARY });
    const [loadedKey, setLoadedKey] = useState(null);
    const [everLoaded, setEverLoaded] = useState(false);
    const [clsErr, setClsErr] = useState(null);
    const requestKey = `${filterQuery}|${clsPage}|${clsSort}`;
    const clsLoading = loadedKey !== requestKey;

    useEffect(() => {
        if (!meta) return undefined;
        let alive = true;
        const p = new URLSearchParams(filterQuery);
        p.set("page", String(clsPage));
        p.set("limit", String(CLS_LIMIT));
        p.set("sort", clsSort);
        api(`/pengajuan-ikm/by-classification?${p}`)
            .then((d) => {
                if (!alive) return;
                setCls({ data: d.data || [], total: d.total || 0, summary: d.summary || EMPTY_SUMMARY });
                setClsErr(null); setEverLoaded(true); setLoadedKey(requestKey);
            })
            .catch((e) => { if (alive) { setClsErr(e.message || "Gagal memuat ringkasan"); setLoadedKey(requestKey); } });
        return () => { alive = false; };
    }, [meta, filterQuery, clsPage, clsSort, refreshTick, requestKey]);

    // ── Kredit (khusus Finance/GA) ───────────────────────────────────────
    const [view, setView] = useState("summary");
    const [creditSummary, setCreditSummary] = useState(EMPTY_CREDIT);
    const [creditData, setCreditData] = useState([]);
    const [creditFilter, setCreditFilter] = useState("unpaid");
    const [creditSearchInput, setCSI] = useState("");
    const [creditSearch, setCreditSearch] = useState("");
    const [creditLoadedKey, setCreditLoadedKey] = useState(null);
    const creditQuery = useMemo(() => {
        const p = new URLSearchParams(baseQuery);
        if (creditFilter) p.set("status", creditFilter);
        if (creditSearch) p.set("search", creditSearch);
        return p.toString();
    }, [baseQuery, creditFilter, creditSearch]);
    const creditLoading = view === "credit" && creditLoadedKey !== creditQuery;

    useEffect(() => {
        const t = setTimeout(() => setCreditSearch(creditSearchInput.trim()), 400);
        return () => clearTimeout(t);
    }, [creditSearchInput]);

    useEffect(() => {
        if (!isFinanceOrGA) return undefined;
        let alive = true;
        api(`/pengajuan-ikm/credit?${view === "credit" ? creditQuery : baseQuery}`)
            .then((d) => {
                if (!alive) return;
                setCreditSummary(d.summary || EMPTY_CREDIT);
                if (view === "credit") { setCreditData(d.data || []); setCreditLoadedKey(creditQuery); }
            })
            .catch(() => { if (alive && view === "credit") { setCreditData([]); setCreditLoadedKey(creditQuery); } });
        return () => { alive = false; };
    }, [isFinanceOrGA, view, creditQuery, baseQuery, refreshTick]);

    // ── Download Excel ───────────────────────────────────────────────────
    const [exporting, setExporting] = useState(false);
    const [exportErr, setExportErr] = useState(null);
    const handleExport = async () => {
        setExporting(true); setExportErr(null);
        try {
            const d = await api(`/pengajuan-ikm/by-classification/export?${filterQuery}`);
            const label = (sel, opts) => opts.filter((o) => sel.includes(o.value)).map((o) => o.label).join(", ") || "-";
            const filters = [`Status: ${statusOption.label}`];
            if (typeFilter) filters.push(`Tipe: ${toTitleCase(typeFilter)}`);
            if (viewAll && posSel !== null && posSel.length < posOptions.length) filters.push(`Posisi: ${label(posSel, posOptions)}`);
            if (hosSel !== null && hosSel.length < hosOptions.length) filters.push(`Rumah Sakit: ${label(hosSel, hosOptions)}`);
            if (clsSel !== null && clsSel.length < clsOptions.length) filters.push(`Klasifikasi: ${label(clsSel, clsOptions)}`);
            if (search) filters.push(`Cari: "${search}"`);
            exportPengajuanIkmExcel({ records: d.data || [], periodLabel, filters });
        } catch (e) {
            setExportErr(e.message || "Gagal mengunduh Excel");
        } finally {
            setExporting(false);
        }
    };

    const [detail, setDetail] = useState(null);
    const handleChanged = () => setRefreshTick((x) => x + 1);

    // Label posisi di pojok kanan atas
    const scopeLabel = deptScope
        ? (meta?.me?.department_name || "Departemen Saya")
        : !viewAll
        ? (meta?.me?.position_name || "—")
        : posSel === null
            ? "Semua Posisi"
            : posSel.length === 0
                ? "Tidak ada posisi"
                : posSel.length === 1
                    ? (positions.find((p) => p.position_id === posSel[0])?.position_name || "1 posisi")
                    : `${posSel.length} posisi`;

    const pengajuan = cls.summary?.pengajuan || EMPTY_SUMMARY.pengajuan;
    const reimburse = cls.summary?.reimburse || EMPTY_SUMMARY.reimburse;

    // ── render ────────────────────────────────────────────────────────────
    if (!everLoaded && !clsErr) {
        return (
            <div className="flex items-center justify-center py-24">
                <div className="h-7 w-7 rounded-full border-2 border-[#1D4F91] border-t-transparent animate-spin" />
            </div>
        );
    }

    if (clsErr && !everLoaded) {
        return (
            <div className="p-6">
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700 flex items-center gap-3">
                    <HiOutlineExclamationTriangle className="h-5 w-5 shrink-0" />
                    {clsErr}
                </div>
            </div>
        );
    }

    return (
        <div className="p-6 space-y-6">

            {/* ── Header + Filter ── */}
            <div className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                        <h1 className="text-lg font-bold text-slate-800">Dashboard Pengajuan</h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {viewAll
                                ? "Monitoring pengeluaran IKM per klasifikasi, posisi & rumah sakit"
                                : deptScope
                                    ? "Ringkasan pengajuan departemen Anda ke IKM per klasifikasi"
                                    : "Ringkasan pengeluaran posisi Anda per klasifikasi"}
                        </p>
                    </div>
                    <div className="flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#1D4F91]">
                        <HiOutlineBriefcase className="h-4 w-4" />
                        {scopeLabel}
                    </div>
                </div>

                <div className="bg-white border border-slate-200/80 rounded-2xl px-4 py-3 shadow-sm shadow-slate-200/50 flex flex-col gap-2.5">
                    {/* Row 1: Periode */}
                    <DateFilter value={dateF} onChange={setDateF} />

                    {/* Row 2: Filter Scope (Posisi, Rumah Sakit) */}
                    <div className="pt-2.5 border-t border-slate-100 flex items-center gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 shrink-0 w-28">
                            <HiOutlineBuildingOffice2 className="h-4 w-4" />
                            Filter Scope:
                        </div>
                        <div className="flex items-center gap-2 flex-wrap flex-1">
                            {viewAll && (
                                <CheckboxFilter label="Posisi" icon={HiOutlineBriefcase}
                                    options={posOptions} selected={posSel} onChange={setPosSel} />
                            )}
                            <CheckboxFilter label="Rumah Sakit" icon={HiOutlineBuildingOffice2}
                                options={hosOptions} selected={hosSel} onChange={setHosSel} />
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Stat cards ── */}
            <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2", isFinanceOrGA && "xl:grid-cols-3")}>
                <StatCard icon={HiOutlineDocumentPlus} label="Pengajuan Barang"
                    value={rupiah(pengajuan.nominal)}
                    sub={`${pengajuan.count} pengajuan · ${statusOption.label}`}
                    iconBg="bg-blue-100" iconText="text-[#1D4F91]" />
                <StatCard icon={HiOutlineCreditCard} label="Reimburse"
                    value={rupiah(reimburse.nominal)}
                    sub={`${reimburse.count} reimburse · ${statusOption.label}`}
                    iconBg="bg-sky-100" iconText="text-sky-700" />
                {isFinanceOrGA && (
                    <StatCard icon={HiOutlineBanknotes} label="Total Kredit"
                        value={creditSummary.countUnpaid}
                        sub={`Sisa: ${rupiah(creditSummary.totalSisa)}`}
                        iconBg="bg-cyan-100" iconText="text-cyan-700"
                        onClick={() => setView((v) => (v === "credit" ? "summary" : "credit"))}
                        active={view === "credit"} />
                )}
            </div>

            {/* ── Body: per klasifikasi (default) atau daftar kredit ── */}
            {view === "credit" && isFinanceOrGA ? (
                <CreditListSection
                    data={creditData}
                    summary={creditSummary}
                    loading={creditLoading}
                    filter={creditFilter}
                    setFilter={setCreditFilter}
                    searchInput={creditSearchInput}
                    setSearchInput={setCSI}
                    onDetail={(row) => setDetail({ source: row.source, id: row.pr_id })}
                    scopeName={scopeLabel}
                    scopeTitle={deptScope ? "Departemen" : "Posisi"}
                />
            ) : (
                <ClassificationPanel
                    data={cls.data}
                    total={cls.total}
                    page={clsPage}
                    limit={CLS_LIMIT}
                    grandTotal={cls.summary?.grandTotal || 0}
                    loading={clsLoading && !cls.data.length}
                    sort={clsSort}
                    onSort={() => setClsSort((s) => (s === "desc" ? "asc" : "desc"))}
                    onPage={setClsPage}
                    searchInput={searchInput}
                    onSearchInput={setSearchInput}
                    typeFilter={typeFilter}
                    onTypeFilter={setTypeFilter}
                    statusFilter={statusFilter}
                    onStatusFilter={setStatusFilter}
                    onExport={handleExport}
                    exporting={exporting}
                    exportErr={exportErr}
                    clsOptions={clsOptions}
                    clsSel={clsSel}
                    onClsSel={setClsSel}
                    statusLabel={statusOption.label}
                    isEstimate={!PAID_STATUS_KEYS.includes(statusFilter)}
                    filterQuery={filterQuery}
                    refreshTick={refreshTick}
                    onOpenPR={(source, id) => setDetail({ source, id })}
                    emptyHint={range.from
                        ? `Belum ada pengeluaran pada periode ini (${periodLabel})`
                        : "Belum ada pengeluaran yang cocok dengan filter"}
                />
            )}

            {/* ── Quick actions ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button onClick={() => navigate("/pengajuan-ikm/form")}
                    className="flex items-center gap-4 rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/40 px-5 py-4 text-left hover:border-blue-300 hover:bg-blue-50 transition group">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-[#1D4F91] group-hover:bg-blue-200 transition">
                        <HiOutlineDocumentPlus className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-700">Buat Pengajuan</p>
                        <p className="text-xs text-slate-500">Pengadaan barang / jasa</p>
                    </div>
                    <HiOutlineArrowRight className="h-4 w-4 text-slate-300 ml-auto group-hover:text-[#1D4F91] transition" />
                </button>
                <button onClick={() => navigate("/pengajuan-ikm/form?type=reimburse")}
                    className="flex items-center gap-4 rounded-2xl border-2 border-dashed border-sky-200 bg-sky-50/40 px-5 py-4 text-left hover:border-sky-300 hover:bg-sky-50 transition group">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-600 group-hover:bg-sky-200 transition">
                        <HiOutlineCreditCard className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-700">Ajukan Reimburse</p>
                        <p className="text-xs text-slate-500">Penggantian biaya operasional</p>
                    </div>
                    <HiOutlineArrowRight className="h-4 w-4 text-slate-300 ml-auto group-hover:text-sky-500 transition" />
                </button>
            </div>

            {detail && (
                <DetailPengajuanIKM source={detail.source} id={detail.id}
                    onClose={() => setDetail(null)} onChanged={handleChanged} />
            )}
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// CreditListSection — daftar pembayaran kredit (sama dengan Pengajuan Alora)
// ─────────────────────────────────────────────────────────────────────────────
function CreditListSection({ data, summary, loading, filter, setFilter, searchInput, setSearchInput, onDetail, scopeName, scopeTitle }) {
    const pctOf = (target, paid) => (target ? Math.min(100, Math.round((paid / target) * 100)) : 0);

    return (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-lg shadow-slate-300/40 overflow-hidden">
            <div className="px-5 pt-4 pb-3 border-b border-slate-100 space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div>
                        <p className="text-sm font-bold text-slate-700 flex items-center gap-2">
                            <HiOutlineBanknotes className="h-4 w-4 text-cyan-600" />
                            Pengajuan Pembayaran Kredit
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                            {scopeTitle || "Posisi"}: <span className="font-semibold text-slate-600">{scopeName || "—"}</span>
                            {" · "}Klik pengajuan untuk proses pelunasan
                        </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs flex-wrap">
                        <div>
                            <p className="text-[10px] text-slate-400 uppercase">Total Target</p>
                            <p className="text-sm font-bold text-slate-700 tabular-nums">{rupiah(summary.totalTarget)}</p>
                        </div>
                        <div>
                            <p className="text-[10px] text-slate-400 uppercase">Sudah Bayar</p>
                            <p className="text-sm font-bold text-emerald-700 tabular-nums">{rupiah(summary.totalPaid)}</p>
                        </div>
                        <div>
                            <p className="text-[10px] text-slate-400 uppercase">Sisa</p>
                            <p className="text-sm font-bold text-rose-600 tabular-nums">{rupiah(summary.totalSisa)}</p>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1 min-w-0">
                        <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                        <input
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Cari kode PR, barang, atau pengaju..."
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-2 text-xs outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400 transition" />
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                        {[
                            { key: "unpaid", label: `Belum Lunas (${summary.countUnpaid || 0})` },
                            { key: "paid", label: `Lunas (${summary.countPaid || 0})` },
                            { key: "", label: `Semua (${summary.countAll || 0})` },
                        ].map((opt) => (
                            <button key={opt.key} onClick={() => setFilter(opt.key)}
                                className={cn(
                                    "px-3 py-1.5 rounded-md text-[11px] font-semibold transition",
                                    filter === opt.key ? "bg-white text-cyan-700 shadow-sm" : "text-slate-500 hover:text-slate-700",
                                )}>
                                {opt.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="flex items-center justify-center py-16">
                    <div className="h-6 w-6 rounded-full border-2 border-cyan-500 border-t-transparent animate-spin" />
                </div>
            ) : data.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
                    <HiOutlineBanknotes className="h-10 w-10 text-slate-200" />
                    <p className="text-sm text-slate-400">Tidak ada pengajuan kredit pada filter ini</p>
                </div>
            ) : (
                <div className="divide-y divide-slate-50">
                    {data.map((row) => {
                        const target = Number(row.nominal_bayar) || 0;
                        const paid = Number(row.total_paid) || 0;
                        const sisa = Number(row.sisa) || 0;
                        const isLunas = row.is_lunas;
                        return (
                            <div key={`${row.source}-${row.pr_id}`} className="px-5 py-4 hover:bg-slate-50/80 transition group">
                                <div className="flex items-start gap-3">
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-cyan-700">
                                        <HiOutlineCreditCard className="h-4 w-4" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-start justify-between gap-3 flex-wrap">
                                            <div className="min-w-0">
                                                <button onClick={() => onDetail(row)}
                                                    className="text-sm font-bold text-slate-800 hover:text-cyan-700 transition text-left">
                                                    {toTitleCase(row.nama_barang)}
                                                </button>
                                                <p className="text-[11px] text-slate-500 mt-0.5">
                                                    <span className="font-semibold text-slate-600">{row.pr_code}</span>
                                                    {" · "}{toTitleCase(row.pengaju_name)}
                                                    {row.position_name && ` · ${row.position_name}`}
                                                </p>
                                                {row.jatuh_tempo && (
                                                    <p className="text-[10px] text-slate-400 mt-0.5">
                                                        Jatuh tempo: <span className="font-semibold">{tgl(row.jatuh_tempo)}</span>
                                                        {row.termin_value && row.termin_unit && <span> ({row.termin_value} {row.termin_unit})</span>}
                                                    </p>
                                                )}
                                            </div>
                                            <span className={cn(
                                                "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0",
                                                isLunas ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200",
                                            )}>
                                                {isLunas ? "Lunas" : "Belum Terbayar"}
                                            </span>
                                        </div>

                                        <div className="mt-2.5">
                                            <div className="grid grid-cols-3 gap-3 text-[10px] mb-1">
                                                <div>
                                                    <p className="text-slate-400 uppercase tracking-wider">Target</p>
                                                    <p className="font-bold text-slate-700 tabular-nums">{rupiah(target)}</p>
                                                </div>
                                                <div>
                                                    <p className="text-slate-400 uppercase tracking-wider">Sudah Bayar</p>
                                                    <p className="font-bold text-emerald-700 tabular-nums">{rupiah(paid)}</p>
                                                </div>
                                                <div>
                                                    <p className="text-slate-400 uppercase tracking-wider">Sisa</p>
                                                    <p className={cn("font-bold tabular-nums", sisa > 0 ? "text-rose-600" : "text-emerald-700")}>{rupiah(sisa)}</p>
                                                </div>
                                            </div>
                                            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                <div className={cn("h-full rounded-full transition-all duration-500", isLunas ? "bg-emerald-500" : "bg-cyan-500")}
                                                    style={{ width: `${pctOf(target, paid)}%` }} />
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 mt-3">
                                            <button onClick={() => onDetail(row)}
                                                className={cn(
                                                    "rounded-lg px-3 py-1.5 text-[11px] font-semibold transition flex items-center gap-1",
                                                    isLunas ? "border border-slate-200 bg-white text-slate-500 hover:bg-slate-50" : "bg-cyan-600 text-white hover:bg-cyan-700",
                                                )}>
                                                <HiOutlineBanknotes className="h-3.5 w-3.5" />
                                                {isLunas ? "Riwayat Pembayaran" : "Proses Pelunasan"}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
