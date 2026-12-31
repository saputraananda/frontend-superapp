import { useEffect, useState } from "react";
import {
  HiOutlineClipboardDocumentCheck, HiOutlineBanknotes, HiOutlinePhoto, HiOutlineArrowTrendingUp,
  HiOutlineArrowTrendingDown, HiOutlineChartBar, HiOutlineTruck, HiOutlinePencilSquare,
} from "react-icons/hi2";
import { api, assetUrl } from "../../../lib/api";
import { WhModal, FieldLabel, BtnPrimary, BtnSecondary } from "./WhModal";
import { cn, fmtQty, fmtRp, fmtDateTime, fmtName, parseQty, cleanQtyInput, inputCls } from "../utils/whFormat";

const TABS = [
  { key: "so", label: "Riwayat SO", icon: HiOutlineClipboardDocumentCheck },
  { key: "price", label: "Riwayat Harga", icon: HiOutlineBanknotes },
  { key: "dist", label: "Riwayat Distribusi", icon: HiOutlineTruck },
];

const DIST_TONE = {
  Dikirim: "bg-sky-50 text-sky-700",
  Diterima: "bg-emerald-50 text-emerald-700",
  Ditolak: "bg-rose-50 text-rose-600",
  Dibatalkan: "bg-slate-100 text-slate-500",
};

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

const SO_KIND = {
  so: { label: "SO Gudang", tone: "bg-violet-50 text-violet-700", before: "Sistem", after: "Fisik" },
  awal: { label: "Stok Awal Sistem", tone: "bg-emerald-50 text-emerald-700", before: "Sebelum", after: "Stok Awal" },
  edit: { label: "Edit Stok", tone: "bg-amber-50 text-amber-700", before: "Sebelum", after: "Sesudah" },
};

