import { useEffect, useState } from "react";
import {
  HiOutlineClipboardDocumentCheck, HiOutlineBanknotes, HiOutlinePhoto, HiOutlineArrowTrendingUp,
  HiOutlineArrowTrendingDown, HiOutlineChartBar,
} from "react-icons/hi2";
import { api, assetUrl } from "../../../lib/api";
import { WhModal } from "./WhModal";
import { cn, fmtQty, fmtRp, fmtDateTime, fmtName } from "../utils/whFormat";

const TABS = [
  { key: "so", label: "Riwayat SO", icon: HiOutlineClipboardDocumentCheck },
  { key: "price", label: "Riwayat Harga", icon: HiOutlineBanknotes },
];

function Empty({ text }) {
  return <p className="rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-400">{text}</p>;
}

function PhotoLink({ path }) {
  if (!path) return null;
  return (
    <a href={assetUrl(path)} target="_blank" rel="noreferrer" title="Lihat foto"
      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-[#5f1340]/30 hover:text-[#5f1340]">
      <HiOutlinePhoto className="h-4 w-4" />
    </a>
  );
}

function SoList({ rows, unit }) {
  if (!rows.length) return <Empty text="Belum pernah SO Gudang untuk item ini" />;
  return (
    <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
      {rows.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <div className="min-w-[150px] flex-1">
            <p className="text-[13px] font-semibold text-slate-800">{fmtDateTime(r.counted_at)}</p>
            <p className="text-[11px] text-slate-400">{fmtName(r.employee_name)}</p>
            {r.notes && <p className="mt-0.5 text-xs text-slate-500">{r.notes}</p>}
          </div>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Sistem</p>
              <p className="tabular-nums text-slate-600">{fmtQty(r.qty_system)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Fisik</p>
              <p className="font-bold tabular-nums text-slate-800">{fmtQty(r.qty_counted)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Selisih</p>
              <p className={cn("font-bold tabular-nums", r.diff > 0 ? "text-emerald-600" : r.diff < 0 ? "text-rose-600" : "text-slate-400")}>
                {r.diff > 0 ? "+" : ""}{fmtQty(r.diff)}
              </p>
            </div>
          </div>
          <span className="w-9 text-[11px] text-slate-400">{unit}</span>
          <PhotoLink path={r.photo_url} />
        </div>
      ))}
    </div>
  );
}

function PriceList({ rows, stats, unit }) {
  if (!rows.length) return <Empty text="Belum ada harga — barang belum pernah diterima dari pengajuan" />;
  return (
    <div className="space-y-3">
      {stats && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[["Terakhir", stats.last], ["Rata-rata", stats.avg], ["Terendah", stats.min], ["Tertinggi", stats.max]].map(([l, v]) => (
            <div key={l} className="rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{l}</p>
              <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-800">{fmtRp(v)}</p>
            </div>
          ))}
        </div>
      )}
      <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
        {rows.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <div className="min-w-[150px] flex-1">
              <p className="text-[13px] font-semibold text-slate-800">{fmtDateTime(r.created_at)}</p>
              <p className="text-[11px] text-slate-400">
                {r.pr_code && <span className="font-mono font-semibold text-[#5f1340]">{r.pr_code}</span>}
                {r.pr_code && " · "}{fmtName(r.employee_name)}
              </p>
              {r.source_label && (
                <span className={cn("mt-1 inline-block rounded px-1.5 py-px text-[10px] font-semibold",
                  r.source_label === "Pengajuan" ? "bg-slate-100 text-slate-500" : "bg-violet-50 text-violet-700")}>{r.source_label}</span>
              )}
            </div>
            <div className="text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Qty</p>
              <p className="tabular-nums text-slate-600">{fmtQty(r.qty)} <span className="text-[11px] text-slate-400">{unit}</span></p>
            </div>
            <div className="min-w-[110px] text-right">
              <p className="font-bold tabular-nums text-slate-800">{fmtRp(r.unit_price)}</p>
              {r.change_pct != null && r.change_pct !== 0 ? (
                <p className={cn("inline-flex items-center gap-0.5 text-[11px] font-semibold",
                  r.change_pct > 0 ? "text-rose-600" : "text-emerald-600")}>
                  {r.change_pct > 0 ? <HiOutlineArrowTrendingUp className="h-3.5 w-3.5" /> : <HiOutlineArrowTrendingDown className="h-3.5 w-3.5" />}
                  {r.change_pct > 0 ? "+" : ""}{fmtQty(r.change_pct)}%
                </p>
              ) : (
                <p className="text-[11px] text-slate-400">{r.change_pct === 0 ? "sama" : "pembelian pertama"}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Riwayat SO Gudang & harga masuk satu item Warehouse Alora. */
export default function StockHistoryModal({ row, onClose, onError }) {
  const [tab, setTab] = useState("so");
  const [data, setData] = useState(null);

  useEffect(() => {
    api(`/warehouse/alora/stock/${row.item_id}/history`)
      .then((r) => setData(r.data))
      .catch((e) => { onError(e.message); onClose(); });
  }, [row.item_id, onError, onClose]);

  return (
    <WhModal title={row.name} subtitle={`Stok ${fmtQty(row.qty_current)} · tersedia ${fmtQty(row.available)} ${row.unit || ""}`}
      icon={HiOutlineChartBar} tone="violet" size="max-w-2xl" onClose={onClose}>
      <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
        {TABS.map((t) => (
          <button key={t.key} type="button" onClick={() => setTab(t.key)}
            className={cn("inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-semibold transition",
              tab === t.key ? "bg-white text-[#5f1340] shadow-sm" : "text-slate-500 hover:text-slate-700")}>
            <t.icon className="h-4 w-4" /> {t.label}
            {data && (
              <span className="rounded-full bg-slate-200/70 px-1.5 text-[10px] font-bold text-slate-600">
                {t.key === "so" ? data.so.length : data.prices.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {!data ? (
        <div className="py-12"><div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-[#5f1340]" /></div>
      ) : tab === "so" ? (
        <SoList rows={data.so} unit={data.item.unit} />
      ) : (
        <PriceList rows={data.prices} stats={data.price_stats} unit={data.item.unit} />
      )}
    </WhModal>
  );
}
