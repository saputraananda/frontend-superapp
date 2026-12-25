import { useCallback, useEffect, useMemo, useState } from "react";
import { HiOutlineClipboardDocumentCheck, HiOutlineChevronRight } from "react-icons/hi2";
import { api, apiUpload } from "../../../lib/api";
import { WhModal, FieldLabel, PhotoInput, BtnPrimary, BtnSecondary } from "./WhModal";
import StockHistoryModal from "./StockHistoryModal";
import { WhTable, TableMessage, CardMessage, CardField, Toolbar, SearchBox } from "./WhTable";
import { cn, fmtQty, fmtRp, fmtDateTime, fmtName, parseQty, cleanQtyInput, inputCls, TD } from "../utils/whFormat";
import CutoffPeriodFilter from "../../my-waschen/components/CutoffPeriodFilter";
import useCutoffPeriod from "../../my-waschen/hooks/useCutoffPeriod";

const HEAD = [
  { label: "No", className: "w-14" },
  { label: "Item" },
  { label: "Stok Awal" },
  { label: "Stock In" },
  { label: "SO" },
  { label: "Stok" },
  { label: "Dalam Pengiriman" },
  { label: "Tersedia" },
  { label: "Harga Terakhir" },
  { label: "Aksi" },
];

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

function SoButton({ onClick }) {
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); onClick(); }}
      className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#5f1340]/20 bg-[#5f1340]/5 px-2.5 text-xs font-semibold text-[#5f1340] transition hover:bg-[#5f1340]/10">
      <HiOutlineClipboardDocumentCheck className="h-4 w-4" /> SO Gudang
    </button>
  );
}

/**
 * Stok Gudang Sentral.
 * Dalam Pengiriman = sudah didistribusikan tapi belum di-Approve outlet (stok belum berkurang).
 * Tersedia = Stok − Dalam Pengiriman (yang boleh didistribusikan lagi).
 */
export default function StockTab({ onToast, onChanged, reloadKey, liveKey }) {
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
      if (onlyStock) qs.set("only_stock", "1");
      if (dateFrom && dateTo) { qs.set("date_from", dateFrom); qs.set("date_to", dateTo); }
      const r = await api(`/warehouse/alora/stock?${qs}`);
      setRows(r.data || []);
    } catch (e) {
      if (!quiet) onToast(e.message, "error");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [onlyStock, dateFrom, dateTo, onToast]);

  useEffect(() => { load(); }, [load, reloadKey]);
  useEffect(() => { if (liveKey) load(true); }, [liveKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? rows.filter((r) => `${r.name} ${r.code || ""}`.toLowerCase().includes(q)) : rows;
  }, [rows, search]);

  const emptyText = onlyStock ? "Belum ada barang di Warehouse" : "Tidak ada item";
  const cards = loading ? <CardMessage loading /> : visible.length === 0 ? <CardMessage text={emptyText} /> : visible.map((r) => (
    <div key={r.item_id} onClick={() => setHistory(r)} className="cursor-pointer space-y-3 px-4 py-4 active:bg-slate-50">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-slate-800">{r.name}</p>
          <p className="text-xs text-slate-400">Update {fmtDateTime(r.updated_at)}</p>
        </div>
        <SoButton onClick={() => setCount(r)} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <CardField label="Stok Awal"><span className="tabular-nums">{fmtQty(r.stok_awal)}</span></CardField>
        <CardField label="Stock In"><span className="tabular-nums">{r.stock_in ? `+${fmtQty(r.stock_in)}` : "—"}</span></CardField>
        <CardField label="SO"><SoCell value={r.so} /></CardField>
      </div>
      <div className="grid grid-cols-4 gap-2">
        <CardField label="Stok"><b className="tabular-nums">{fmtQty(r.qty_current)}</b> <span className="text-slate-400">{r.unit}</span></CardField>
        <CardField label="Dikirim"><span className="tabular-nums">{r.in_transit ? fmtQty(r.in_transit) : "—"}</span></CardField>
        <CardField label="Tersedia"><Available value={r.available} /></CardField>
        <CardField label="Harga"><span className="tabular-nums">{fmtRp(r.last_price)}</span></CardField>
      </div>
    </div>
  ));

  return (
    <div>
      <div className="border-b border-slate-100 px-3 py-3 sm:px-4">
        <CutoffPeriodFilter cutoff={cutoff} />
      </div>
      <Toolbar>
        <SearchBox value={search} onChange={setSearch} placeholder="Cari item..." />
        <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-600 sm:ml-auto">
          <input type="checkbox" checked={onlyStock} onChange={(e) => setOnlyStock(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-[#5f1340]" />
          Hanya yang pernah masuk gudang
        </label>
      </Toolbar>

      <WhTable head={HEAD} cards={cards}>
        {loading ? (
          <TableMessage colSpan={HEAD.length} loading />
        ) : visible.length === 0 ? (
          <TableMessage colSpan={HEAD.length} text={emptyText} />
        ) : visible.map((r, i) => (
          <tr key={r.item_id} onClick={() => setHistory(r)} title="Lihat riwayat SO & harga"
            className="group cursor-pointer transition hover:bg-slate-50/70">
            <td className={cn(TD, "text-slate-400 tabular-nums")}>{i + 1}</td>
            <td className={TD}>
              <p className="inline-flex items-center gap-1 font-semibold text-slate-800 group-hover:text-[#5f1340]">
                {r.name}
                <HiOutlineChevronRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-[#5f1340]" />
              </p>
              <p className="text-[11px] text-slate-400">Update {fmtDateTime(r.updated_at)}</p>
            </td>
            <td className={cn(TD, "tabular-nums")}>{fmtQty(r.stok_awal)}</td>
            <td className={cn(TD, "tabular-nums", r.stock_in ? "font-semibold text-emerald-700" : "text-slate-300")}>
              {r.stock_in ? `+${fmtQty(r.stock_in)}` : "—"}
            </td>
            <td className={TD}><SoCell value={r.so} /></td>
            <td className={cn(TD, "whitespace-nowrap font-bold tabular-nums text-slate-800")}>
              {fmtQty(r.qty_current)} <span className="font-normal text-slate-400">{r.unit}</span>
            </td>
            <td className={cn(TD, "tabular-nums", r.in_transit ? "font-semibold text-sky-700" : "text-slate-300")}>
              {r.in_transit ? fmtQty(r.in_transit) : "—"}
            </td>
            <td className={TD}><Available value={r.available} /></td>
            <td className={cn(TD, "whitespace-nowrap tabular-nums")}>{fmtRp(r.last_price)}</td>
            <td className={TD}><SoButton onClick={() => setCount(r)} /></td>
          </tr>
        ))}
      </WhTable>

      {history && <StockHistoryModal row={history} onClose={closeHistory} onError={historyError} />}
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
