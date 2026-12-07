import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  HiOutlineArrowPath,
  HiOutlineBanknotes,
  HiOutlineChatBubbleLeftEllipsis,
  HiOutlineClipboardDocumentList,
  HiOutlineClock,
  HiOutlineExclamationTriangle,
  HiOutlineMagnifyingGlass,
  HiOutlineScale,
  HiOutlineShoppingBag,
  HiOutlineWallet,
} from "react-icons/hi2";
import { api } from "../../../../lib/api";
import PageHero from "../PageHero";
import { MONTH_OPTIONS, currentCutoffPeriod, cutoffRange, cutoffYearOptions, toDateInput } from "../../utils/cutoffPeriod";
import { MultiSelect } from "../HrisOutletRoleFilter";
import { fmtEmployeeName } from "../../utils/hrisUtils";
import { Panel, StatCard, cn, fmtDateTime, fmtDay, fmtIDR, fmtNum } from "./dashboardShared";
import OperationalDetailModal, { ItemList, STATUS_TONE, fmtKgRound as fmtKg, fmtKg as fmtKgExact } from "./OperationalDetailModal";
import { BACK_STATE, PAGE_KEY, getCached, setCached } from "./opsState";
import DropPointPanel from "./DropPointPanel";
import { rememberPage, useRestoreScroll, useSavedPage } from "../../hooks/usePageMemory";

/**
 * Dashboard Operasional My Waschen — menjawab cepat per outlet & periode:
 * berapa nota (express/reguler), Kg, satuan, komplain, petty cash keluar, revenue;
 * cucian sedang di tahap mana, siapa yang mengerjakan, dan lacak nota / item.
 */

const ITEM_TABS = [
  { key: "all", label: "Semua" },
  { key: "proses", label: "Dalam Proses" },
  { key: "siap", label: "Siap" },
  { key: "selesai", label: "Selesai" },
  { key: "terlambat", label: "Terlambat" },
  { key: "hold", label: "Ditahan" },
];

function KgTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-bold text-slate-700">{fmtDay(label)}</p>
      <p className="text-slate-600">Kg masuk: <b className="text-slate-800">{fmtKg(d.kg_in)}</b></p>
      <p className="text-slate-600">Nota: <b className="text-slate-800">{fmtNum(d.nota_count)}</b> · Satuan: <b className="text-slate-800">{fmtNum(d.non_kg_in)}</b></p>
      <div className="mt-1 border-t border-slate-100 pt-1 text-slate-500">
        <p>Dicuci {fmtKg(d.kg_washing)} · Disetrika {fmtKg(d.kg_ironing)}</p>
        <p>Dipacking {fmtKg(d.kg_packing)}</p>
      </div>
    </div>
  );
}

const DATE_MODES = [
  { key: "cutoff", label: "Cutoff" },
  { key: "today", label: "Hari Ini" },
  { key: "date", label: "1 Tanggal" },
  { key: "range", label: "Rentang" },
];
const FIELD = "block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#5f1340]/40 focus:ring-2 focus:ring-[#5f1340]/10";
const LABEL = "text-[10px] font-bold uppercase tracking-wider text-slate-400";

/** Filter tanggal: Cutoff bulanan · Hari ini · 1 tanggal · Rentang tanggal. */
function useDateFilter(init = {}) {
  const today = toDateInput(new Date());
  const cur = currentCutoffPeriod();
  const [mode, setMode] = useState(init.mode || "cutoff");
  const [year, setYear] = useState(init.year || cur.year);
  const [month, setMonth] = useState(init.month || cur.month);
  const [single, setSingle] = useState(init.single || today);
  const [range, setRange] = useState(init.range || { from: today, to: today });

  let dateFrom;
  let dateTo;
  if (mode === "today") { dateFrom = today; dateTo = today; }
  else if (mode === "date") { dateFrom = single; dateTo = single; }
  else if (mode === "range") { dateFrom = range.from; dateTo = range.to; }
  else ({ dateFrom, dateTo } = cutoffRange(year, month));

  const setFrom = (v) => setRange((r) => ({ from: v, to: !r.to || v > r.to ? v : r.to }));
  const setTo = (v) => setRange((r) => ({ to: v, from: !r.from || v < r.from ? v : r.from }));

  return { mode, setMode, year, setYear, month, setMonth, single, setSingle, range, setFrom, setTo, dateFrom, dateTo, today };
}

