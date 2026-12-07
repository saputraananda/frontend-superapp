import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  HiOutlineArrowDownTray,
  HiOutlineArrowPath,
  HiOutlineBanknotes,
  HiOutlineClock,
  HiOutlineExclamationTriangle,
  HiOutlineMagnifyingGlass,
  HiOutlineShoppingBag,
  HiOutlineWallet,
  HiOutlineXMark,
} from "react-icons/hi2";
import { api } from "../../../../lib/api";
import useLiveRefresh from "../../hooks/useLiveRefresh";
import PageHero from "../PageHero";
import { exportTableExcel, periodLabel } from "../../utils/exportTableExcel";
import { MultiSelect } from "../HrisOutletRoleFilter";
import CutoffPeriodFilter from "../CutoffPeriodFilter";
import useCutoffPeriod from "../../hooks/useCutoffPeriod";
import { Panel, StatCard, cn, fmtDateTime, fmtDay, fmtIDR, fmtNum } from "./dashboardShared";

/**
 * Dashboard Piutang My Waschen — nota belum lunas (Outstanding + sisa DP).
 * Kartu status / umur / pengambilan & baris outlet bisa diklik untuk memfilter daftar nota;
 * setiap nota mengarah ke detail transaksi.
 */
const AGING_TEXT = {
  "0-7": "text-emerald-700 bg-emerald-50 border-emerald-200",
  "8-30": "text-amber-700 bg-amber-50 border-amber-200",
  "31-90": "text-orange-700 bg-orange-50 border-orange-200",
  "90+": "text-rose-700 bg-rose-50 border-rose-200",
};
const AGING_OPTIONS = [
  { key: "0-7", label: "0–7 hari" },
  { key: "8-30", label: "8–30 hari" },
  { key: "31-90", label: "31–90 hari" },
  { key: "90+", label: "> 90 hari" },
];
const agingKeyOf = (days) => (days <= 7 ? "0-7" : days <= 30 ? "8-30" : days <= 90 ? "31-90" : "90+");

const SORT_OPTIONS = [
  ["age_desc", "Umur terlama"],
  ["age_asc", "Umur terbaru"],
  ["remaining_desc", "Sisa terbesar"],
  ["remaining_asc", "Sisa terkecil"],
  ["date_desc", "Tanggal nota terbaru"],
  ["date_asc", "Tanggal nota terlama"],
];

function waLink(phone) {
  let d = String(phone || "").replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("0")) d = `62${d.slice(1)}`;
  else if (d.startsWith("8")) d = `62${d}`;
  return `https://wa.me/${d}`;
}

