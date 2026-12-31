import { useCallback, useEffect, useState } from "react";
import {
  HiOutlineInboxArrowDown, HiOutlineArchiveBox, HiOutlineTruck, HiOutlineClock,
  HiOutlineCheckCircle, HiOutlineExclamationTriangle, HiOutlineArrowPath,
} from "react-icons/hi2";
import { api } from "../../../lib/api";
import PageHero from "../../my-waschen/components/PageHero";
import useLiveRefresh from "../../my-waschen/hooks/useLiveRefresh";
import IncomingTab from "../components/IncomingTab";
import StockTab from "../components/StockTab";
import LogTab from "../components/LogTab";
import DistributionTab from "../components/DistributionTab";
import { cn, fmtQty } from "../utils/whFormat";

const TABS = [
  { key: "incoming", label: "Barang Masuk", icon: HiOutlineInboxArrowDown },
  { key: "stock", label: "Stok", icon: HiOutlineArchiveBox },
  { key: "distribution", label: "Distribusi", icon: HiOutlineTruck },
  { key: "logs", label: "Riwayat", icon: HiOutlineClock },
];

const STAT_TONE = {
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
  emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  sky: "bg-sky-50 text-sky-600 ring-sky-100",
  rose: "bg-rose-50 text-rose-600 ring-rose-100",
};

function StatCard({ icon: Icon, label, value, tone, onClick }) {
  return (
    <button type="button" onClick={onClick}
      className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-slate-300 hover:shadow">
      <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl ring-1", STAT_TONE[tone])}>
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-2xl font-bold leading-none tabular-nums text-slate-800">{value == null ? "–" : fmtQty(value)}</span>
        <span className="mt-1 block truncate text-xs font-semibold text-slate-500">{label}</span>
      </span>
    </button>
  );
}

/**
 * Gudang Sentral — gudang pusat Alora Group (Warehouse Management System).
 * In : pembayaran pengajuan (Finance pilih item turunan klasifikasi) → Terima / Tolak.
 * Out: distribusi ke outlet; stok baru berkurang setelah outlet Approve penerimaan di POS.
 */
export default function WarehouseAlora() {
  const [tab, setTab] = useState("incoming");
  const [onlyLow, setOnlyLow] = useState(false);
  const [summary, setSummary] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadSummary = useCallback(() => {
    api("/warehouse/alora/summary").then((r) => setSummary(r.data)).catch(() => {});
  }, []);
  useEffect(() => { loadSummary(); }, [loadSummary, reloadKey]);

  const changed = useCallback(() => setReloadKey((k) => k + 1), []);
  // Realtime: Approve / Tolak outlet di POS, barang masuk baru → muat ulang diam-diam tiap 10 detik
  const [liveKey, setLiveKey] = useState(0);
  useLiveRefresh(() => { loadSummary(); setLiveKey((k) => k + 1); }, 10000);

  return (
    <div className="mx-auto max-w-[1600px] space-y-4 p-4 sm:p-6">
      {toast && (
        <div className={cn("fixed right-5 top-5 z-[10000] flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white shadow-xl",
          toast.type === "error" ? "bg-rose-600" : "bg-emerald-600")}>
          {toast.type === "error" ? <HiOutlineExclamationTriangle className="h-4 w-4" /> : <HiOutlineCheckCircle className="h-4 w-4" />}
          {toast.message}
        </div>
      )}

      <PageHero>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">Gudang Sentral</h1>
          <p className="mt-1 text-sm text-white/75">Barang masuk · stok · distribusi</p>
        </div>
        <button type="button" onClick={changed}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-white/15">
          <HiOutlineArrowPath className="h-4 w-4" />
          Refresh
        </button>
      </PageHero>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={HiOutlineInboxArrowDown} tone="amber" label="Menunggu Diterima"
value={summary?.pending_incoming} onClick={() => setTab("incoming")} />
        <StatCard icon={HiOutlineArchiveBox} tone="emerald" label="Item Ada Stok"
value={summary?.stock_items} onClick={() => { setOnlyLow(false); setTab("stock"); }} />
        <StatCard icon={HiOutlineExclamationTriangle} tone="rose" label="Di Bawah Minimum"
value={summary?.low_stock} onClick={() => { setOnlyLow(true); setTab("stock"); }} />
        <StatCard icon={HiOutlineTruck} tone="sky" label="Dalam Pengiriman"
value={summary?.in_transit} onClick={() => setTab("distribution")} />
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <nav className="flex overflow-x-auto border-b border-slate-200 px-2 sm:px-3">
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <button key={t.key} type="button" onClick={() => setTab(t.key)}
                className={cn("relative inline-flex shrink-0 items-center gap-2 px-4 py-3.5 text-sm font-semibold transition",
                  active ? "text-[#5f1340]" : "text-slate-500 hover:text-slate-800")}>
                <t.icon className="h-[18px] w-[18px]" />
                {t.label}
                {t.key === "incoming" && summary?.pending_incoming > 0 && (
                  <span className="rounded-full bg-amber-100 px-1.5 text-[10px] font-bold text-amber-700">{summary.pending_incoming}</span>
                )}
                {t.key === "distribution" && summary?.in_transit > 0 && (
                  <span className="rounded-full bg-sky-100 px-1.5 text-[10px] font-bold text-sky-700">{summary.in_transit}</span>
                )}
                {active && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-[#5f1340]" />}
              </button>
            );
          })}
        </nav>

        {tab === "incoming" && <IncomingTab onToast={showToast} onChanged={changed} reloadKey={reloadKey} liveKey={liveKey} />}
        {tab === "stock" && (
          <StockTab onToast={showToast} onChanged={changed} reloadKey={reloadKey} liveKey={liveKey}
            onlyLow={onlyLow} onOnlyLow={setOnlyLow} />
        )}
        {tab === "distribution" && <DistributionTab onToast={showToast} onChanged={changed} reloadKey={reloadKey} liveKey={liveKey} />}
        {tab === "logs" && <LogTab onToast={showToast} reloadKey={reloadKey} liveKey={liveKey} />}
      </section>
    </div>
  );
}
