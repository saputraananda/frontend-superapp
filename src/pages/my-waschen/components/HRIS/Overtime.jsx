import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  HiOutlineArrowPath,
  HiOutlineCheckCircle,
  HiOutlineXMark,
  HiOutlineClipboardDocumentList,
  HiOutlineExclamationTriangle,
  HiOutlineMagnifyingGlass,
  HiOutlineClock,
  HiOutlineAdjustmentsHorizontal,
  HiOutlineTableCells,
  HiOutlineEye,
  HiOutlineTrash,
} from "react-icons/hi2";
import { api } from "../../../../lib/api";
import useLiveRefresh from "../../hooks/useLiveRefresh";
import PageHero from "../PageHero";
import CutoffPeriodFilter from "../CutoffPeriodFilter";
import HrisOutletRoleFilter from "../HrisOutletRoleFilter";
import useCutoffPeriod from "../../hooks/useCutoffPeriod";
import useHrisOutletRoleFilters from "../../hooks/useHrisOutletRoleFilters";
import {
  PAGE_WRAP,
  SUMMARY_GRID,
  FILTER_SECTION,
  TABLE_SECTION,
  cn,
  fmtDateShort,
  leaveStatusBadge,
  capitalizeStatus,
  useSort,
  fmtEmployeeName,
  fmtDateTime,
} from "../../utils/hrisUtils";
import {
  SortTh,
  FilterScroll,
  FilterPill,
  MobileSkeleton,
  ExportExcelButton,
} from "./hrisShared";
import { TEAM_LABEL, teamName, teamDetail } from "./utils/overtimeTeams";

/**
 * MEMORY: Halaman Lembur Alsa — style sama Perizinan/Kasbon.
 * Pantau sesi start/close + ACC/reject + detail pengerjaan.
 */

const STATUS_FILTERS = [
  { key: "Semua", label: "Semua" },
  { key: "berlangsung", label: "Berlangsung" },
  { key: "pengajuan", label: "Pengajuan" },
  { key: "disetujui_leader", label: "Disetujui Leader" },
  { key: "disetujui", label: "Disetujui Alsa" },
  { key: "ditolak", label: "Ditolak" },
  { key: "dibatalkan", label: "Dibatalkan" },
];