export default function ReceivablesDashboard() {
  const navigate = useNavigate();
  const [outlets, setOutlets] = useState([]);
  const [outletIds, setOutletIds] = useState([]);
  const [status, setStatus] = useState("");
  const [aging, setAging] = useState("");
  const [pickup, setPickup] = useState("");
  const [source, setSource] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("age_desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  // Tanggal nota: default cutoff bulan ini; "Semua Periode" untuk melihat piutang lama
  const cutoff = useCutoffPeriod();
  const [allPeriods, setAllPeriods] = useState(false);
  const useDates = !allPeriods || cutoff.todayOnly;
  // Centang "Hari Ini" = pakai tanggal; pilih "Semua Periode" = lepas centang Hari Ini
  useEffect(() => {
    if (cutoff.todayOnly) setAllPeriods(false);
  }, [cutoff.todayOnly]);
  const changeAllPeriods = (v) => {
    setAllPeriods(v);
    if (v && cutoff.todayOnly) cutoff.toggleToday();
  };
  const dateFrom = useDates ? cutoff.dateFrom : "";
  const dateTo = useDates ? cutoff.dateTo : "";

  useEffect(() => {
    api("/waschen/outlets").then((res) => setOutlets(res.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput.trim()), 350);
    return () => clearTimeout(id);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [outletIds, status, aging, pickup, source, search, sort, pageSize, dateFrom, dateTo]);

  const buildQuery = useCallback((extra = {}) => {
    const qs = new URLSearchParams();
    if (outletIds.length) qs.set("outletId", outletIds.join(","));
    if (status) qs.set("status", status);
    if (aging) qs.set("aging", aging);
    if (pickup) qs.set("pickup", pickup);
    if (source) qs.set("source", source);
    if (search) qs.set("search", search);
    if (dateFrom) qs.set("dateFrom", dateFrom);
    if (dateTo) qs.set("dateTo", dateTo);
    qs.set("sort", sort);
    Object.entries(extra).forEach(([k, v]) => qs.set(k, String(v)));
    return qs;
  }, [outletIds, status, aging, pickup, source, search, sort, dateFrom, dateTo]);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError("");
    }
    try {
      const res = await api(`/waschen/dashboard/receivables?${buildQuery({ page, pageSize })}`);
      setData(res.data || null);
    } catch (err) {
      if (!silent) setError(err.message || "Gagal memuat data piutang");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [buildQuery, page, pageSize]);

  useEffect(() => {
    load();
  }, [load]);
  useLiveRefresh(() => load(true));

  const s = data?.summary || {};
  const rows = data?.rows || [];
  const meta = data?.meta || { page: 1, totalPages: 1, total: 0 };
  const byOutlet = data?.byOutlet || [];
  const outletTotal = byOutlet.reduce((a, o) => a + o.remaining, 0);
  const outstanding = (data?.byStatus || []).find((b) => b.status === "Outstanding") || { nota_count: 0, remaining: 0 };
  const dp = (data?.byStatus || []).find((b) => b.status === "DP") || { nota_count: 0, remaining: 0 };
  const taken = (data?.byPickup || []).find((p) => p.key === "taken") || { nota_count: 0, remaining: 0 };
  const outletOptions = useMemo(
    () => outlets.map((o) => ({ value: String(o.id), label: `${o.outlet_code} — ${o.full_name || o.name}` })),
    [outlets],
  );
  const outletName = outletIds.length
    ? outletIds.map((id) => outlets.find((o) => String(o.id) === id)?.full_name
      || outlets.find((o) => String(o.id) === id)?.name
      || byOutlet.find((o) => String(o.outlet_id) === id)?.outlet_name
      || id).join(", ")
    : null;
  const toggleOutlet = (id) => setOutletIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const activeFilters = [
    outletIds.length > 0 && { key: "outlet", label: `Outlet: ${outletName}`, clear: () => setOutletIds([]) },
    status && { key: "status", label: status === "DP" ? "Sisa DP" : "Belum bayar", clear: () => setStatus("") },
    aging && { key: "aging", label: `Umur: ${AGING_OPTIONS.find((b) => b.key === aging)?.label || aging}`, clear: () => setAging("") },
    pickup && { key: "pickup", label: pickup === "taken" ? "Sudah diambil" : "Belum diambil", clear: () => setPickup("") },
    source && { key: "source", label: `Sumber: ${source === "pos" ? "POS" : "Smartlink"}`, clear: () => setSource("") },
    search && { key: "search", label: `Cari: ${search}`, clear: () => setSearchInput("") },
  ].filter(Boolean);

  const pageNumbers = useMemo(() => {
    const total = meta.totalPages || 1;
    const cur = meta.page || 1;
    const set = new Set([1, total, cur - 1, cur, cur + 1].filter((n) => n >= 1 && n <= total));
    const sorted = [...set].sort((a, b) => a - b);
    const out = [];
    sorted.forEach((n, i) => {
      if (i && n - sorted[i - 1] > 1) out.push(`gap-${n}`);
      out.push(n);
    });
    return out;
  }, [meta.page, meta.totalPages]);

  const downloadExcel = async () => {
    setExporting(true);
    try {
      const all = [];
      for (let pg = 1; pg <= 100; pg += 1) {
        const res = await api(`/waschen/dashboard/receivables?${buildQuery({ page: pg, pageSize: 500 })}`);
        const list = res.data?.rows || [];
        all.push(...list);
        if (!list.length || pg >= (res.data?.meta?.totalPages || 1)) break;
      }
      if (!all.length) {
        setError("Tidak ada piutang untuk diunduh dengan filter ini");
        return;
      }
      await exportTableExcel({
        title: "Piutang My Waschen",
        sheetName: "Piutang",
        fileName: `Piutang_${outletName || "Semua-outlet"}_${meta.today || ""}`,
        filters: [
          ["Per tanggal", fmtDay(meta.today)],
          ["Tanggal nota", dateFrom ? periodLabel(dateFrom, dateTo) : "Semua periode"],
          ["Outlet", outletName || "Semua outlet"],
          ["Status bayar", status === "Outstanding" ? "Belum bayar" : status || "Belum bayar + DP"],
          ["Umur", (data?.byAging || []).find((b) => b.key === aging)?.label || "Semua"],
          ["Pengambilan", pickup === "taken" ? "Sudah diambil" : pickup === "not_taken" ? "Belum diambil" : "Semua"],
          ...(source ? [["Sumber", source === "pos" ? "POS" : "Smartlink"]] : []),
          ...(search ? [["Pencarian", search]] : []),
        ],
        columns: [
          { header: "No. Nota", key: "order_no", width: 22 },
          { header: "Tanggal Nota", key: "order_date", type: "datetime", width: 18 },
          { header: "Umur (hari)", key: "age_days", type: "number", width: 11 },
          { header: "Outlet", key: "outlet_name", width: 28 },
          { header: "Customer", key: "customer_name", width: 24 },
          { header: "No. HP", key: "customer_phone", width: 16 },
          { header: "Status Bayar", key: "payment_status", width: 13, align: "center" },
          { header: "Grand Total", key: "grand_total", type: "money", width: 15 },
          { header: "Dibayar", key: "paid_amount", type: "money", width: 15 },
          { header: "Sisa Piutang", key: "remaining", type: "money", width: 15 },
          { header: "Progres (%)", key: "work_status", type: "number", width: 11 },
          { header: "Diambil", value: (r) => (r.picked_up_at ? "Sudah" : "Belum"), width: 10, align: "center" },
          { header: "Tgl Diambil", key: "picked_up_at", type: "datetime", width: 18 },
          { header: "Sumber", value: (r) => (String(r.source || "").toUpperCase() === "SMARTLINK" ? "Smartlink" : "POS"), width: 11 },
        ],
        rows: all,
        totals: {
          grand_total: all.reduce((a, r) => a + r.grand_total, 0),
          paid_amount: all.reduce((a, r) => a + r.paid_amount, 0),
          remaining: all.reduce((a, r) => a + r.remaining, 0),
        },
      });
    } catch (err) {
      setError(err.message || "Gagal mengunduh Excel");
    } finally {
      setExporting(false);
    }
  };

  const openNota = (r) => navigate(`/my-waschen/transactions/${r.id}`);

  return (
    <div className="mx-auto max-w-[100rem] space-y-4 overflow-x-hidden p-3 sm:space-y-5 sm:p-6 lg:p-8">
      <PageHero>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl lg:text-3xl">Dashboard Piutang</h1>
          <p className="mt-2 text-sm leading-6 text-white/75 sm:text-base">
            Nota belum lunas (Outstanding & sisa DP) per {fmtDay(meta.today)}
          </p>
        </div>
      </PageHero>

      {/* Filter */}
      <section className="min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto_auto]">
          <label className="relative min-w-0">
            <HiOutlineMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari no. nota, nama, atau no. HP customer..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-700 outline-none focus:border-[#5f1340]/40"
            />
          </label>
          <MultiSelect options={outletOptions} value={outletIds} onChange={setOutletIds} allLabel="Semua Outlet" unitLabel="outlet" />
          <button
            type="button"
            onClick={() => load()}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
          >
            <HiOutlineArrowPath className={cn("h-4 w-4", loading && "animate-spin")} />
            Refresh
          </button>
          <button
            type="button"
            onClick={downloadExcel}
            disabled={exporting || loading}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#5f1340] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#4d0f33] disabled:opacity-60"
          >
            <HiOutlineArrowDownTray className="h-4 w-4" />
            {exporting ? "Mengunduh..." : "Download Excel"}
          </button>
        </div>

        <CutoffPeriodFilter
          cutoff={cutoff}
          allowAll
          showAll={allPeriods}
          onShowAllChange={changeAllPeriods}
          allLabel="Semua Periode"
          periodBadgePrefix="Tanggal nota"
          showToday
        />

        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          <FilterSelect label="Status bayar" value={status} onChange={setStatus}>
            <option value="">Semua</option>
            <option value="Outstanding">Belum bayar</option>
            <option value="DP">DP</option>
          </FilterSelect>
          <FilterSelect label="Umur piutang" value={aging} onChange={setAging}>
            <option value="">Semua</option>
            {(data?.byAging || AGING_OPTIONS).map((b) => (
              <option key={b.key} value={b.key}>{b.label}{b.nota_count != null ? ` (${fmtNum(b.nota_count)})` : ""}</option>
            ))}
          </FilterSelect>
          <FilterSelect label="Pengambilan" value={pickup} onChange={setPickup}>
            <option value="">Semua</option>
            <option value="not_taken">Belum diambil</option>
            <option value="taken">Sudah diambil</option>
          </FilterSelect>
          <FilterSelect label="Sumber" value={source} onChange={setSource}>
            <option value="">Semua</option>
            <option value="pos">Nota POS</option>
            <option value="smartlink">Smartlink (lama)</option>
          </FilterSelect>
          <FilterSelect label="Urutkan" value={sort} onChange={setSort} className="col-span-2 lg:col-span-1">
            {SORT_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </FilterSelect>
        </div>

        {activeFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {activeFilters.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={f.clear}
                className="inline-flex items-center gap-1 rounded-full border border-[#5f1340]/20 bg-[#5f1340]/5 px-3 py-1 text-[11px] font-bold text-[#5f1340] hover:bg-[#5f1340]/10"
              >
                {f.label}
                <HiOutlineXMark className="h-3.5 w-3.5" />
              </button>
            ))}
            <button
              type="button"
              onClick={() => { setOutletIds([]); setStatus(""); setAging(""); setPickup(""); setSource(""); setSearchInput(""); }}
              className="text-[11px] font-bold text-slate-500 underline-offset-2 hover:underline"
            >
              Hapus semua filter
            </button>
          </div>
        )}
      </section>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <HiOutlineExclamationTriangle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="space-y-4 animate-pulse">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => <div key={i} className="h-24 rounded-2xl bg-slate-200" />)}
          </div>
          <div className="h-48 rounded-2xl bg-slate-200" />
          <div className="h-96 rounded-2xl bg-slate-200" />
        </div>
      ) : data && (
        <>
          {/* Ringkasan (klik = filter) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={HiOutlineBanknotes}
              label="Total Piutang"
              value={fmtIDR(s.remaining)}
              sub={`${fmtNum(s.nota_count)} nota`}
              tone="from-rose-600 to-red-700"
              active={!status && !pickup}
              onClick={() => { setStatus(""); setPickup(""); }}
            />
            <StatCard
              icon={HiOutlineClock}
              label="Belum Bayar"
              value={fmtIDR(outstanding.remaining)}
              sub={`${fmtNum(outstanding.nota_count)} nota`}
              tone="from-amber-500 to-orange-600"
              active={status === "Outstanding"}
              onClick={() => setStatus(status === "Outstanding" ? "" : "Outstanding")}
            />
            <StatCard
              icon={HiOutlineWallet}
              label="Sisa DP"
              value={fmtIDR(dp.remaining)}
              sub={`${fmtNum(dp.nota_count)} nota`}
              tone="from-sky-600 to-blue-700"
              active={status === "DP"}
              onClick={() => setStatus(status === "DP" ? "" : "DP")}
            />
            <StatCard
              icon={HiOutlineShoppingBag}
              label="Sudah Diambil"
              value={fmtIDR(taken.remaining)}
              sub={`${fmtNum(taken.nota_count)} nota belum lunas`}
              tone="from-[#5f1340] to-[#3d0728]"
              active={pickup === "taken"}
              onClick={() => setPickup(pickup === "taken" ? "" : "taken")}
            />
          </div>

          {/* Per outlet */}
          <Panel title="Piutang Per Outlet" subtitle="Klik baris untuk memilih / melepas outlet">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="whitespace-nowrap border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="pb-3 pr-4">Outlet</th>
                    <th className="pb-3 pr-4 text-right">Nota</th>
                    <th className="pb-3 pr-4 text-right">Sisa Piutang</th>
                    <th className="pb-3 pr-4 text-right">&gt; 30 Hari</th>
                    <th className="pb-3 text-right">Sudah Diambil</th>
                  </tr>
                </thead>
                <tbody>
                  {byOutlet.map((o) => {
                    const active = outletIds.includes(String(o.outlet_id));
                    return (
                      <tr
                        key={o.outlet_id}
                        onClick={() => toggleOutlet(String(o.outlet_id))}
                        className={cn("cursor-pointer border-b border-slate-100 transition hover:bg-slate-50", active && "bg-[#5f1340]/5")}
                      >
                        <td className="whitespace-nowrap py-3 pr-4 font-semibold text-slate-800" title={o.outlet_name}>
                          {String(o.outlet_name).replace(/^Waschen Laundry\s+/i, "")}
                        </td>
                        <td className="py-3 pr-4 text-right tabular-nums text-slate-600">{fmtNum(o.nota_count)}</td>
                        <td className="whitespace-nowrap py-3 pr-4 text-right font-bold tabular-nums text-rose-600">{fmtIDR(o.remaining)}</td>
                        <td className="whitespace-nowrap py-3 pr-4 text-right tabular-nums text-slate-600">{fmtIDR(o.remaining_over_30)}</td>
                        <td className="whitespace-nowrap py-3 text-right tabular-nums text-slate-600">{fmtIDR(o.remaining_taken)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                {byOutlet.length > 1 && (
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 font-bold text-slate-800">
                      <td className="pt-3 pr-4">Total</td>
                      <td className="pt-3 pr-4 text-right tabular-nums">{fmtNum(byOutlet.reduce((a, o) => a + o.nota_count, 0))}</td>
                      <td className="whitespace-nowrap pt-3 pr-4 text-right tabular-nums text-rose-600">{fmtIDR(outletTotal)}</td>
                      <td className="whitespace-nowrap pt-3 pr-4 text-right tabular-nums">{fmtIDR(byOutlet.reduce((a, o) => a + o.remaining_over_30, 0))}</td>
                      <td className="whitespace-nowrap pt-3 text-right tabular-nums">{fmtIDR(byOutlet.reduce((a, o) => a + o.remaining_taken, 0))}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </Panel>

          {/* Daftar nota */}
          <Panel
            title="Daftar Nota Belum Lunas"
            subtitle={`${fmtNum(meta.total)} nota${activeFilters.length ? " sesuai filter" : ""} · klik nota untuk membuka detail`}
          >
            <div className="relative" aria-busy={loading}>
              {loading && (
                <div className="absolute inset-0 z-10 flex items-start justify-center bg-white/60 pt-12">
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#5f1340]/15 bg-white px-4 py-2 text-xs font-bold text-[#5f1340] shadow">
                    <HiOutlineArrowPath className="h-4 w-4 animate-spin" /> Memuat…
                  </span>
                </div>
              )}

              {rows.length === 0 ? (
                <p className="py-10 text-center text-xs font-semibold text-slate-400">Tidak ada piutang sesuai filter.</p>
              ) : (
                <>
                  {/* Mobile */}
                  <div className="flex flex-col gap-3 lg:hidden">
                    {rows.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => openNota(r)}
                        className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-[#5f1340]/30"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="break-all font-mono text-sm font-black text-[#5f1340]">{r.order_no}</p>
                            <p className="text-[11px] text-slate-500">{fmtDateTime(r.order_date)} · {r.outlet_name}</p>
                          </div>
                          <AgeBadge days={r.age_days} />
                        </div>
                        <p className="text-sm font-bold text-slate-800">{r.customer_name || "-"}</p>
                        <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px]">
                          <div><p className="text-slate-400">Total</p><p className="font-semibold text-slate-700">{fmtIDR(r.grand_total)}</p></div>
                          <div><p className="text-slate-400">Dibayar</p><p className="font-semibold text-slate-700">{fmtIDR(r.paid_amount)}</p></div>
                          <div><p className="text-slate-400">Sisa</p><p className="font-extrabold text-rose-600">{fmtIDR(r.remaining)}</p></div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <PayBadge status={r.payment_status} />
                          <PickupBadge r={r} />
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">Progres {Math.round(r.work_status)}%</span>
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Desktop */}
                  <div className="hidden overflow-x-auto lg:block">
                    <table className="w-full min-w-[1100px] text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          <th className="pb-3 pr-3">No. Nota</th>
                          <th className="pb-3 pr-3">Tanggal Nota</th>
                          <th className="pb-3 pr-3 text-center">Umur</th>
                          <th className="pb-3 pr-3">Outlet</th>
                          <th className="pb-3 pr-3">Customer</th>
                          <th className="pb-3 pr-3 text-right">Total</th>
                          <th className="pb-3 pr-3 text-right">Dibayar</th>
                          <th className="pb-3 pr-3 text-right">Sisa</th>
                          <th className="pb-3 pr-3 text-center">Status</th>
                          <th className="pb-3 pr-3 text-center">Progres</th>
                          <th className="pb-3 text-center">Diambil</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r.id} onClick={() => openNota(r)} className="cursor-pointer border-b border-slate-50 transition hover:bg-[#5f1340]/[0.03]">
                            <td className="py-3 pr-3">
                              <Link
                                to={`/my-waschen/transactions/${r.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="font-mono text-xs font-black text-[#5f1340] hover:underline"
                              >
                                {r.order_no}
                              </Link>
                              {String(r.source || "").toUpperCase() === "SMARTLINK" && (
                                <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">Smartlink</span>
                              )}
                            </td>
                            <td className="whitespace-nowrap py-3 pr-3 text-xs text-slate-600">{fmtDateTime(r.order_date)}</td>
                            <td className="py-3 pr-3 text-center"><AgeBadge days={r.age_days} /></td>
                            <td className="max-w-[180px] truncate py-3 pr-3 text-xs text-slate-600" title={r.outlet_name}>{r.outlet_name}</td>
                            <td className="py-3 pr-3">
                              <p className="max-w-[200px] truncate text-xs font-bold text-slate-800" title={r.customer_name}>{r.customer_name || "-"}</p>
                              {waLink(r.customer_phone) ? (
                                <a
                                  href={waLink(r.customer_phone)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="font-mono text-[11px] text-emerald-700 hover:underline"
                                  title="Chat WhatsApp"
                                >
                                  {r.customer_phone}
                                </a>
                              ) : (
                                <p className="text-[11px] text-slate-400">-</p>
                              )}
                            </td>
                            <td className="whitespace-nowrap py-3 pr-3 text-right text-xs text-slate-600">{fmtIDR(r.grand_total)}</td>
                            <td className="whitespace-nowrap py-3 pr-3 text-right text-xs text-slate-600">{fmtIDR(r.paid_amount)}</td>
                            <td className="whitespace-nowrap py-3 pr-3 text-right text-sm font-extrabold text-rose-600">{fmtIDR(r.remaining)}</td>
                            <td className="py-3 pr-3 text-center"><PayBadge status={r.payment_status} /></td>
                            <td className="py-3 pr-3 text-center text-xs font-bold text-slate-600">{Math.round(r.work_status)}%</td>
                            <td className="py-3 text-center"><PickupBadge r={r} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            {/* Paginasi */}
            <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-3 text-[11px] font-bold text-slate-500 sm:flex-row sm:items-center sm:justify-between">
              <span>
                Menampilkan {rows.length ? (meta.page - 1) * meta.pageSize + 1 : 0}–{(meta.page - 1) * meta.pageSize + rows.length} dari {fmtNum(meta.total)} nota
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="mr-2 flex items-center gap-1.5">
                  Baris
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-slate-600"
                  >
                    {[25, 50, 100, 200].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
                <button
                  type="button"
                  disabled={meta.page <= 1 || loading}
                  onClick={() => setPage(meta.page - 1)}
                  className="rounded-lg bg-[#5f1340]/10 px-2.5 py-1 text-[#5f1340] hover:bg-[#5f1340]/20 disabled:opacity-40"
                >
                  ‹ Sebelumnya
                </button>
                {pageNumbers.map((n) => (typeof n === "string" ? (
                  <span key={n} className="px-1">…</span>
                ) : (
                  <button
                    key={n}
                    type="button"
                    disabled={loading}
                    onClick={() => setPage(n)}
                    className={cn(
                      "min-w-[28px] rounded-lg px-2 py-1",
                      n === meta.page ? "bg-[#5f1340] text-white" : "bg-[#5f1340]/10 text-[#5f1340] hover:bg-[#5f1340]/20",
                    )}
                  >
                    {n}
                  </button>
                )))}
                <button
                  type="button"
                  disabled={meta.page >= meta.totalPages || loading}
                  onClick={() => setPage(meta.page + 1)}
                  className="rounded-lg bg-[#5f1340]/10 px-2.5 py-1 text-[#5f1340] hover:bg-[#5f1340]/20 disabled:opacity-40"
                >
                  Berikutnya ›
                </button>
              </div>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}

function AgeBadge({ days }) {
  const key = agingKeyOf(Number(days) || 0);
  return (
    <span className={cn("inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold", AGING_TEXT[key])}>
      {fmtNum(days)} hari
    </span>
  );
}

function PayBadge({ status }) {
  return status === "DP" ? (
    <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">DP</span>
  ) : (
    <span className="inline-flex rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">Outstanding</span>
  );
}

function PickupBadge({ r }) {
  return r.picked_up_at ? (
    <span className="inline-flex whitespace-nowrap rounded-full border border-[#5f1340]/20 bg-[#5f1340]/5 px-2 py-0.5 text-[10px] font-bold text-[#5f1340]" title={fmtDateTime(r.picked_up_at)}>
      Sudah diambil
    </span>
  ) : (
    <span className="inline-flex whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">Belum</span>
  );
}

function FilterSelect({ label, value, onChange, children, className = "" }) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#5f1340]/40"
      >
        {children}
      </select>
    </label>
  );
}