function SoList({ rows, unit }) {
  if (!rows.length) return <Empty text="Belum ada stok awal atau SO untuk item ini" />;
  return (
    <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
      {rows.map((r) => {
        const k = SO_KIND[r.kind] || SO_KIND.so;
        return (
        <div key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <div className="min-w-[170px] flex-1">
            <span className={cn("mb-1 inline-block rounded-md px-1.5 py-0.5 text-[11px] font-semibold", k.tone)}>{k.label}</span>
            <p className="text-[13px] font-semibold text-slate-800">{fmtDateTime(r.counted_at)}</p>
            <p className="text-[11px] text-slate-400">{r.employee_name ? fmtName(r.employee_name) : "Input sistem"}</p>
            {r.notes && <p className="mt-0.5 text-xs text-slate-500">{r.notes}</p>}
          </div>
          <div className="grid w-full grid-cols-3 gap-2 rounded-xl bg-slate-50 py-2 text-center sm:w-[270px] sm:bg-transparent sm:py-0">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{k.before}</p>
              <p className="tabular-nums text-slate-600">{fmtQty(r.qty_system)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{k.after}</p>
              <p className="font-bold tabular-nums text-slate-800">{fmtQty(r.qty_counted)} <span className="text-[11px] font-normal text-slate-400">{unit}</span></p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Selisih</p>
              <p className={cn("font-bold tabular-nums", r.diff > 0 ? "text-emerald-600" : r.diff < 0 ? "text-rose-600" : "text-slate-400")}>
                {r.diff > 0 ? "+" : ""}{fmtQty(r.diff)}
              </p>
            </div>
          </div>
          <PhotoLink path={r.photo_url} />
        </div>
        );
      })}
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

function DistList({ rows, unit }) {
  if (!rows) return <div className="py-12"><div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-[#5f1340]" /></div>;
  if (!rows.length) return <Empty text="Item ini belum pernah didistribusikan" />;
  return (
    <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
      {rows.map((r) => {
        const received = r.status === "Diterima" && r.qty_received != null;
        const diff = received ? Math.round((r.qty_received - r.qty_expected) * 100) / 100 : 0;
        return (
          <div key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <div className="min-w-[170px] flex-1">
              <p className="text-[13px] font-semibold text-slate-800">{r.outlet_name || "—"}</p>
              <p className="text-[11px] text-slate-400">
                <span className="font-mono font-semibold text-[#5f1340]">{r.transfer_no}</span>
                {" · "}{fmtDateTime(r.created_at)}{r.created_by_name ? ` · ${fmtName(r.created_by_name)}` : ""}
              </p>
              {r.status === "Diterima" && r.received_at && (
                <p className="text-[11px] text-slate-400">Diterima {fmtDateTime(r.received_at)}{r.received_by_name ? ` · ${fmtName(r.received_by_name)}` : ""}</p>
              )}
              {r.status === "Dibatalkan" && r.cancel_reason && <p className="text-[11px] text-slate-500">Batal: {r.cancel_reason}</p>}
              {r.status === "Ditolak" && r.notes && <p className="text-[11px] text-rose-600">{r.notes}</p>}
            </div>
            <div className="text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Dikirim</p>
              <p className="font-bold tabular-nums text-slate-800">{fmtQty(r.qty_expected)} <span className="text-[11px] font-normal text-slate-400">{unit}</span></p>
            </div>
            <div className="min-w-[80px] text-center">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Diterima</p>
              <p className="tabular-nums text-slate-600">
                {received ? fmtQty(r.qty_received) : "—"}
                {diff !== 0 && <span className={cn("ml-1 text-[11px] font-semibold", diff < 0 ? "text-rose-600" : "text-emerald-600")}>({diff > 0 ? "+" : ""}{fmtQty(diff)})</span>}
              </p>
            </div>
            <span className={cn("w-[84px] rounded-md px-2 py-0.5 text-center text-[11px] font-semibold", DIST_TONE[r.status] || "bg-slate-100 text-slate-500")}>
              {r.status}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Edit nama, satuan, stok & stok minimum satu item Gudang Sentral. */
function EditItemModal({ row, units, outletUnit, onClose, onSaved, onError }) {
  const [form, setForm] = useState(() => ({
    name: row.name, unit: row.unit || "", qty: fmtQty(row.qty_current), min: fmtQty(row.min_stock), notes: "",
  }));
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const round = (v) => Math.round(parseQty(v) * 100) / 100;
  const before = Number(row.qty_current);
  const diff = Math.round((round(form.qty) - before) * 100) / 100;
  const unit = form.unit.trim();
  const same = (a, b) => (a || "").toLowerCase() === (b || "").toLowerCase();
  const unitChanged = unit && !same(unit, row.unit);

  const submit = async () => {
    if (!form.name.trim()) return onError("Nama item wajib diisi");
    if (!unit) return onError("Satuan wajib diisi");
    if (form.qty === "") return onError("Stok wajib diisi");
    setBusy(true);
    try {
      const r = await api(`/warehouse/alora/stock/${row.item_id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: form.name.trim(), unit, qty_current: round(form.qty), qty_before: before,
          min_stock: round(form.min), notes: form.notes.trim(),
        }),
      });
      onSaved(r.message);
    } catch (e) {
      onError(e.message);
      setBusy(false);
    }
  };

  return (
    <WhModal title="Edit Item" subtitle={row.name} icon={HiOutlinePencilSquare} tone="violet" busy={busy} onClose={onClose}
      footer={<>
        <BtnSecondary onClick={onClose} disabled={busy}>Batal</BtnSecondary>
        <BtnPrimary onClick={submit} busy={busy} disabled={busy}>Simpan</BtnPrimary>
      </>}>
      <div>
        <FieldLabel required>Nama item</FieldLabel>
        <input value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={150} aria-label="Nama item" className={inputCls} />
      </div>
      <div>
        <FieldLabel required>Satuan</FieldLabel>
        <input value={form.unit} onChange={(e) => set("unit", e.target.value)} maxLength={30} list="wh-edit-units" aria-label="Satuan" className={inputCls} />
        <datalist id="wh-edit-units">{units.map((u) => <option key={u} value={u} />)}</datalist>
        {unitChanged && (
          <p className="mt-1.5 text-[11px] font-semibold text-amber-700">
            Angka stok tidak dikonversi. Sesuaikan stok dan stok minimum ke satuan {unit}.
          </p>
        )}
        {unit && outletUnit && !same(unit, outletUnit) && (
          <p className="mt-1.5 text-[11px] font-semibold text-amber-700">
            Satuan di outlet {outletUnit}. Qty distribusi masuk ke outlet dengan angka yang sama.
          </p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <FieldLabel required>Stok</FieldLabel>
          <input value={form.qty} onChange={(e) => set("qty", cleanQtyInput(e.target.value))} inputMode="decimal" aria-label="Stok" className={inputCls} />
        </div>
        <div>
          <FieldLabel>Stok minimum</FieldLabel>
          <input value={form.min} onChange={(e) => set("min", cleanQtyInput(e.target.value))} inputMode="decimal" aria-label="Stok minimum" className={inputCls} />
        </div>
      </div>
      {Number(row.in_transit) > 0 && (
        <p className="text-[11px] text-slate-500">Stok termasuk {fmtQty(row.in_transit)} {row.unit} yang sedang dikirim.</p>
      )}
      {diff !== 0 && form.qty !== "" && (
        <div>
          <p className="mb-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
            Stok {fmtQty(before)} → <b className="text-slate-800">{fmtQty(round(form.qty))}</b>
            <span className={cn("ml-1.5 font-semibold", diff > 0 ? "text-emerald-600" : "text-rose-600")}>({diff > 0 ? "+" : ""}{fmtQty(diff)})</span>
          </p>
          <FieldLabel>Alasan ubah stok</FieldLabel>
          <input value={form.notes} onChange={(e) => set("notes", e.target.value)} maxLength={400} aria-label="Alasan" className={inputCls} placeholder="Mis. salah input saldo awal" />
        </div>
      )}
    </WhModal>
  );
}

/** Riwayat SO Gudang, harga masuk & distribusi satu item Gudang Sentral. */
export default function StockHistoryModal({ row, units = [], onClose, onError, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState("so");
  const [data, setData] = useState(null);
  const [dist, setDist] = useState(null);

  useEffect(() => {
    api(`/warehouse/alora/stock/${row.item_id}/history`)
      .then((r) => setData(r.data))
      .catch((e) => { onError(e.message); onClose(); });
  }, [row.item_id, onError, onClose]);

  useEffect(() => {
    api(`/warehouse/alora/distributions?item_id=${row.item_id}&limit=200`)
      .then((r) => setDist(r.data || []))
      .catch(() => setDist([]));
  }, [row.item_id]);

  if (editing) {
    return <EditItemModal row={row} units={units} outletUnit={data?.item.outlet_unit} onClose={() => setEditing(false)}
      onSaved={onSaved} onError={onError} />;
  }

  return (
    <WhModal title={row.name} subtitle={`Stok ${fmtQty(row.qty_current)} · tersedia ${fmtQty(row.available)} ${row.unit || ""}`}
      icon={HiOutlineChartBar} tone="violet" size="max-w-2xl" onClose={onClose}>
      <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="inline-flex max-w-full flex-wrap rounded-lg bg-slate-100 p-0.5">
        {TABS.map((t) => (
          <button key={t.key} type="button" onClick={() => setTab(t.key)}
            className={cn("inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-semibold transition",
              tab === t.key ? "bg-white text-[#5f1340] shadow-sm" : "text-slate-500 hover:text-slate-700")}>
            <t.icon className="h-4 w-4" /> {t.label}
            {(t.key === "dist" ? dist : data) && (
              <span className="rounded-full bg-slate-200/70 px-1.5 text-[10px] font-bold text-slate-600">
                {t.key === "so" ? data.so.length : t.key === "price" ? data.prices.length : dist.length}
              </span>
            )}
          </button>
        ))}
      </div>
        <button type="button" onClick={() => setEditing(true)} disabled={!data}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#5f1340]/20 bg-[#5f1340]/5 px-3 text-[13px] font-semibold text-[#5f1340] transition hover:bg-[#5f1340]/10 disabled:opacity-50">
          <HiOutlinePencilSquare className="h-4 w-4" /> Edit
        </button>
      </div>

      {tab === "dist" ? (
        <DistList rows={dist} unit={row.unit} />
      ) : !data ? (
        <div className="py-12"><div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-[#5f1340]" /></div>
      ) : tab === "so" ? (
        <SoList rows={data.so} unit={data.item.unit} />
      ) : (
        <PriceList rows={data.prices} stats={data.price_stats} unit={data.item.unit} />
      )}
    </WhModal>
  );
}
