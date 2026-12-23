import { useEffect, useState } from "react";
import { HiOutlinePhoto } from "react-icons/hi2";
import { api, assetUrl, waschenPosUploadUrl } from "../../../lib/api";
import { WhModal } from "./WhModal";
import { CardMessage } from "./WhTable";
import { cn, fmtQty, fmtDateTime, fmtName } from "../utils/whFormat";

/** Select putih di dalam PageHero. */
export function HeroSelect({ value, onChange, children, className }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}
      className={cn("h-10 rounded-xl border border-white/25 bg-white/10 px-3 text-sm font-semibold text-white outline-none focus:border-white/60 [&>option]:text-slate-800", className)}>
      {children}
    </select>
  );
}

const COUNT_SOURCE = {
  outlet: { label: "Set Outlet", cls: "bg-sky-50 text-sky-700" },
  management: { label: "SO Management", cls: "bg-[#5f1340]/10 text-[#5f1340]" },
  migrasi: { label: "Saldo Awal", cls: "bg-slate-100 text-slate-600" },
};

export function SourceChip({ source }) {
  const s = COUNT_SOURCE[source] || COUNT_SOURCE.outlet;
  return <span className={cn("inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold", s.cls)}>{s.label}</span>;
}

/** "12 Pack · 22 Des 17.05 · Nama" — hitung terakhir. */
export function LastCount({ value, unit }) {
  if (!value) return <span className="text-slate-300">—</span>;
  return (
    <span className="block leading-tight">
      <span className="font-bold tabular-nums text-slate-800">{fmtQty(value.qty)}</span>
      <span className="text-slate-400"> {unit || ""}</span>
      <span className="mt-0.5 block text-[11px] text-slate-400">
        {fmtDateTime(value.at)}{value.by ? ` · ${fmtName(value.by)}` : ""}
      </span>
    </span>
  );
}

const photoHref = (url) => (String(url || "").startsWith("/uploads") ? waschenPosUploadUrl(url) : assetUrl(url));

function PhotoLink({ url }) {
  if (!url) return null;
  return (
    <a href={photoHref(url)} target="_blank" rel="noreferrer" title="Lihat foto"
      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:text-[#5f1340]">
      <HiOutlinePhoto className="h-4 w-4" />
    </a>
  );
}

const INCOMING_TONE = {
  Dikirim: "text-sky-700", Diterima: "text-emerald-700", Ditolak: "text-rose-600", Dibatalkan: "text-slate-400",
};

/** Riwayat item di 1 outlet: hitung stok (Set / SO) dan barang masuk. */
export function OutletItemHistoryModal({ outletId, row, onClose, onError }) {
  const [tab, setTab] = useState("counts");
  const [data, setData] = useState(null);
  useEffect(() => {
    api(`/warehouse/waschen/stock/${outletId}/${row.item_id}/history`)
      .then((r) => setData(r.data))
      .catch((e) => { onError?.(e.message); onClose(); });
  }, [outletId, row.item_id, onClose, onError]);

  const counts = data?.counts || [];
  const incoming = data?.incoming || [];
  const tabs = [
    { key: "counts", label: "Hitung Stok", n: counts.length },
    { key: "incoming", label: "Barang Masuk", n: incoming.length },
  ];

  return (
    <WhModal title={row.item_name} subtitle={`Stok terkini ${fmtQty(row.qty_current)} ${row.unit || ""}`} onClose={onClose} size="max-w-2xl">
      <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
        {tabs.map((t) => (
          <button key={t.key} type="button" onClick={() => setTab(t.key)}
            className={cn("h-8 rounded-md px-3 text-[13px] font-semibold", tab === t.key ? "bg-white text-[#5f1340] shadow-sm" : "text-slate-500")}>
            {t.label} <span className="text-slate-400">{t.n}</span>
          </button>
        ))}
      </div>

      {!data ? <CardMessage loading /> : tab === "counts" ? (
        counts.length === 0 ? <CardMessage text="Belum ada Set / SO untuk item ini" /> : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {counts.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-3.5 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <SourceChip source={c.source} />
                    <span className="text-xs text-slate-400">{fmtDateTime(c.at)}{c.employee_name ? ` · ${fmtName(c.employee_name)}` : ""}</span>
                  </div>
                  <p className="mt-1 text-[13px] text-slate-700">
                    {c.qty_system_before != null && <span className="text-slate-400">{fmtQty(c.qty_system_before)} → </span>}
                    <span className="font-bold">{fmtQty(c.qty_counted)} {row.unit || ""}</span>
                    {c.diff != null && c.diff !== 0 && (
                      <span className={cn("ml-1.5 text-xs font-semibold", c.diff < 0 ? "text-rose-600" : "text-emerald-600")}>
                        ({c.diff > 0 ? "+" : ""}{fmtQty(c.diff)})
                      </span>
                    )}
                  </p>
                  {c.notes && <p className="mt-0.5 text-xs text-slate-500">{c.notes}</p>}
                </div>
                <PhotoLink url={c.photo_url} />
              </li>
            ))}
          </ul>
        )
      ) : incoming.length === 0 ? <CardMessage text="Belum ada barang masuk untuk item ini" /> : (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {incoming.map((i) => (
            <li key={i.id} className="flex items-center gap-3 px-3.5 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-bold text-slate-700">{i.reference}</span>
                  <span className={cn("font-semibold", INCOMING_TONE[i.status])}>{i.status}</span>
                  <span className="text-slate-400">{fmtDateTime(i.at)}{i.received_by_name ? ` · ${fmtName(i.received_by_name)}` : ""}</span>
                </div>
                <p className="mt-1 text-[13px] text-slate-700">
                  {i.source === "petty_cash" ? "Dibeli" : "Dikirim"} {fmtQty(i.qty_expected)}
                  {i.qty_received != null && i.status === "Diterima" && <> · diterima <b>{fmtQty(i.qty_received)}</b></>}
                  {" "}{row.unit || ""}
                </p>
                {i.notes && <p className="mt-0.5 text-xs text-slate-500">{i.notes}</p>}
              </div>
              <PhotoLink url={i.photo_url} />
            </li>
          ))}
        </ul>
      )}
    </WhModal>
  );
}
