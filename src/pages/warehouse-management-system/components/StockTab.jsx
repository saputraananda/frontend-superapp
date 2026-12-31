import { useCallback, useEffect, useMemo, useState } from "react";
import { HiOutlineClipboardDocumentCheck, HiOutlineChevronRight, HiOutlineExclamationTriangle } from "react-icons/hi2";
import { api, apiUpload } from "../../../lib/api";
import { WhModal, FieldLabel, PhotoInput, BtnPrimary, BtnSecondary } from "./WhModal";
import StockHistoryModal from "./StockHistoryModal";
import { WhTable, TableMessage, CardMessage, Toolbar, SearchBox } from "./WhTable";
import { cn, fmtQty, fmtRp, fmtDateTime, fmtName, parseQty, cleanQtyInput, inputCls, TD } from "../utils/whFormat";
import CutoffPeriodFilter from "../../my-waschen/components/CutoffPeriodFilter";
import useCutoffPeriod from "../../my-waschen/hooks/useCutoffPeriod";

const HEAD = [
  { label: "No", className: "w-10" },
  { label: "Item" },
  { label: "Stok Awal" },
  { label: "Stock In" },
  { label: "SO" },
  { label: "Stok" },
  { label: "Min" },
  { label: "Dikirim" },
  { label: "Tersedia" },
  { label: "Harga" },
  { label: "Aksi" },
];

function LowBadge() {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-rose-600">
      <HiOutlineExclamationTriangle className="h-3.5 w-3.5" /> Di bawah minimum
    </span>
  );
}

function Available({ value }) {
  return (
    <span className={cn("inline-block min-w-[2.5rem] rounded-md px-2 py-0.5 text-center font-bold tabular-nums",
      value > 0 ? "bg-emerald-50 text-emerald-700" : value < 0 ? "bg-rose-50 text-rose-600" : "bg-slate-100 text-slate-400")}>
      {fmtQty(value)}
    </span>
  );
}

/** SO terakhir di periode: qty hitung fisik, selisih, waktu & petugas. */
function SoCell({ value }) {
  if (!value) return <span className="text-slate-300">—</span>;
  return (
    <span className="block leading-tight">
      <span className="font-semibold tabular-nums text-slate-800">{fmtQty(value.qty)}</span>
      {value.diff ? (
        <span className={cn("ml-1 text-[11px] font-semibold tabular-nums", value.diff < 0 ? "text-rose-600" : "text-emerald-600")}>
          ({value.diff > 0 ? "+" : ""}{fmtQty(value.diff)})
        </span>
      ) : null}
      <span className="mt-0.5 block text-[11px] text-slate-400">{fmtDateTime(value.at)}{value.by ? ` · ${fmtName(value.by).split(" ")[0]}` : ""}</span>
    </span>
  );
}

function SoButton({ onClick, short }) {
  return (
    <button type="button" title="SO Gudang" onClick={(e) => { e.stopPropagation(); onClick(); }}
      className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#5f1340]/20 bg-[#5f1340]/5 px-2.5 text-xs font-semibold text-[#5f1340] transition hover:bg-[#5f1340]/10">
      <HiOutlineClipboardDocumentCheck className="h-4 w-4" /> {short ? "SO" : "SO Gudang"}
    </button>
  );
}

/** Kartu stok di HP: angka Tersedia paling menonjol, info kosong tidak ditampilkan. */
function StockCard({ r, onOpen, onCount }) {
  const figures = [
    ["Stok awal", fmtQty(r.stok_awal)],
    ["Masuk", r.stock_in ? `+${fmtQty(r.stock_in)}` : "0", r.stock_in && "text-emerald-700"],
    ["Dikirim", fmtQty(r.in_transit), r.in_transit && "text-sky-700"],
    ["Minimum", r.min_stock ? fmtQty(r.min_stock) : "—", r.is_low && "text-rose-600"],
  ];
  return (
    <div onClick={onOpen}
      className={cn("flex cursor-pointer flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition active:scale-[0.99]",
        r.is_low ? "border-rose-200" : "border-slate-200")}>
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold leading-snug text-slate-800">{r.name}</p>
          {r.last_price != null && <p className="mt-0.5 text-xs tabular-nums text-slate-500">{fmtRp(r.last_price)} / {r.unit}</p>}
          {r.is_low && <div className="mt-1.5"><LowBadge /></div>}
        </div>
        <div className="shrink-0 text-right">
          <p className="leading-none">
            <span className={cn("text-2xl font-bold tabular-nums",
              r.is_low || r.available < 0 ? "text-rose-600" : r.available > 0 ? "text-slate-800" : "text-slate-300")}>{fmtQty(r.available)}</span>
            <span className="ml-1 text-xs font-medium text-slate-500">{r.unit}</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Tersedia</p>
        </div>
      </div>
      <div className="mx-4 my-3.5 grid grid-cols-4 divide-x divide-slate-200/70 rounded-xl bg-slate-50 py-2.5">
        {figures.map(([label, value, tone]) => (
          <div key={label} className="min-w-0 px-1 text-center">
            <p className={cn("truncate text-[13px] font-semibold tabular-nums", tone || "text-slate-700")}>{value}</p>
            <p className="mt-0.5 truncate text-[10.5px] text-slate-400">{label}</p>
          </div>
        ))}
      </div>
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-2.5">
        {r.so ? (
          <div className="min-w-0 text-[11px] leading-snug text-slate-400">
            <p className="text-slate-600">SO <b className="tabular-nums">{fmtQty(r.so.qty)}</b>
              {r.so.diff ? <span className={cn("ml-1 font-semibold", r.so.diff < 0 ? "text-rose-600" : "text-emerald-600")}>({r.so.diff > 0 ? "+" : ""}{fmtQty(r.so.diff)})</span> : null}
            </p>
            <p className="truncate">{fmtDateTime(r.so.at)}{r.so.by ? ` · ${fmtName(r.so.by).split(" ")[0]}` : ""}</p>
          </div>
        ) : <p className="text-[11px] text-slate-400">Belum SO periode ini</p>}
        <SoButton onClick={onCount} />
      </div>
    </div>
  );
}