function DateFilter({ f }) {
  const years = [...new Set([...cutoffYearOptions(), f.year])].sort((a, b) => b - a);
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
      <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 sm:inline-grid sm:w-auto">
        {DATE_MODES.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => f.setMode(m.key)}
            className={cn(
              "rounded-lg px-3 py-2 text-xs font-bold transition",
              f.mode === m.key ? "bg-[#5f1340] text-white shadow-sm" : "text-slate-600 hover:bg-white",
            )}
          >
            {m.label}
          </button>
        ))}
      </div>
      {f.mode === "cutoff" && (
        <div className="grid grid-cols-2 gap-2 sm:w-80">
          <label className={LABEL}>
            Bulan (Cutoff)
            <select value={f.month} onChange={(e) => f.setMonth(Number(e.target.value))} className={cn(FIELD, "mt-1")}>
              {MONTH_OPTIONS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </label>
          <label className={LABEL}>
            Tahun
            <select value={f.year} onChange={(e) => f.setYear(Number(e.target.value))} className={cn(FIELD, "mt-1")}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
        </div>
      )}
      {f.mode === "date" && (
        <label className={cn(LABEL, "sm:w-52")}>
          Tanggal
          <input type="date" value={f.single} max={f.today} onChange={(e) => e.target.value && f.setSingle(e.target.value)} className={cn(FIELD, "mt-1")} />
        </label>
      )}
      {f.mode === "range" && (
        <div className="grid grid-cols-2 gap-2 sm:w-[26rem]">
          <label className={LABEL}>
            Dari
            <input type="date" value={f.range.from} onChange={(e) => e.target.value && f.setFrom(e.target.value)} className={cn(FIELD, "mt-1")} />
          </label>
          <label className={LABEL}>
            Sampai
            <input type="date" value={f.range.to} min={f.range.from} onChange={(e) => e.target.value && f.setTo(e.target.value)} className={cn(FIELD, "mt-1")} />
          </label>
        </div>
      )}
    </div>
  );
}

