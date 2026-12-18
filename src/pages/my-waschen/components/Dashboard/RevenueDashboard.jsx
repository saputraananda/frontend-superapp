import { useCallback, useEffect, useMemo, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  HiOutlineArrowPath,
  HiOutlineBanknotes,
  HiOutlineCheck,
  HiOutlineDevicePhoneMobile,
  HiOutlineExclamationTriangle,
  HiOutlineFlag,
  HiOutlineWallet,
} from "react-icons/hi2";
import { api } from "../../../../lib/api";
import useLiveRefresh from "../../hooks/useLiveRefresh";
import useCutoffPeriod from "../../hooks/useCutoffPeriod";
import PageHero from "../PageHero";
import CutoffPeriodFilter from "../CutoffPeriodFilter";
import { MultiSelect } from "../HrisOutletRoleFilter";
import { Panel, StatCard, cn, fmtDay, fmtIDR, fmtNum, fmtShort, pct } from "./dashboardShared";

/**
 * Dashboard Revenue My Waschen — ringkas: 4 kartu, tren revenue harian (full width),
 * performa per outlet vs target (Master Outlet). Revenue = uang masuk pembayaran nota (sama POS).
 */
export default function RevenueDashboard() {
  const cutoff = useCutoffPeriod();
  const { dateFrom, dateTo } = cutoff;
  const [outlets, setOutlets] = useState([]);
  const [outletIds, setOutletIds] = useState([]);
  const outletOptions = useMemo(
    () => outlets.map((o) => ({ value: String(o.id), label: `${o.outlet_code} — ${o.full_name || o.name}` })),
    [outlets],
  );
  const [data, setData] = useState(null);
  // Default: revenue ikut uang masuk top up Membership / Deposit (bukan KOL / Kompensasi)
  const [withDeposit, setWithDeposit] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/waschen/outlets").then((res) => setOutlets(res.data || [])).catch(() => {});
  }, []);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError("");
    }
    try {
      const qs = new URLSearchParams();
      if (outletIds.length) qs.set("outletId", outletIds.join(","));
      if (dateFrom) qs.set("dateFrom", dateFrom);
      if (dateTo) qs.set("dateTo", dateTo);
      qs.set("withDeposit", withDeposit ? "1" : "0");
      const res = await api(`/waschen/dashboard/revenue?${qs}`);
      setData(res.data || null);
    } catch (err) {
      if (!silent) {
        setError(err.message || "Gagal memuat dashboard revenue");
        setData(null);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [outletIds, dateFrom, dateTo, withDeposit]);

  useEffect(() => {
    load();
  }, [load]);
  useLiveRefresh(() => load(true));

  const s = data?.summary || {};
  const meta = data?.meta || {};
  // Grafik: Revenue & Nota; Tunai / Non Tunai / target hanya di tooltip
  const trend = useMemo(() => {
    let running = 0;
    let runningTarget = 0;
    return (data?.trend || []).map((d) => {
      runningTarget += Number(d.target) || 0;
      if (d.revenue !== null) running += Number(d.revenue) || 0;
      return {
        ...d,
        nota: d.revenue === null ? null : Number(d.nota_count) || 0,
        nonTunai: d.revenue === null ? null : (Number(d.revenue) || 0) - (Number(d.tunai) || 0),
        // Revenue berjalan = akumulasi sejak awal periode s.d. hari itu
        running: d.revenue === null ? null : running,
        runningTarget,
      };
    });
  }, [data]);
  const hasTarget = Number(s.target_period) > 0;
  const outletRows = useMemo(
    () => [...(data?.outlets || [])].sort((a, b) => Number(b.has_target) - Number(a.has_target) || b.revenue - a.revenue),
    [data],
  );
  const best = useMemo(() => {
    const days = trend.filter((d) => d.revenue !== null);
    if (!days.length) return null;
    const top = days.reduce((m, d) => (d.revenue > m.revenue ? d : m), days[0]);
    const total = days.reduce((a, d) => a + (d.revenue || 0), 0);
    return { top, avg: total / days.length };
  }, [trend]);

  return (
    <div className="mx-auto max-w-[100rem] space-y-4 overflow-x-hidden p-3 sm:space-y-5 sm:p-6 lg:p-8">
      <PageHero>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl lg:text-3xl">Dashboard Revenue</h1>
          <p className="mt-2 text-sm leading-6 text-white/75 sm:text-base">
            Uang masuk dari pembayaran nota (DP, lunas, pelunasan) pada tanggal bayar, setelah dipotong bagian Cleanox 70%
          </p>
        </div>
      </PageHero>

      <section className="min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4 lg:p-5">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-3">
          <MultiSelect options={outletOptions} value={outletIds} onChange={setOutletIds} allLabel="Semua Outlet" unitLabel="outlet" />
          <button
            type="button"
            role="checkbox"
            aria-checked={withDeposit}
            onClick={() => setWithDeposit((v) => !v)}
            title="Tambahkan uang masuk top up Membership & Deposit pada periode ini (KOL, Kompensasi, Partnership tidak dihitung). Pembayaran nota Potong Saldo Member/Deposit tidak dihitung agar tidak dobel."
            className={cn(
              "inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-sm transition-colors sm:w-auto",
              withDeposit
                ? "border-[#5f1340] bg-[#5f1340]/[0.06] text-[#5f1340]"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
            )}
          >
            <span
              className={cn(
                "flex h-4 w-4 items-center justify-center rounded border",
                withDeposit ? "border-[#5f1340] bg-[#5f1340] text-white" : "border-slate-300 bg-white",
              )}
            >
              {withDeposit && <HiOutlineCheck className="h-3 w-3 stroke-[3]" />}
            </span>
            Dengan Deposit
          </button>
          <button
            type="button"
            onClick={() => load()}
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#5f1340] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#4d0f34] disabled:opacity-60 sm:w-auto"
          >
            <HiOutlineArrowPath className={cn("h-4 w-4", loading && "animate-spin")} />
            Refresh
          </button>
        </div>
        <CutoffPeriodFilter cutoff={cutoff} showToday />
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
          <div className="h-96 rounded-2xl bg-slate-200" />
          <div className="h-72 rounded-2xl bg-slate-200" />
        </div>
      ) : data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={HiOutlineBanknotes}
              label="Revenue"
              value={fmtIDR(s.revenue)}
              sub={
                <span className="whitespace-normal">
                  {fmtNum(s.nota_count)} nota
                  {withDeposit && Number(s.topup) > 0 && (
                    <span className="font-semibold text-emerald-700" title={`Nota ${fmtIDR(s.revenue_nota)} (tanpa pembayaran Potong Saldo Member/Deposit) + top up Membership/Deposit ${fmtIDR(s.topup)}`}>
                      {" "}· Top up {fmtIDR(s.topup)} ({fmtNum(s.topup_count)}x)
                    </span>
                  )}
                  {Number(s.cleanox_cut) > 0 && (
                    <span
                      className="font-semibold text-violet-700"
                      title={`${fmtNum(s.cleanox_nota_count)} nota Cleanox — bagian Cleanox 70% sudah dikurangkan dari Revenue (sama dengan Total Sales Portal)`}
                    >
                      {" "}· Sudah dipotong Cleanox 70%: {fmtIDR(s.cleanox_cut)}
                    </span>
                  )}
                </span>
              }
            />
            <StatCard
              icon={HiOutlineWallet}
              label="Tunai"
              value={fmtIDR(s.revenue_tunai)}
              sub={s.revenue ? pct((s.revenue_tunai / s.revenue) * 100) : "—"}
              tone="from-amber-500 to-orange-600"
            />
            <StatCard
              icon={HiOutlineDevicePhoneMobile}
              label="Non Tunai"
              value={fmtIDR(s.revenue_non_tunai)}
              sub={s.revenue ? pct((s.revenue_non_tunai / s.revenue) * 100) : "—"}
              tone="from-indigo-500 to-blue-700"
            />
            <StatCard
              icon={HiOutlineFlag}
              label="Achievement"
              value={hasTarget ? pct(s.achievement_pct) : "Belum ada target"}
              sub={hasTarget
                ? `Target ${fmtIDR(s.target_period)}`
                : "Isi di Master Outlet"}
              tone={!hasTarget ? "from-slate-400 to-slate-500" : s.gap >= 0 ? "from-emerald-500 to-teal-600" : "from-rose-500 to-red-600"}
            />
          </div>

          <Panel
            title="Tren Revenue Harian"
            subtitle={`${fmtDay(meta.dateFrom)} – ${fmtDay(meta.dateTo)} · berdasarkan tanggal pembayaran`}
            action={best && (
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#5f1340]" /> Revenue
                </span>
                <span className="mr-1 inline-flex items-center gap-1.5 font-semibold text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-sky-500" /> Nota (sumbu kanan)
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-600">
                  Rata-rata/hari <b className="text-slate-800">{fmtIDR(best.avg)}</b>
                </span>
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                  Tertinggi {fmtDay(best.top.date, false)} <b>{fmtIDR(best.top.revenue)}</b>
                </span>
              </div>
            )}
          >
            <div className="h-72 sm:h-80 lg:h-96">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#5f1340" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#5f1340" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 8" stroke="rgba(148,163,184,0.35)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => String(Number(String(v).slice(8, 10)))}
                    minTickGap={8}
                  />
                  <YAxis yAxisId="rev" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} width={52} tickFormatter={fmtShort} />
                  <YAxis
                    yAxisId="nota"
                    orientation="right"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#0ea5e9" }}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                  />
                  <Tooltip content={<TrendTooltip hasTarget={hasTarget} />} />
                  <Area
                    yAxisId="rev"
                    type="monotone"
                    dataKey="revenue"
                    name="Revenue"
                    stroke="#5f1340"
                    strokeWidth={2.5}
                    fill="url(#revFill)"
                    connectNulls={false}
                  />
                  <Line
                    yAxisId="nota"
                    type="monotone"
                    dataKey="nota"
                    name="Nota"
                    stroke="#0ea5e9"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4 }}
                    connectNulls={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel
            title="Performa Per Outlet"
            subtitle={`Target dari Master Outlet · s.d hari ini = ${fmtNum(meta.elapsedDays)} dari ${fmtNum(meta.totalDays)} hari periode`}
          >
            {/* Mobile */}
            <div className="flex flex-col gap-3 md:hidden">
              {outletRows.map((o) => <OutletCard key={o.outlet_id} o={o} />)}
            </div>

            {/* Desktop */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[900px] table-fixed border-separate border-spacing-0 text-sm">
                <colgroup>
                  <col className="w-[19%]" />
                  <col className="w-[14%]" />
                  <col className="w-[14%]" />
                  <col className="w-[14%]" />
                  <col className="w-[13%]" />
                  <col className="w-[13%]" />
                  <col className="w-[13%]" />
                </colgroup>
                <thead>
                  <tr className="whitespace-nowrap text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {["Outlet", "Target Periode", "Target s.d. Hari Ini", "Capaian", "Achievement", "Gap", "Status"].map((h, i, arr) => (
                      <th
                        key={h}
                        className={cn(
                          "border-y border-slate-200 bg-slate-50 px-3 py-3 text-center",
                          i === 0 && "rounded-l-xl border-l",
                          i === arr.length - 1 && "rounded-r-xl border-r"
                        )}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {outletRows.map((o) => (
                    <tr key={o.outlet_id} className="group">
                      <td className="border-b border-slate-100 px-3 py-3.5 group-hover:bg-slate-50/70">
                        <p className="truncate font-semibold text-slate-800" title={o.outlet_name}>{shortOutlet(o.outlet_name)}</p>
                        <p className="text-[11px] text-slate-400">{fmtNum(o.nota_count)} nota dibayar</p>
                      </td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3.5 text-center tabular-nums text-slate-600 group-hover:bg-slate-50/70">{o.has_target ? fmtIDR(o.target_period) : <Dash />}</td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3.5 text-center tabular-nums text-slate-600 group-hover:bg-slate-50/70">{o.has_target ? fmtIDR(o.target_to_date) : <Dash />}</td>
                      <td className="whitespace-nowrap border-b border-slate-100 px-3 py-3.5 text-center font-bold tabular-nums text-slate-800 group-hover:bg-slate-50/70">{fmtIDR(o.revenue)}</td>
                      <td className="border-b border-slate-100 px-3 py-3.5 text-center group-hover:bg-slate-50/70">
                        <AchievementCell o={o} />
                      </td>
                      <td className={cn("whitespace-nowrap border-b border-slate-100 px-3 py-3.5 text-center font-semibold tabular-nums group-hover:bg-slate-50/70", o.gap >= 0 ? "text-emerald-600" : "text-rose-500")}>
                        {o.has_target ? `${o.gap >= 0 ? "+" : ""}${fmtIDR(o.gap)}` : <Dash />}
                      </td>
                      <td className="border-b border-slate-100 px-3 py-3.5 text-center group-hover:bg-slate-50/70"><StatusBadge o={o} /></td>
                    </tr>
                  ))}
                </tbody>
                {outletRows.length > 1 && (
                  <tfoot>
                    <tr className="font-bold text-slate-800">
                      <td className="rounded-l-xl bg-[#5f1340]/[0.06] px-3 py-3.5">
                        Total
                      </td>
                      <td className="whitespace-nowrap bg-[#5f1340]/[0.06] px-3 py-3.5 text-center tabular-nums">{fmtIDR(s.target_period)}</td>
                      <td className="whitespace-nowrap bg-[#5f1340]/[0.06] px-3 py-3.5 text-center tabular-nums">{fmtIDR(s.target_to_date)}</td>
                      <td className="whitespace-nowrap bg-[#5f1340]/[0.06] px-3 py-3.5 text-center tabular-nums text-[#5f1340]">{fmtIDR(s.revenue)}</td>
                      <td className="bg-[#5f1340]/[0.06] px-3 py-3.5 text-center">
                        {hasTarget ? (
                          <AchievementCell o={{ has_target: true, achievement_pct: s.achievement_pct, gap: s.gap }} />
                        ) : <Dash />}
                      </td>
                      <td className={cn("whitespace-nowrap bg-[#5f1340]/[0.06] px-3 py-3.5 text-center tabular-nums", s.gap >= 0 ? "text-emerald-600" : "text-rose-500")}>
                        {hasTarget ? `${s.gap >= 0 ? "+" : ""}${fmtIDR(s.gap)}` : <Dash />}
                      </td>
                      <td className="rounded-r-xl bg-[#5f1340]/[0.06] px-3 py-3.5" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}

/** Tooltip tren harian: Revenue, Tunai, Non Tunai, Nota, (target harian). */
function TrendTooltip({ active, payload, label, hasTarget }) {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  const future = d.revenue === null;
  const Row = ({ color, name, value, bold }) => (
    <p className="flex items-center justify-between gap-6 text-slate-600">
      <span className="inline-flex items-center gap-2">
        {color ? <span className="h-2 w-2 rounded-full" style={{ background: color }} /> : <span className="w-2" />}
        {name}
      </span>
      <span className={cn("tabular-nums text-slate-800", bold ? "font-extrabold" : "font-semibold")}>{value}</span>
    </p>
  );
  return (
    <div className="min-w-[220px] space-y-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs shadow-lg">
      <p className="mb-1 font-bold text-slate-800">{fmtDay(label)}</p>
      {future ? (
        <p className="text-slate-400">Belum berjalan</p>
      ) : (
        <>
          <Row color="#5f1340" name="Revenue" value={fmtIDR(d.revenue)} bold />
          <Row name="Tunai" value={fmtIDR(d.tunai)} />
          <Row name="Non Tunai" value={fmtIDR(d.nonTunai)} />
          {Number(d.topup) > 0 && <Row name="Termasuk top up" value={fmtIDR(d.topup)} />}
          <Row color="#0ea5e9" name="Nota" value={`${fmtNum(d.nota)} nota`} bold />
        </>
      )}
      {!future && (
        <div className="mt-1 space-y-1 border-t border-slate-100 pt-1">
          <Row name="Revenue berjalan" value={fmtIDR(d.running)} bold />
          {hasTarget && d.runningTarget > 0 && (
            <Row name="Capaian berjalan" value={`${pct((d.running / d.runningTarget) * 100)} dari ${fmtIDR(d.runningTarget)}`} />
          )}
        </div>
      )}
      {hasTarget && (
        <p className="mt-1 border-t border-slate-100 pt-1 text-[11px] text-slate-500">
          Target harian {fmtIDR(d.target)}
        </p>
      )}
    </div>
  );
}

/** "Waschen Laundry Raffles Hills" → "Raffles Hills" (nama lengkap tetap di tooltip). */
function shortOutlet(name) {
  return String(name || "").replace(/^Waschen Laundry\s+/i, "") || "-";
}

/** Persentase achievement berwarna (tanpa bar). */
function AchievementPill({ o, inline = false }) {
  if (!o.has_target) return <span className="text-xs text-slate-400">—</span>;
  const v = Math.max(0, Number(o.achievement_pct) || 0);
  const tone = o.gap >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-700";
  return (
    <span className={cn("inline-flex rounded-lg font-extrabold tabular-nums", inline ? "px-1.5 text-[11px]" : "px-2.5 py-1 text-xs", tone)}>
      {pct(v)}
    </span>
  );
}

function Dash() {
  return <span className="text-slate-300">—</span>;
}

/** Achievement: persen saja (tanpa bar). */
function AchievementCell({ o }) {
  if (!o.has_target) return <Dash />;
  return <AchievementPill o={o} />;
}

function StatusBadge({ o }) {
  if (!o.has_target) {
    return <span className="inline-flex whitespace-nowrap rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-500">Tanpa target</span>;
  }
  return o.gap >= 0 ? (
    <span className="inline-flex whitespace-nowrap rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold text-emerald-700">Over Target</span>
  ) : (
    <span className="inline-flex whitespace-nowrap rounded-full bg-rose-100 px-3 py-1 text-[11px] font-bold text-rose-600">Tertinggal</span>
  );
}

function OutletCard({ o }) {
  return (
    <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-800">{shortOutlet(o.outlet_name)}</p>
          <p className="text-[11px] text-slate-400">{fmtNum(o.nota_count)} nota dibayar · <AchievementPill o={o} inline /></p>
        </div>
        <StatusBadge o={o} />
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
        <div>
          <p className="font-medium text-slate-400">Target Periode</p>
          <p className="font-semibold text-slate-700">{o.has_target ? fmtIDR(o.target_period) : "—"}</p>
        </div>
        <div>
          <p className="font-medium text-slate-400">Target s.d Hari Ini</p>
          <p className="font-semibold text-slate-700">{o.has_target ? fmtIDR(o.target_to_date) : "—"}</p>
        </div>
        <div>
          <p className="font-medium text-slate-400">Capaian s.d Hari Ini</p>
          <p className="font-bold text-slate-800">{fmtIDR(o.revenue)}</p>
        </div>
        <div>
          <p className="font-medium text-slate-400">Gap</p>
          <p className={cn("font-bold", !o.has_target ? "text-slate-400" : o.gap >= 0 ? "text-emerald-600" : "text-rose-500")}>
            {o.has_target ? `${o.gap >= 0 ? "+" : ""}${fmtIDR(o.gap)}` : "—"}
          </p>
        </div>
      </div>
    </div>
  );
}