/**
 * Stok Gudang Sentral.
 * Dalam Pengiriman = sudah didistribusikan tapi belum di-Approve outlet (stok belum berkurang).
 * Tersedia = Stok − Dalam Pengiriman (yang boleh didistribusikan lagi).
 */
export default function StockTab({ onToast, onChanged, reloadKey, liveKey, onlyLow, onOnlyLow }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [onlyStock, setOnlyStock] = useState(true);
  const cutoff = useCutoffPeriod();
  const { dateFrom, dateTo } = cutoff;
  const [count, setCount] = useState(null);
  const [history, setHistory] = useState(null);
  const closeHistory = useCallback(() => setHistory(null), []);
  const historyError = useCallback((m) => onToast(m, "error"), [onToast]);

  // quiet = muat ulang otomatis (realtime) tanpa spinner / toast
  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (onlyStock && !onlyLow) qs.set("only_stock", "1");
      if (dateFrom && dateTo) { qs.set("date_from", dateFrom); qs.set("date_to", dateTo); }
      const r = await api(`/warehouse/alora/stock?${qs}`);
      setRows(r.data || []);
    } catch (e) {
      if (!quiet) onToast(e.message, "error");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [onlyStock, onlyLow, dateFrom, dateTo, onToast]);

  useEffect(() => { load(); }, [load, reloadKey]);
  useEffect(() => { if (liveKey) load(true); }, [liveKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => (!onlyLow || r.is_low) && (!q || `${r.name} ${r.code || ""}`.toLowerCase().includes(q)));
  }, [rows, search, onlyLow]);

  const units = useMemo(() => [...new Set(rows.map((r) => r.unit).filter(Boolean))].sort(), [rows]);

  const emptyText = onlyLow ? "Tidak ada item di bawah stok minimum" : onlyStock ? "Belum ada barang di Warehouse" : "Tidak ada item";
  const cards = loading ? <CardMessage loading /> : visible.length === 0 ? <CardMessage text={emptyText} /> : visible.map((r) => (
    <StockCard key={r.item_id} r={r} onOpen={() => setHistory(r)} onCount={() => setCount(r)} />
  ));

  return (
    <div>
      <div className="border-b border-slate-100 px-3 py-3 sm:px-4">
        <CutoffPeriodFilter cutoff={cutoff} />
      </div>
      <Toolbar>
        <SearchBox value={search} onChange={setSearch} placeholder="Cari item..." />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 sm:ml-auto">
        <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-600">
          <input type="checkbox" checked={onlyLow} onChange={(e) => onOnlyLow(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-[#5f1340]" />
          Di bawah minimum
        </label>
        <label className={cn("inline-flex items-center gap-2 text-[13px] font-medium text-slate-600", onlyLow ? "opacity-50" : "cursor-pointer")}>
          <input type="checkbox" checked={onlyStock} disabled={onlyLow} onChange={(e) => setOnlyStock(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-[#5f1340]" />
          Hanya yang pernah masuk gudang
        </label>
        </div>
      </Toolbar>

      <WhTable wide plainCards head={HEAD} cards={cards}>
        {loading ? (
          <TableMessage colSpan={HEAD.length} loading />
        ) : visible.length === 0 ? (
          <TableMessage colSpan={HEAD.length} text={emptyText} />
        ) : visible.map((r, i) => (
          <tr key={r.item_id} onClick={() => setHistory(r)} title="Lihat riwayat SO & harga"
            className="group cursor-pointer transition hover:bg-slate-50/70">
            <td className={cn(TD, "text-slate-400 tabular-nums")}>{i + 1}</td>
            <td className={TD}>
              <p className="font-semibold text-slate-800 group-hover:text-[#5f1340]">
                {r.name}
                <HiOutlineChevronRight className="ml-1 inline h-3.5 w-3.5 text-slate-300 group-hover:text-[#5f1340]" />
              </p>
              <p className="whitespace-nowrap text-[11px] text-slate-400">Update {fmtDateTime(r.updated_at)}</p>
              {r.is_low && <div className="mt-1"><LowBadge /></div>}
            </td>
            <td className={cn(TD, "tabular-nums")}>{fmtQty(r.stok_awal)}</td>
            <td className={cn(TD, "tabular-nums", r.stock_in ? "font-semibold text-emerald-700" : "text-slate-300")}>
              {r.stock_in ? `+${fmtQty(r.stock_in)}` : "—"}
            </td>
            <td className={TD}><SoCell value={r.so} /></td>
            <td className={cn(TD, "whitespace-nowrap font-bold tabular-nums text-slate-800")}>
              {fmtQty(r.qty_current)} <span className="font-normal text-slate-400">{r.unit}</span>
            </td>
            <td className={cn(TD, "tabular-nums", r.min_stock ? "text-slate-600" : "text-slate-300")}>{r.min_stock ? fmtQty(r.min_stock) : "—"}</td>
            <td className={cn(TD, "tabular-nums", r.in_transit ? "font-semibold text-sky-700" : "text-slate-300")}>
              {r.in_transit ? fmtQty(r.in_transit) : "—"}
            </td>
            <td className={TD}><Available value={r.available} /></td>
            <td className={cn(TD, "whitespace-nowrap tabular-nums")}>{fmtRp(r.last_price)}</td>
            <td className={TD}><SoButton short onClick={() => setCount(r)} /></td>
          </tr>
        ))}
      </WhTable>

      {history && (
        <StockHistoryModal row={history} units={units} onClose={closeHistory} onError={historyError}
          onSaved={(m) => { onToast(m); setHistory(null); load(true); onChanged?.(); }} />
      )}
      {count && (
        <StockCountModal row={count} onClose={() => setCount(null)}
          onDone={(m) => { onToast(m); setCount(null); load(); onChanged?.(); }}
          onError={(m) => onToast(m, "error")} />
      )}
    </div>
  );
}

function StockCountModal({ row, onClose, onDone, onError }) {
  const [qty, setQty] = useState("");
  const [notes, setNotes] = useState("");
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  // Barang Dalam Pengiriman sudah keluar fisik → pembanding = Tersedia
  const diff = qty === "" ? 0 : Math.round((parseQty(qty) - Number(row.available)) * 100) / 100;

  const submit = async () => {
    if (qty === "") return onError("Isi hasil hitung fisik");
    if (diff && !notes.trim()) return onError("Ada selisih — isi catatan penyebabnya");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("item_id", String(row.item_id));
      fd.append("qty_counted", String(parseQty(qty)));
      if (notes.trim()) fd.append("notes", notes.trim());
      if (photo) fd.append("photo", photo);
      const r = await apiUpload("/warehouse/alora/stock-count", { method: "POST", body: fd });
      onDone(r.message);
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <WhModal title="SO Gudang" subtitle={row.name} icon={HiOutlineClipboardDocumentCheck} tone="violet"
      busy={busy} onClose={onClose}
      footer={<>
        <BtnSecondary onClick={onClose} disabled={busy}>Batal</BtnSecondary>
        <BtnPrimary onClick={submit} busy={busy} disabled={busy}>Simpan SO</BtnPrimary>
      </>}>
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs">
        <div><p className="text-slate-400">Seharusnya ada di gudang</p><p className="font-bold text-slate-700">{fmtQty(row.available)} {row.unit}</p></div>
        <div><p className="text-slate-400">Dalam pengiriman</p><p className="font-bold text-slate-700">{fmtQty(row.in_transit)} {row.unit}</p></div>
      </div>
      <div>
        <FieldLabel required>Hasil hitung fisik ({row.unit || "satuan"})</FieldLabel>
        <input value={qty} onChange={(e) => setQty(cleanQtyInput(e.target.value))} inputMode="decimal" className={inputCls} autoFocus />
        <p className="mt-1 text-[11px] text-slate-400">
          Hitung barang yang secara fisik ada di gudang. Barang "Dalam Pengiriman" sudah keluar, jangan dihitung.
        </p>
        {qty !== "" && (
          <p className={cn("mt-1 text-[11px] font-semibold", diff ? "text-amber-600" : "text-emerald-600")}>
            {diff ? `Selisih ${diff > 0 ? "+" : ""}${fmtQty(diff)} ${row.unit || ""}` : "Sesuai stok sistem"}
          </p>
        )}
      </div>
      <div>
        <FieldLabel required={diff !== 0}>Catatan</FieldLabel>
        <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500}
          className={cn(inputCls, "resize-none")} placeholder="Penyebab selisih / keterangan" />
      </div>
      <PhotoInput file={photo} onChange={setPhoto} />
    </WhModal>
  );
}