const FLAG_LABEL = {
  overtime: { label: "Lembur", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  overtime_pending: { label: "Pending ACC", cls: "border-amber-200 bg-amber-50 text-amber-800" },
  outside_hours: { label: "Luar jam", cls: "border-slate-200 bg-slate-50 text-slate-600" },
  normal: { label: "Normal", cls: "border-slate-100 bg-white text-slate-500" },
};

// ACC 2 tahap: leader (Mobile) → Disetujui Leader, Alsa → Disetujui Alsa
const REVIEWABLE = ["pengajuan", "disetujui_leader"];
const otStatusLabel = (r) => {
  if (r.status === "disetujui_leader") return "Disetujui Leader";
  if (r.status === "disetujui") return "Disetujui Alsa";
  if (r.status === "ditolak") return r.reviewed_by_name ? "Ditolak Alsa" : r.leader_name ? "Ditolak Leader" : "Ditolak";
  return capitalizeStatus(r.status);
};
const otStatusBadge = (status) =>
  status === "disetujui_leader" ? "border-sky-200 bg-sky-50 text-sky-700" : leaveStatusBadge(status);
/** Baris penyetuju: [{ who: "Leader"|"Alsa", name, at }] */
const approvers = (r) => {
  const out = [];
  if (r.leader_name) out.push({ who: "Leader", name: r.leader_name, at: r.leader_reviewed_at });
  if (r.reviewed_by_name) out.push({ who: "Alsa", name: r.reviewed_by_name, at: r.reviewed_at });
  return out;
};
function ApproverLines({ row, className = "" }) {
  const list = approvers(row);
  if (!list.length) return null;
  return (
    <div className={cn("space-y-0.5 text-[10px] leading-tight text-slate-400", className)}>
      {list.map((a) => (
        <p key={a.who}>
          <span className="font-semibold text-slate-500">{a.who}:</span> {fmtEmployeeName(a.name)}
        </p>
      ))}
    </div>
  );
}

const fmtTime = (t) => (t ? String(t).slice(0, 5) : "—");

const outletKey = (w) => String(w.source_outlet_id ?? "none");
const sumPcs = (list) => list.reduce((sum, w) => sum + (Number(w.pcs_worked) || 0), 0);
const sumKg = (list) => Math.round(list.reduce((sum, w) => sum + (Number(w.kg_worked) || 0), 0) * 100) / 100;

function OvertimeMobileCard({ row, submitting, onApprove, onReject, onDelete, onDetail }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-800 truncate">{fmtEmployeeName(row.employee_name)}</p>
          {row.employee_code && <p className="text-[10px] text-slate-400">{row.employee_code}</p>}
        </div>
        <div className="shrink-0 text-right">
          <span className={cn("inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold", otStatusBadge(row.status))}>
            {otStatusLabel(row)}
          </span>
          <ApproverLines row={row} className="mt-1" />
        </div>
      </div>
      <p className="text-[11px] text-slate-600">
        {fmtDateShort(row.overtime_date)} · {fmtTime(row.start_time)}–{fmtTime(row.end_time)}
        {row.status === "berlangsung" ? " (aktif)" : ""}
      </p>
      <p className="text-[11px] text-slate-500 line-clamp-2">{row.reason}</p>
      {(row.teams || []).map((t) => (
        <p key={t.stage} className="text-[11px] text-slate-500">
          <span className="font-semibold text-slate-700">{teamName(t.stage)}</span> · {teamDetail(t)}
        </p>
      ))}
      <div className="flex gap-1.5 pt-1">
        <button type="button" onClick={() => onDetail(row)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[10px] font-bold text-slate-600">
          Detail
        </button>
        {REVIEWABLE.includes(row.status) && (
          <>
            <button type="button" disabled={submitting} onClick={() => onApprove(row.id)} className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[10px] font-bold text-white disabled:opacity-50">
              Setujui
            </button>
            <button type="button" disabled={submitting} onClick={() => onReject(row)} className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-[10px] font-bold text-white disabled:opacity-50">
              Tolak
            </button>
            {row.status === "pengajuan" && (
              <button type="button" disabled={submitting} onClick={() => onDelete(row)} className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-[10px] font-bold text-rose-600 disabled:opacity-50">
                Hapus
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function Overtime() {
  const cutoff = useCutoffPeriod();
  const { dateFrom: startDate, dateTo: endDate } = cutoff;
  const hrisFilters = useHrisOutletRoleFilters({ multiple: true });
  const { appendFilters } = hrisFilters;
  const { sort, toggle: toggleSort, apply: applySort } = useSort({ col: "created_at", dir: "desc" });

  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({ total: 0, berlangsung: 0, pengajuan: 0, disetujui_leader: 0, disetujui: 0, ditolak: 0, dibatalkan: 0 });
  const [statusFilter, setStatusFilter] = useState("pengajuan");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [rejectRow, setRejectRow] = useState(null);
  const [rejectNote, setRejectNote] = useState("");
  const [deleteRow, setDeleteRow] = useState(null);
  const [approveRow, setApproveRow] = useState(null);
  const [approveNote, setApproveNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailOutlet, setDetailOutlet] = useState("all");

  const [detailStage, setDetailStage] = useState("all");

  // Filter outlet asal nota + bagian/tim di modal detail; kartu total ikut hasil filter
  const detailView = useMemo(() => {
    const all = detail?.work_items || [];
    const outlets = new Map();
    for (const w of all) {
      const key = outletKey(w);
      const cur = outlets.get(key) || { key, name: w.source_outlet_name || "Tanpa outlet", notas: new Set() };
      cur.notas.add(w.transaction_id);
      outlets.set(key, cur);
    }
    const byOutlet = detailOutlet === "all" ? all : all.filter((w) => outletKey(w) === detailOutlet);
    const teams = Object.keys(TEAM_LABEL)
      .filter((stage) => all.some((w) => w.stage === stage))
      .map((stage) => {
        const list = byOutlet.filter((w) => w.stage === stage);
        return { stage, name: TEAM_LABEL[stage], count: list.length, pcs: sumPcs(list), kg: sumKg(list) };
      });
    const items = detailStage === "all" ? byOutlet : byOutlet.filter((w) => w.stage === detailStage);
    return {
      teams,
      roles: [...new Set(all.map((w) => w.role_used).filter(Boolean))].join(", "),
      outlets: [...outlets.values()].sort((a, b) => a.name.localeCompare(b.name, "id")),
      notaCount: new Set(all.map((w) => w.transaction_id)).size,
      items,
      pcs: sumPcs(items),
      kg: sumKg(items),
      // Item satuan = layanan bukan kiloan (pcs, set, m², pasang, dst.)
      satuan: items.filter((w) => !w.is_kg).length,
      satuanPcs: sumPcs(items.filter((w) => !w.is_kg)),
      overtime: items.filter((w) => w.work_time_flag === "overtime").length,
    };
  }, [detail, detailOutlet, detailStage]);

  const showToast = (type, message) => {
    setToast({ type, message });
    window.setTimeout(() => setToast(null), 3500);
  };

  const load = useCallback(async (silent = false) => {
    if (!startDate || !endDate) return;
    if (!silent) setLoading(true);
    try {
      const q = new URLSearchParams({ startDate, endDate });
      appendFilters(q);
      if (statusFilter !== "Semua") q.set("status", statusFilter);
      if (search.trim()) q.set("search", search.trim());
      const res = await api(`/waschen/hris/overtime?${q}`);
      setRows(res.data || []);
      setSummary(res.summary || { total: 0, berlangsung: 0, pengajuan: 0, disetujui_leader: 0, disetujui: 0, ditolak: 0, dibatalkan: 0 });
    } catch (err) {
      if (silent) return;
      showToast("error", err.message || "Gagal memuat lembur");
      setRows([]);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [startDate, endDate, statusFilter, search, appendFilters]);

  useEffect(() => { load(); }, [load]);
  useLiveRefresh(() => load(true));

  const sorted = useMemo(
    () => applySort(rows, {
      employee_name: (r) => r.employee_name,
      overtime_date: (r) => r.overtime_date,
      start_time: (r) => r.start_time,
      status: (r) => r.status,
      created_at: (r) => r.created_at,
    }),
    [rows, applySort],
  );

  const [exporting, setExporting] = useState(false);
  const handleExport = async () => {
    setExporting(true);
    try {
      const [{ exportOvertimeWaschenExcel }, { outletFilterName }] = await Promise.all([
        import("./utils/exportOvertimeWaschen"),
        import("./utils/excelShared"),
      ]);
      exportOvertimeWaschenExcel({
        rows: sorted,
        startDate,
        endDate,
        periodLabel: cutoff.todayOnly || cutoff.isCustomDate ? "" : cutoff.periodLabel,
        filters: {
          outlet: outletFilterName(hrisFilters.outlets, hrisFilters.outletId),
          role: hrisFilters.role,
          status: statusFilter,
          search: search.trim(),
        },
      });
    } catch (err) {
      showToast("error", err.message || "Gagal export Excel");
    } finally {
      setExporting(false);
    }
  };

  const openDetail = async (row) => {
    setDetailLoading(true);
    setDetailOutlet("all");
    setDetailStage("all");
    try {
      const res = await api(`/waschen/hris/overtime/${row.id}`);
      setDetail(res.data || null);
    } catch (err) {
      showToast("error", err.message || "Gagal memuat detail");
    } finally {
      setDetailLoading(false);
    }
  };

  const doApprove = async () => {
    if (!approveRow) return;
    setSubmitting(true);
    try {
      await api(`/waschen/hris/overtime/${approveRow.id}/approve`, {
        method: "PATCH",
        body: JSON.stringify({ approval_note: approveNote }),
      });
      showToast("success", "Lembur disetujui");
      setApproveRow(null);
      setApproveNote("");
      load();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const doReject = async () => {
    if (!rejectRow) return;
    setSubmitting(true);
    try {
      await api(`/waschen/hris/overtime/${rejectRow.id}/reject`, {
        method: "PATCH",
        body: JSON.stringify({ rejection_note: rejectNote }),
      });
      showToast("success", "Lembur ditolak");
      setRejectRow(null);
      setRejectNote("");
      load();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const doDelete = async () => {
    if (!deleteRow) return;
    setSubmitting(true);
    try {
      await api(`/waschen/hris/overtime/${deleteRow.id}`, { method: "DELETE" });
      showToast("success", "Pengajuan lembur dihapus");
      setDeleteRow(null);
      load();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={PAGE_WRAP}>
      <PageHero>
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl lg:text-3xl">Lembur</h1>
          <p className="mt-2 text-sm leading-6 text-white/75 sm:text-base">
            Pantau pengajuan lembur, ACC/tolak, dan detail pengerjaan item/nota di jam lembur
          </p>
        </div>
      </PageHero>

      {toast && (
        <div className={cn("rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center gap-2", toast.type === "error" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700")}>
          {toast.type === "error" ? <HiOutlineExclamationTriangle className="h-4 w-4" /> : <HiOutlineCheckCircle className="h-4 w-4" />}
          {toast.message}
        </div>
      )}

      <div className={SUMMARY_GRID.replace("lg:grid-cols-5", "lg:grid-cols-6")}>
        <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total</p>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-slate-800">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-3 sm:p-4 shadow-sm">
          <div className="flex items-center gap-2 text-sky-700"><HiOutlineClock className="h-4 w-4" /><p className="text-[10px] font-bold uppercase tracking-wider">Berlangsung</p></div>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-sky-800">{summary.berlangsung || 0}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-3 sm:p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Pengajuan</p>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-amber-800">{summary.pengajuan}</p>
        </div>
        <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-3 sm:p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">Disetujui Leader</p>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-sky-800">{summary.disetujui_leader || 0}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3 sm:p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Disetujui Alsa</p>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-emerald-800">{summary.disetujui}</p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-3 sm:p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">Ditolak</p>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-rose-800">{summary.ditolak}</p>
        </div>
      </div>

      <section className={FILTER_SECTION}>
        <div className="mb-3 sm:mb-4 flex items-center gap-2">
          <div className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
            <HiOutlineAdjustmentsHorizontal className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-800">Filter Periode & Data</h2>
            <p className="text-[11px] sm:text-xs text-slate-500">Filter diterapkan otomatis saat pilihan diubah.</p>
          </div>
        </div>

        <div className="space-y-3">
          <CutoffPeriodFilter cutoff={cutoff} showToday />
          <HrisOutletRoleFilter
            multiple
            outlets={hrisFilters.outlets}
            outletIds={hrisFilters.outletIds}
            onOutletIdsChange={hrisFilters.setOutletIds}
            roles={hrisFilters.roles}
            onRolesChange={hrisFilters.setRoles}
          />
          <div className="relative w-full">
            <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari karyawan, alasan..." className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-xs outline-none focus:border-[#5f1340]/40" />
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:justify-between">
            <FilterScroll className="flex-1">
              {STATUS_FILTERS.map((f) => (
                <FilterPill key={f.key} active={statusFilter === f.key} onClick={() => setStatusFilter(f.key)}>{f.label}</FilterPill>
              ))}
            </FilterScroll>
            <button type="button" onClick={load} className="shrink-0 self-end sm:self-auto rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50">
              <HiOutlineArrowPath className={cn("h-4 w-4", loading && "animate-spin")} />
            </button>
          </div>
        </div>
      </section>

      <section className={TABLE_SECTION}>
        <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:px-5 sm:py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <div className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#5f1340]/10 text-[#5f1340]">
              <HiOutlineTableCells className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-800">Daftar Pengajuan Lembur</h2>
              <p className="mt-0.5 text-[11px] sm:text-xs text-slate-500">Multi-slot per hari · ACC leader/admin · detail pengerjaan KPI.</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {!loading && <span className="text-xs font-semibold text-slate-500">{sorted.length} record</span>}
            <ExportExcelButton onClick={handleExport} loading={exporting} disabled={loading || sorted.length === 0} />
          </div>
        </div>

        {loading ? (
          <MobileSkeleton count={4} />
        ) : sorted.length === 0 ? (
          <div className="py-16 text-center text-slate-400 px-4">
            <HiOutlineClipboardDocumentList className="mx-auto mb-2 h-8 w-8 opacity-40" />
            <p className="text-sm font-semibold">Belum ada pengajuan lembur</p>
          </div>
        ) : (
          <>
            <div className="md:hidden p-3 sm:p-4 space-y-3">
              {sorted.map((r) => (
                <OvertimeMobileCard
                  key={r.id}
                  row={r}
                  submitting={submitting}
                  onApprove={(id) => setApproveRow(sorted.find((x) => x.id === id) || r)}
                  onReject={setRejectRow}
                  onDelete={setDeleteRow}
                  onDetail={openDetail}
                />
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold w-12 text-center">No</th>
                    <SortTh col="employee_name" label="Karyawan" sort={sort} onSort={toggleSort} />
                    <SortTh col="overtime_date" label="Tanggal" sort={sort} onSort={toggleSort} />
                    <th className="px-4 py-3 font-semibold">Jam</th>
                    <th className="px-4 py-3 font-semibold">Alasan</th>
                    <th className="px-4 py-3 font-semibold">Bagian / Tim</th>
                    <SortTh col="status" label="Status" sort={sort} onSort={toggleSort} className="text-center" />
                    <th className="px-4 py-3 font-semibold text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sorted.map((r, idx) => (
                    <tr key={r.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3.5 text-center text-slate-400">{idx + 1}</td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-800">{fmtEmployeeName(r.employee_name)}</p>
                        {r.employee_code && <p className="text-[10px] text-slate-400">{r.employee_code}</p>}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{fmtDateShort(r.overtime_date)}</td>
                      <td className="px-4 py-3.5 text-slate-600 font-semibold">{fmtTime(r.start_time)}–{fmtTime(r.end_time)}</td>
                      <td className="px-4 py-3.5 text-slate-600 max-w-xs truncate" title={r.reason}>{r.reason}</td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {r.teams?.length ? r.teams.map((t) => (
                          <div key={t.stage} className="py-0.5">
                            <p className="font-semibold text-slate-700">{teamName(t.stage)}</p>
                            <p className="text-[10px] text-slate-400">{teamDetail(t)}</p>
                          </div>
                        )) : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className={cn("inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-bold", otStatusBadge(r.status))}>{otStatusLabel(r)}</span>
                        <ApproverLines row={r} className="mt-1" />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex justify-center gap-1">
                          <button type="button" title="Detail pengerjaan" onClick={() => openDetail(r)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                            <HiOutlineEye className="h-4 w-4" />
                          </button>
                          {REVIEWABLE.includes(r.status) ? (
                            <>
                              <button type="button" disabled={submitting} title="Setujui" onClick={() => { setApproveRow(r); setApproveNote(""); }} className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50">
                                <HiOutlineCheckCircle className="h-4 w-4" />
                              </button>
                              <button type="button" disabled={submitting} title="Tolak" onClick={() => setRejectRow(r)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50">
                                <HiOutlineXMark className="h-4 w-4" />
                              </button>
                              {r.status === "pengajuan" && (
                                <button type="button" disabled={submitting} title="Hapus" onClick={() => setDeleteRow(r)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50">
                                  <HiOutlineTrash className="h-4 w-4" />
                                </button>
                              )}
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Detail pengerjaan */}
      {(detail || detailLoading) && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" onClick={() => !detailLoading && setDetail(null)}>
          <div className="w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-2xl bg-white shadow-2xl border flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b px-5 py-4 bg-slate-50/50 shrink-0">
              <h3 className="font-bold text-sm">Detail Pengerjaan Lembur</h3>
              <button type="button" onClick={() => setDetail(null)}><HiOutlineXMark className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="p-5 overflow-y-auto text-xs space-y-4">
              {detailLoading || !detail ? (
                <p className="text-slate-400 py-8 text-center">Memuat...</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <p className="text-[10px] uppercase text-slate-400 font-bold">Karyawan</p>
                      <p className="font-semibold text-slate-800">{fmtEmployeeName(detail.overtime.employee_name)}</p>
                      {detailView.roles && <p className="text-[10px] text-slate-400">Role: {detailView.roles}</p>}
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-slate-400 font-bold">Tanggal</p>
                      <p className="font-semibold text-slate-800">{fmtDateShort(detail.overtime.overtime_date)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-slate-400 font-bold">Jam</p>
                      <p className="font-semibold text-slate-800">{fmtTime(detail.overtime.start_time)}–{fmtTime(detail.overtime.end_time)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-slate-400 font-bold">Status</p>
                      <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold", otStatusBadge(detail.overtime.status))}>
                        {otStatusLabel(detail.overtime)}
                      </span>
                    </div>
                  </div>
                  {approvers(detail.overtime).length > 0 && (
                    <div className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5 space-y-1.5">
                      <p className="text-[10px] uppercase text-slate-400 font-bold">Persetujuan</p>
                      {approvers(detail.overtime).map((a) => (
                        <div key={a.who} className="flex flex-wrap items-baseline gap-x-2 text-slate-600">
                          <span className="w-14 shrink-0 font-semibold text-slate-500">{a.who}</span>
                          <span className="font-semibold text-slate-800">{fmtEmployeeName(a.name)}</span>
                          {a.at && <span className="text-[10px] text-slate-400">{fmtDateTime(a.at)}</span>}
                          {a.who === "Leader" && detail.overtime.leader_note && <span className="w-full pl-16 text-[11px] text-slate-500">"{detail.overtime.leader_note}"</span>}
                          {a.who === "Alsa" && detail.overtime.approval_note && <span className="w-full pl-16 text-[11px] text-slate-500">"{detail.overtime.approval_note}"</span>}
                        </div>
                      ))}
                      {detail.overtime.rejection_note && <p className="text-[11px] text-rose-600">Alasan ditolak: {detail.overtime.rejection_note}</p>}
                    </div>
                  )}
                  <p className="text-slate-600"><span className="font-semibold">Alasan:</span> {detail.overtime.reason || "—"}</p>
                  <p className="text-slate-600 whitespace-pre-wrap"><span className="font-semibold">Catatan Kerja:</span> {detail.overtime.work_note || "—"}</p>

                  {detailView.teams.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[10px] uppercase text-slate-400 font-bold">Bagian / Tim yang Dikerjakan</p>
                      <FilterScroll>
                        <FilterPill active={detailStage === "all"} onClick={() => setDetailStage("all")}>Semua Bagian</FilterPill>
                        {detailView.teams.map((t) => (
                          <FilterPill key={t.stage} active={detailStage === t.stage} onClick={() => setDetailStage(t.stage)}>
                            {t.name} · {t.count} item · {t.pcs} pcs · {t.kg} kg
                          </FilterPill>
                        ))}
                      </FilterScroll>
                    </div>
                  )}

                  {detailView.outlets.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[10px] uppercase text-slate-400 font-bold">Outlet Asal Nota</p>
                      <FilterScroll>
                        <FilterPill active={detailOutlet === "all"} onClick={() => setDetailOutlet("all")}>Semua ({detailView.notaCount} nota)</FilterPill>
                        {detailView.outlets.map((o) => (
                          <FilterPill key={o.key} active={detailOutlet === o.key} onClick={() => setDetailOutlet(o.key)}>{o.name} ({o.notas.size} nota)</FilterPill>
                        ))}
                      </FilterScroll>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <div className="rounded-xl border bg-slate-50 p-2.5"><p className="text-[10px] text-slate-400 font-bold">Item</p><p className="text-lg font-bold text-slate-800">{detailView.items.length}</p></div>
                    <div className="rounded-xl border bg-sky-50 p-2.5">
                      <p className="text-[10px] text-sky-600 font-bold">Item Satuan</p>
                      <p className="text-lg font-bold text-sky-800">{detailView.satuan}</p>
                      <p className="text-[10px] text-sky-600">{detailView.satuanPcs} pcs · bukan kiloan</p>
                    </div>
                    <div className="rounded-xl border bg-slate-50 p-2.5"><p className="text-[10px] text-slate-400 font-bold">PCS</p><p className="text-lg font-bold text-slate-800">{detailView.pcs}</p></div>
                    <div className="rounded-xl border bg-slate-50 p-2.5"><p className="text-[10px] text-slate-400 font-bold">KG</p><p className="text-lg font-bold text-slate-800">{detailView.kg}</p></div>
                    <div className="rounded-xl border bg-emerald-50 p-2.5"><p className="text-[10px] text-emerald-600 font-bold">Flag Lembur</p><p className="text-lg font-bold text-emerald-800">{detailView.overtime}</p></div>
                  </div>

                  {detail.work_items.length === 0 ? (
                    <p className="text-center text-slate-400 py-6">Belum ada item dikerjakan di slot lembur ini.</p>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border">
                      <table className="w-full min-w-[720px] text-left">
                        <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
                          <tr>
                            <th className="px-3 py-2">Tgl Kerja</th>
                            <th className="px-3 py-2">Nota</th>
                            <th className="px-3 py-2">Outlet Asal</th>
                            <th className="px-3 py-2">Item</th>
                            <th className="px-3 py-2">Bagian</th>
                            <th className="px-3 py-2">Qty</th>
                            <th className="px-3 py-2">PCS</th>
                            <th className="px-3 py-2">Selesai</th>
                            <th className="px-3 py-2">Flag</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {detailView.items.map((w) => {
                            const fl = FLAG_LABEL[w.work_time_flag] || FLAG_LABEL.normal;
                            return (
                              <tr key={w.progress_id}>
                                <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{w.work_date ? fmtDateShort(w.work_date) : '—'}</td>
                                <td className="px-3 py-2">
                                  <p className="font-semibold text-slate-800">{w.order_no || w.barcode || `#${w.transaction_id}`}</p>
                                  <p className="text-[10px] text-slate-400">{w.customer_name}</p>
                                  {w.customer_address ? (
                                    <p className="text-[10px] leading-snug text-slate-400 line-clamp-2 break-words max-w-[14rem]" title={w.customer_address}>
                                      {w.customer_address}
                                    </p>
                                  ) : null}
                                </td>
                                <td className="px-3 py-2 text-slate-600">{w.source_outlet_name || "—"}</td>
                                <td className="px-3 py-2 text-slate-700">{w.service_name}</td>
                                <td className="px-3 py-2 capitalize text-slate-600">{TEAM_LABEL[w.stage] || w.stage}</td>
                                <td className="px-3 py-2">{w.qty_display} {w.qty_unit}</td>
                                <td className="px-3 py-2">{w.pcs_worked || "—"}</td>
                                <td className="px-3 py-2 text-slate-500">{fmtDateTime(w.completed_at)}</td>
                                <td className="px-3 py-2">
                                  <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold", fl.cls)}>{fl.label}</span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}

      {approveRow && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" onClick={() => setApproveRow(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b px-5 py-4 bg-slate-50/50">
              <h3 className="font-bold text-sm">Setujui Lembur</h3>
              <button type="button" onClick={() => setApproveRow(null)}><HiOutlineXMark className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <p className="text-slate-600">Karyawan: <strong className="text-slate-800">{fmtEmployeeName(approveRow.employee_name)}</strong></p>
              <p className="text-slate-500">{fmtDateShort(approveRow.overtime_date)} · {fmtTime(approveRow.start_time)}–{fmtTime(approveRow.end_time)}</p>
              <textarea value={approveNote} onChange={(e) => setApproveNote(e.target.value)} rows={3} placeholder="Catatan (opsional)..." className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-[#5f1340]" />
              <div className="flex justify-end gap-2 pt-2 border-t">
                <button type="button" onClick={() => setApproveRow(null)} className="rounded-xl border px-4 py-2 font-semibold text-slate-600">Batal</button>
                <button type="button" disabled={submitting} onClick={doApprove} className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white disabled:opacity-50">Setujui</button>
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {rejectRow && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" onClick={() => setRejectRow(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b px-5 py-4 bg-slate-50/50">
              <h3 className="font-bold text-sm">Tolak Lembur</h3>
              <button type="button" onClick={() => setRejectRow(null)}><HiOutlineXMark className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <p className="text-slate-600">Karyawan: <strong className="text-slate-800">{fmtEmployeeName(rejectRow.employee_name)}</strong></p>
              <textarea value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} rows={3} placeholder="Alasan penolakan..." className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-[#5f1340]" />
              <div className="flex justify-end gap-2 pt-2 border-t">
                <button type="button" onClick={() => setRejectRow(null)} className="rounded-xl border px-4 py-2 font-semibold text-slate-600">Batal</button>
                <button type="button" disabled={submitting} onClick={doReject} className="rounded-xl bg-rose-600 px-4 py-2 font-semibold text-white disabled:opacity-50">Tolak</button>
              </div>
            </div>
          </div>
        </div>,
        document.body)}

      {deleteRow && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" onClick={() => setDeleteRow(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b px-5 py-4 bg-slate-50/50">
              <h3 className="font-bold text-sm">Hapus Pengajuan Lembur</h3>
              <button type="button" onClick={() => setDeleteRow(null)}><HiOutlineXMark className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <p className="text-slate-600">Karyawan: <strong className="text-slate-800">{fmtEmployeeName(deleteRow.employee_name)}</strong></p>
              <p className="text-slate-500">{fmtDateShort(deleteRow.overtime_date)} · {fmtTime(deleteRow.start_time)}–{fmtTime(deleteRow.end_time)}</p>
              <p className="text-slate-600">Pengajuan ini akan dihapus dari daftar. Tindakan ini tidak bisa dibatalkan.</p>
              <div className="flex justify-end gap-2 pt-2 border-t">
                <button type="button" onClick={() => setDeleteRow(null)} className="rounded-xl border px-4 py-2 font-semibold text-slate-600">Batal</button>
                <button type="button" disabled={submitting} onClick={doDelete} className="rounded-xl bg-rose-600 px-4 py-2 font-semibold text-white disabled:opacity-50">Hapus</button>
              </div>
            </div>
          </div>
        </div>,
        document.body)}
    </div>
  );
}