export default function OperationalDashboard() {
  const navigate = useNavigate();
  // Kembali dari Detail Transaksi (back) → filter, modal & scroll dipulihkan; dari menu → mulai bersih
  const saved = useSavedPage(PAGE_KEY);
  const dateFilter = useDateFilter(saved.date);
  const { dateFrom, dateTo } = dateFilter;
  const [outlets, setOutlets] = useState([]);
  const [outletIds, setOutletIds] = useState(saved.outletIds || []);
  const outletOptions = useMemo(
    () => outlets.map((o) => ({ value: String(o.id), label: `${o.outlet_code} — ${o.full_name || o.name}` })),
    [outlets],
  );
  const [data, setData] = useState(() => getCached(`/waschen/dashboard/operational?${buildQs(saved.outletIds || [], saved.serviceIds || [], dateFilter.dateFrom, dateFilter.dateTo)}`) || null);
  const [loading, setLoading] = useState(!data);
  const [error, setError] = useState("");

  // Filter layanan (Master Layanan)
  const [services, setServices] = useState([]);
  const [serviceIds, setServiceIds] = useState(saved.serviceIds || []);
  const serviceOptions = useMemo(
    () => services.map((sv) => ({ value: String(sv.id), label: sv.name, hint: sv.category_name || "" })),
    [services],
  );
  const serviceFiltered = serviceIds.length > 0;

  useEffect(() => {
    api("/waschen/outlets").then((res) => setOutlets(res.data || [])).catch(() => {});
    api("/waschen/services?isActive=1&sortBy=name&sortDir=asc").then((res) => setServices(res.data || [])).catch(() => {});
  }, []);

  const baseQs = useCallback(
    () => buildQs(outletIds, serviceIds, dateFrom, dateTo),
    [outletIds, serviceIds, dateFrom, dateTo],
  );

  const load = useCallback(async (silent = false) => {
    const url = `/waschen/dashboard/operational?${baseQs()}`;
    const cached = getCached(url);
    if (cached) {
      setData(cached);
      silent = true; // sudah ada tampilan, perbarui diam-diam
    }
    if (!silent) {
      setLoading(true);
      setError("");
    }
    try {
      const res = await api(url);
      setData(res.data || null);
      if (res.data) setCached(url, res.data);
    } catch (err) {
      if (!silent) {
        setError(err.message || "Gagal memuat dashboard operasional");
        setData(null);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [baseQs]);

  useEffect(() => {
    load();
  }, [load]);
  // Muat ulang diam-diam tiap 1 menit (query cukup berat untuk 5 detik)
  useEffect(() => {
    const id = window.setInterval(() => { if (!document.hidden) load(true); }, 60000);
    return () => window.clearInterval(id);
  }, [load]);

  /* ── Lacak nota / item ─────────────────────────────── */
  const itemsRef = useRef(null);
  const sl = saved.lacak || {};
  const [tab, setTab] = useState(sl.tab || "all");
  const [status, setStatus] = useState(sl.status || "");
  const [backlog, setBacklog] = useState(Boolean(sl.backlog));
  const [search, setSearch] = useState(sl.search || "");
  const [debounced, setDebounced] = useState((sl.search || "").trim());
  const [page, setPage] = useState(sl.page || 1);
  const [items, setItems] = useState({ items: [], total: 0, total_kg: 0, pageSize: 25 });
  const [itemsLoading, setItemsLoading] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(search.trim()), 400);
    return () => window.clearTimeout(t);
  }, [search]);
  // Reset ke hal 1 saat filter berubah (bukan saat pertama tampil, agar halaman yang dipulihkan tidak hilang)
  const firstPageReset = useRef(true);
  useEffect(() => {
    if (firstPageReset.current) { firstPageReset.current = false; return; }
    setPage(1);
  }, [tab, status, backlog, debounced, outletIds, serviceIds, dateFrom, dateTo]);

  useEffect(() => {
    let cancel = false;
    const qs = baseQs();
    if (tab !== "all") qs.set("group", tab);
    if (status) qs.set("status", status);
    if (backlog) qs.set("backlog", "1");
    if (debounced) qs.set("search", debounced);
    qs.set("page", String(page));
    qs.set("pageSize", "25");
    const url = `/waschen/dashboard/operational/items?${qs}`;
    const cached = getCached(url);
    if (cached) setItems(cached);
    else setItemsLoading(true);
    api(url)
      .then((res) => { if (!cancel) { setItems(res.data || { items: [], total: 0 }); if (res.data) setCached(url, res.data); } })
      .catch(() => { if (!cancel) setItems({ items: [], total: 0, total_kg: 0, pageSize: 25 }); })
      .finally(() => { if (!cancel) setItemsLoading(false); });
    return () => { cancel = true; };
  }, [baseQs, tab, status, backlog, debounced, page]);


  const [modal, setModalRaw] = useState(saved.modal || null);
  // State di dalam modal (tab, cari, halaman, scroll) — dilaporkan modal, ikut disimpan saat buka detail
  const modalStateRef = useRef(saved.modal ? saved.modalState || {} : {});
  const setModal = useCallback((cfg) => {
    modalStateRef.current = {};
    setModalRaw(cfg);
  }, []);
  const modalQs = useMemo(() => baseQs().toString(), [baseQs]);
  const ITEM_STATUS_TABS = [
    { key: "proses", label: "Dalam Proses", params: { group: "proses" } },
    { key: "terlambat", label: "Terlambat", params: { group: "terlambat" } },
    { key: "hold", label: "Ditahan", params: { group: "hold" } },
  ];

  // Cari nama karyawan (panel Siapa yang Mengerjakan) — mengikuti filter outlet, layanan & tanggal
  const [workerSearch, setWorkerSearch] = useState(saved.workerSearch || "");

  /** Buka Detail Transaksi; simpan seluruh tampilan agar tombol Kembali memulihkannya. */
  const openTransaction = (orderNo) => {
    if (!orderNo) return;
    rememberPage(PAGE_KEY, {
      date: { mode: dateFilter.mode, year: dateFilter.year, month: dateFilter.month, single: dateFilter.single, range: dateFilter.range },
      outletIds,
      serviceIds,
      lacak: { tab, status, backlog, search, page },
      workerSearch,
      modal,
      modalState: modal ? modalStateRef.current : null,
    });
    navigate(`/my-waschen/transactions/${encodeURIComponent(orderNo)}`, { state: BACK_STATE });
  };
  useRestoreScroll(saved.scroll, Boolean(data) && !itemsLoading, data);
  const shownWorkers = useMemo(() => {
    const q = workerSearch.trim().toLowerCase();
    const list = data?.workers || [];
    if (!q) return list;
    return list.filter((w) => [w.employee_name, fmtEmployeeName(w.employee_name)].some((v) => String(v || "").toLowerCase().includes(q)));
  }, [data, workerSearch]);
  const shownWorkerTotals = useMemo(
    () => shownWorkers.reduce((a, w) => ({ items: a.items + (Number(w.items) || 0), kg: a.kg + (Number(w.kg) || 0) }), { items: 0, kg: 0 }),
    [shownWorkers],
  );

  const s = data?.summary || {};
  const days = (data?.daily || []).length || 1;
  const outletRows = data?.outlets || [];
  const totalPages = Math.max(1, Math.ceil((items.total || 0) / (items.pageSize || 25)));
  const periodLabel = dateFrom === dateTo ? fmtDay(dateFrom) : `${fmtDay(dateFrom)} – ${fmtDay(dateTo)}`;

  return (
    <div className="mx-auto max-w-[100rem] space-y-4 overflow-x-hidden p-3 sm:space-y-5 sm:p-6 lg:p-8">
      <PageHero>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl lg:text-3xl">Dashboard Operasional</h1>
          <p className="mt-2 text-sm leading-6 text-white/75 sm:text-base">
            Kg & nota masuk, posisi pengerjaan, siapa yang mengerjakan, komplain & petty cash per outlet
          </p>
        </div>
      </PageHero>

      <section className="min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4 lg:p-5">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:gap-3">
          <div className="min-w-0">
            <p className={LABEL}>Outlet</p>
            <MultiSelect className="mt-1" options={outletOptions} value={outletIds} onChange={setOutletIds} allLabel="Semua Outlet" unitLabel="outlet" />
          </div>
          <div className="min-w-0">
            <p className={LABEL}>Layanan</p>
            <MultiSelect className="mt-1" options={serviceOptions} value={serviceIds} onChange={setServiceIds} allLabel="Semua Layanan" unitLabel="layanan" searchable />
          </div>
          <button
            type="button"
            onClick={() => load()}
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-1.5 self-end rounded-xl bg-[#5f1340] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#4d0f34] disabled:opacity-60 sm:w-auto"
          >
            <HiOutlineArrowPath className={cn("h-4 w-4", loading && "animate-spin")} />
            Refresh
          </button>
        </div>
        <DateFilter f={dateFilter} />
        {serviceFiltered && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] text-sky-900">
            <span>
              Filter layanan aktif: Kg, satuan, posisi pengerjaan & karyawan hanya item layanan terpilih ·
              nota & revenue = nota yang berisi layanan tsb · petty cash & komplain tidak terfilter layanan.
            </span>
            <button
              type="button"
              onClick={() => setServiceIds([])}
              className="ml-auto rounded-lg border border-sky-300 bg-white px-2.5 py-1 font-semibold text-sky-800 hover:bg-sky-100"
            >
              Hapus filter layanan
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
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => <div key={i} className="h-24 rounded-2xl bg-slate-200" />)}
          </div>
          <div className="h-72 rounded-2xl bg-slate-200" />
        </div>
      ) : data && (
        <>
          {/* ── Ringkasan periode ── */}
          <div>
            <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Ringkasan {periodLabel}{outletIds.length === 1 ? ` · ${outletRows[0]?.outlet_name || ""}` : outletIds.length ? ` · ${outletIds.length} outlet` : " · semua outlet"}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
              <StatCard
                onClick={() => setModal({ kind: "detail", type: "nota", title: "Nota Masuk" })}
                icon={HiOutlineClipboardDocumentList}
                label="Nota Masuk"
                value={fmtNum(s.nota_count)}
                sub={`Express ${fmtNum(s.express_count)} · Reguler ${fmtNum(s.regular_count)} · Antar ${fmtNum(s.delivery_count)}`}
              />
              <StatCard
                onClick={() => setModal({ kind: "items", title: "Item Kiloan", params: { unit: "kg" } })}
                icon={HiOutlineScale}
                label="Total Kiloan"
                value={fmtKg(s.kg)}
                sub={`Rata-rata ${fmtKg(s.kg / days)} / hari`}
                tone="from-sky-500 to-blue-700"
              />
              <StatCard
                onClick={() => setModal({ kind: "items", title: "Item Satuan", params: { unit: "satuan" } })}
                icon={HiOutlineShoppingBag}
                label="Total Satuan"
                value={`${fmtNum(s.non_kg_qty)} pcs`}
                sub={`${fmtNum(s.item_count)} baris item · pcs/pasang/stel/m²`}
                tone="from-violet-500 to-purple-700"
              />
              <StatCard
                onClick={() => setModal({ kind: "detail", type: "revenue", title: "Pembayaran Masuk (Revenue)" })}
                icon={HiOutlineBanknotes}
                label="Revenue"
                value={fmtIDR(s.revenue)}
                sub="Uang masuk pembayaran (sama Dashboard Revenue)"
                tone="from-emerald-500 to-teal-600"
              />
              <StatCard
                icon={HiOutlineClock}
                label="Belum Selesai Dikerjakan"
                value={`${fmtNum(s.backlog_items)} item`}
                sub={<span className="whitespace-normal">{fmtKg(s.backlog_kg)} · <b className={s.backlog_late ? "text-rose-600" : ""}>{fmtNum(s.backlog_late)} lewat estimasi</b> · semua tanggal</span>}
                tone={s.backlog_late ? "from-rose-500 to-red-600" : "from-slate-500 to-slate-700"}
                onClick={() => setModal({
                  kind: "items",
                  title: "Belum Selesai Dikerjakan",
                  subtitle: "Semua tanggal · paling lama di atas",
                  params: { backlog: "1" },
                  tabs: ITEM_STATUS_TABS,
                })}
              />
              <StatCard
                icon={HiOutlineClipboardDocumentList}
                label="Siap / Selesai"
                value={`${fmtNum(s.ready_items)} / ${fmtNum(s.done_items)} item`}
                sub={`Dari nota periode ini · ${fmtNum(s.process_items)} masih diproses${s.hold_items ? ` · ${fmtNum(s.hold_items)} ditahan` : ""}`}
                tone="from-emerald-500 to-green-700"
                onClick={() => setModal({
                  kind: "items",
                  title: "Status Item Nota Periode Ini",
                  tabs: [
                    { key: "siap", label: "Siap", params: { group: "siap" } },
                    { key: "selesai", label: "Selesai", params: { group: "selesai" } },
                    ...ITEM_STATUS_TABS,
                  ],
                })}
              />
              <StatCard
                onClick={() => setModal({ kind: "detail", type: "complaint", title: "Komplain" })}
                icon={HiOutlineChatBubbleLeftEllipsis}
                label="Komplain"
                value={fmtNum(s.complaint_count)}
                sub={s.complaint_count ? `${fmtNum(s.complaint_open)} belum selesai` : "Tidak ada komplain"}
                tone={s.complaint_open ? "from-amber-500 to-orange-600" : "from-slate-400 to-slate-500"}
              />
              <StatCard
                onClick={() => setModal({ kind: "detail", type: "petty", title: "Petty Cash" })}
                icon={HiOutlineWallet}
                label="Petty Cash Keluar"
                value={fmtIDR(s.petty_out)}
                sub={<span className="whitespace-normal">{fmtNum(s.petty_out_count)} catatan{s.petty_pending ? ` · ${fmtIDR(s.petty_pending)} belum ACC` : ""} · Masuk {fmtIDR(s.petty_in)}</span>}
                tone="from-amber-500 to-orange-600"
              />
            </div>
          </div>

          {/* ── Per outlet ── */}
          <Panel title="Per Outlet" subtitle={`${periodLabel} · klik outlet untuk lihat outlet itu saja`}>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-4 font-semibold">Outlet</th>
                    <th className="py-2 pr-4 text-right font-semibold">Nota</th>
                    <th className="py-2 pr-4 text-right font-semibold">Express</th>
                    <th className="py-2 pr-4 text-right font-semibold">Reguler</th>
                    <th className="py-2 pr-4 text-right font-semibold">Kiloan</th>
                    <th className="py-2 pr-4 text-right font-semibold">Satuan</th>
                    <th className="py-2 pr-4 text-right font-semibold">Belum Selesai</th>
                    <th className="py-2 pr-4 text-right font-semibold">Komplain</th>
                    <th className="py-2 pr-4 text-right font-semibold">Petty Keluar</th>
                    <th className="py-2 text-right font-semibold">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {outletRows.map((o) => (
                    <tr
                      key={o.outlet_id}
                      onClick={() => setOutletIds([String(o.outlet_id)])}
                      className="cursor-pointer hover:bg-slate-50"
                    >
                      <td className="py-2.5 pr-4">
                        <p className="font-semibold text-slate-800">{o.outlet_name}</p>
                        <p className="text-[11px] text-slate-400">{o.outlet_code}</p>
                      </td>
                      <td className="py-2.5 pr-4 text-right font-bold tabular-nums text-slate-800">{fmtNum(o.nota_count)}</td>
                      <td className="py-2.5 pr-4 text-right tabular-nums text-slate-600">{fmtNum(o.express_count)}</td>
                      <td className="py-2.5 pr-4 text-right tabular-nums text-slate-600">{fmtNum(o.regular_count)}</td>
                      <td className="py-2.5 pr-4 text-right font-bold tabular-nums text-sky-700">{fmtKg(o.kg)}</td>
                      <td className="py-2.5 pr-4 text-right tabular-nums text-slate-600">{fmtNum(o.non_kg_qty)} pcs</td>
                      <td className="py-2.5 pr-4 text-right tabular-nums">
                        <span className="text-slate-700">{fmtNum(o.backlog_items)}</span>
                        {o.backlog_late > 0 && <span className="ml-1 text-[11px] font-semibold text-rose-600">({fmtNum(o.backlog_late)} telat)</span>}
                      </td>
                      <td className={cn("py-2.5 pr-4 text-right tabular-nums", o.complaint_count ? "font-bold text-amber-700" : "text-slate-400")}>
                        {fmtNum(o.complaint_count)}
                      </td>
                      <td className="py-2.5 pr-4 text-right tabular-nums text-slate-700">{fmtIDR(o.petty_out)}</td>
                      <td className="py-2.5 text-right font-semibold tabular-nums text-slate-800">{fmtIDR(o.revenue)}</td>
                    </tr>
                  ))}
                  {!outletRows.length && (
                    <tr><td colSpan={10} className="py-8 text-center text-xs text-slate-400">Belum ada data</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {/* HP: kartu per outlet */}
            <div className="grid gap-2 lg:hidden">
              {outletRows.map((o) => (
                <button
                  key={o.outlet_id}
                  type="button"
                  onClick={() => setOutletIds([String(o.outlet_id)])}
                  className="rounded-xl border border-slate-200 p-3 text-left hover:border-[#5f1340]/30"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-sm font-bold text-slate-800">{o.outlet_name}</p>
                    <p className="shrink-0 text-sm font-extrabold text-sky-700">{fmtKg(o.kg)}</p>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-x-2 gap-y-1.5 text-[11px]">
                    <MiniStat label="Nota" value={fmtNum(o.nota_count)} />
                    <MiniStat label="Express" value={fmtNum(o.express_count)} />
                    <MiniStat label="Reguler" value={fmtNum(o.regular_count)} />
                    <MiniStat label="Satuan" value={`${fmtNum(o.non_kg_qty)} pcs`} />
                    <MiniStat label="Belum selesai" value={fmtNum(o.backlog_items)} warn={o.backlog_late > 0} />
                    <MiniStat label="Komplain" value={fmtNum(o.complaint_count)} warn={o.complaint_count > 0} />
                    <MiniStat label="Petty keluar" value={fmtIDR(o.petty_out)} />
                    <MiniStat label="Revenue" value={fmtIDR(o.revenue)} className="col-span-2" />
                  </div>
                </button>
              ))}
            </div>
          </Panel>

          {/* ── Distribusi Drop Point (hanya bila ada outlet drop point di filter) ── */}
          <DropPointPanel baseQs={modalQs} periodLabel={periodLabel} onOpen={openTransaction} />

          {/* ── Posisi pengerjaan saat ini ── */}
          <Panel title="Posisi Pengerjaan Saat Ini" subtitle="Semua item yang belum diserahkan ke customer · klik untuk lihat daftar item">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
              {(data.openPipeline || []).map((p) => (
                <button
                  key={p.status}
                  type="button"
                  onClick={() => setModal({ kind: "items", title: `Item ${p.status}`, subtitle: "Semua tanggal", params: { status: p.status, backlog: "1" } })}
                  className={cn("rounded-xl border p-3 text-left transition hover:shadow-md", STATUS_TONE[p.status])}
                >
                  <p className="text-[11px] font-bold">{p.status}</p>
                  <p className="mt-1 text-xl font-extrabold tabular-nums">{fmtNum(p.items)}</p>
                  <p className="text-[11px] opacity-80">item · {fmtKg(p.kg)}</p>
                </button>
              ))}
            </div>
          </Panel>

          {/* ── Kg harian ── */}
          <Panel title="Kiloan Masuk per Hari" subtitle="Berdasarkan tanggal nota dibuat · arahkan kursor untuk Kg dicuci / disetrika / dipacking">
            {(data.daily || []).length > 1 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.daily} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="day" tickFormatter={(d) => fmtDay(d, false)} tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} minTickGap={12} />
                    <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={44} />
                    <Tooltip content={<KgTooltip />} cursor={{ fill: "#f1f5f9" }} />
                    <Bar dataKey="kg_in" name="Kg masuk" fill="#0369a1" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(data.daily || []).map((d) => (
                  [["Kg masuk", fmtKg(d.kg_in)], ["Dicuci", fmtKg(d.kg_washing)], ["Disetrika", fmtKg(d.kg_ironing)], ["Dipacking", fmtKg(d.kg_packing)]].map(([l, v]) => (
                    <div key={l} className="rounded-xl border border-slate-200 p-3">
                      <p className="text-[11px] text-slate-400">{l}</p>
                      <p className="text-lg font-extrabold text-slate-800">{v}</p>
                    </div>
                  ))
                ))}
              </div>
            )}
          </Panel>

          {/* ── Siapa mengerjakan ── */}
          <Panel title="Siapa yang Mengerjakan" subtitle={`QC produksi selesai ${periodLabel} (tahap yang dilewati tidak dihitung)`}>
            <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
              {(data.stageTotals || []).map((t) => (
                <div key={t.stage} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <p className="text-[11px] font-semibold text-slate-500">{t.label}</p>
                  <p className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-800">{fmtNum(t.items)} <span className="text-xs font-semibold text-slate-400">item</span></p>
                  <p className="text-[11px] text-slate-500">{fmtKg(t.kg)} · {fmtNum(t.workers)} orang</p>
                </div>
              ))}
            </div>
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <HiOutlineMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={workerSearch}
                  onChange={(e) => setWorkerSearch(e.target.value)}
                  placeholder="Cari nama karyawan…"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-9 text-sm outline-none focus:border-[#5f1340]/40 focus:ring-2 focus:ring-[#5f1340]/10"
                />
                {workerSearch && (
                  <button
                    type="button"
                    onClick={() => setWorkerSearch("")}
                    className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100"
                    aria-label="Hapus pencarian"
                  >
                    ×
                  </button>
                )}
              </div>
              <p className="shrink-0 text-[11px] text-slate-400">
                {workerSearch
                  ? `${fmtNum(shownWorkers.length)} dari ${fmtNum((data.workers || []).length)} orang · ${fmtNum(shownWorkerTotals.items)} item · ${fmtKg(shownWorkerTotals.kg)}`
                  : "Klik nama untuk lihat rincian pekerjaannya"}
              </p>
            </div>
            <div className="max-h-[28rem] overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-3 font-semibold">Karyawan</th>
                    <th className="py-2 pr-3 font-semibold">Tahap</th>
                    <th className="py-2 pr-3 text-right font-semibold">Item</th>
                    <th className="py-2 pr-3 text-right font-semibold">Kiloan</th>
                    <th className="hidden py-2 text-right font-semibold sm:table-cell">Terakhir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shownWorkers.map((w) => (
                    <tr
                      key={`${w.employee_id}-${w.employee_name}`}
                      onClick={() => setModal({
                        kind: "worker",
                        title: `Pekerjaan ${fmtEmployeeName(w.employee_name)}`,
                        subtitle: `${periodLabel} · ${fmtNum(w.items)} item · ${fmtKgExact(w.kg)}${serviceFiltered ? " · filter layanan aktif" : ""}`,
                        employeeId: w.employee_id || null,
                        employeeName: w.employee_name,
                      })}
                      className="cursor-pointer align-top hover:bg-slate-50"
                    >
                      <td className="py-2 pr-3">
                        <p className="font-semibold text-slate-800">{fmtEmployeeName(w.employee_name)}</p>
                        {w.findings > 0 && <p className="text-[11px] text-amber-700">{fmtNum(w.findings)} temuan QC</p>}
                      </td>
                      <td className="py-2 pr-3">
                        <div className="flex flex-wrap gap-1">
                          {w.stages.map((st) => (
                            <span key={st.stage} className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              {st.label} {fmtNum(st.items)}{st.kg ? ` · ${fmtKg(st.kg)}` : ""}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-2 pr-3 text-right font-bold tabular-nums text-slate-800">{fmtNum(w.items)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-sky-700">{fmtKg(w.kg)}</td>
                      <td className="hidden py-2 text-right text-[11px] text-slate-400 sm:table-cell">{fmtDateTime(w.last_at)}</td>
                    </tr>
                  ))}
                  {!shownWorkers.length && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                        {workerSearch ? `Tidak ada karyawan "${workerSearch}" yang mengerjakan di periode & filter ini` : "Belum ada pengerjaan di periode ini"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}

      {/* ── Lacak nota / item ── */}
      <div ref={itemsRef} className="scroll-mt-4">
        <Panel
          title="Lacak Nota & Item"
          subtitle={
            debounced
              ? "Hasil pencarian (semua tanggal)"
              : backlog
                ? "Semua item belum selesai (semua tanggal) · paling lama di atas"
                : `Item dari nota ${periodLabel}`
          }
        >
          <div className="mb-3 space-y-2">
            <div className="relative">
              <HiOutlineMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari no nota, nama customer, atau layanan…"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#5f1340]/40 focus:ring-2 focus:ring-[#5f1340]/10"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {ITEM_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => { setTab(t.key); setStatus(""); }}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition",
                    tab === t.key && !status ? "border-[#5f1340] bg-[#5f1340] text-white" : "border-slate-200 text-slate-600 hover:bg-slate-50",
                  )}
                >
                  {t.label}
                </button>
              ))}
              {status && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#5f1340] bg-[#5f1340]/5 px-3 py-1 text-xs font-semibold text-[#5f1340]">
                  Status: {status}
                  <button type="button" onClick={() => setStatus("")} className="ml-0.5 font-bold" aria-label="Hapus filter status">×</button>
                </span>
              )}
              <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                <input type="checkbox" checked={backlog} onChange={(e) => setBacklog(e.target.checked)} className="accent-[#5f1340]" />
                Semua tanggal (belum selesai)
              </label>
            </div>
            <p className="text-[11px] text-slate-400">
              {itemsLoading ? "Memuat…" : `${fmtNum(items.total)} item · ${fmtKg(items.total_kg)}`}
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200">
            <ItemList
              items={items.items || []}
              loading={itemsLoading}
              onOpen={openTransaction}
            />
          </div>

          {totalPages > 1 && (
            <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40">Sebelumnya</button>
              <span>Hal {fmtNum(page)} / {fmtNum(totalPages)}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40">Berikutnya</button>
            </div>
          )}
        </Panel>
      </div>
      {modal && (
        <OperationalDetailModal
          cfg={modal}
          baseQs={modalQs}
          periodLabel={periodLabel}
          onClose={() => setModal(null)}
          onOpen={openTransaction}
          initialState={modalStateRef.current}
          onStateChange={(st) => { modalStateRef.current = st; }}
        />
      )}
    </div>
  );
}

function buildQs(outletIds, serviceIds, dateFrom, dateTo) {
  const qs = new URLSearchParams();
  if (outletIds.length) qs.set("outletId", outletIds.join(","));
  if (serviceIds.length) qs.set("serviceId", serviceIds.join(","));
  if (dateFrom) qs.set("dateFrom", dateFrom);
  if (dateTo) qs.set("dateTo", dateTo);
  return qs;
}

function MiniStat({ label, value, warn = false, className = "" }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="text-slate-400">{label}</p>
      <p className={cn("truncate font-bold tabular-nums", warn ? "text-rose-600" : "text-slate-700")}>{value}</p>
    </div>
  );
}
