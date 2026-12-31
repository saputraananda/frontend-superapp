import { useCallback, useEffect, useState } from "react";
import { api } from "../../../lib/api";
import { WhTable, TableMessage, CardMessage, Toolbar, Pager } from "./WhTable";
import { cn, fmtQty, fmtRp, fmtDateTime, fmtName, MOVEMENT_LABEL, MOVEMENT_TONE, TD } from "../utils/whFormat";

const HEAD = [
  { label: "Waktu" },
  { label: "Item" },
  { label: "Mutasi" },
  { label: "Qty" },
  { label: "Stok" },
  { label: "Petugas" },
  { label: "Keterangan" },
];

const signOf = (r) => r.movement === "IN" ? "+" : r.movement === "OUT" ? "−" : r.movement === "SO"
  ? (Number(r.qty_after) >= Number(r.qty_before) ? "+" : "−") : "";

function MovementBadge({ m, refType }) {
  return (
    <span className={cn("inline-block shrink-0 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-semibold", MOVEMENT_TONE[m])}>
      {refType === "edit_stok" ? "Edit Stok" : MOVEMENT_LABEL[m] || m}
    </span>
  );
}

/** Riwayat mutasi stok Gudang Sentral (tr_wh_log). */
export default function LogTab({ onToast, reloadKey, liveKey }) {
  const [movement, setMovement] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const limit = 50;

  // quiet = muat ulang otomatis (realtime) tanpa spinner / toast
  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const q = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (movement) q.set("movement", movement);
      if (dateFrom) q.set("date_from", dateFrom);
      if (dateTo) q.set("date_to", dateTo);
      const r = await api(`/warehouse/alora/logs?${q}`);
      setRows(r.data || []);
      setTotal(r.total || 0);
    } catch (e) {
      if (!quiet) onToast(e.message, "error");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [page, movement, dateFrom, dateTo, onToast]);

  useEffect(() => { load(); }, [load, reloadKey]);
  useEffect(() => { if (liveKey) load(true); }, [liveKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const pages = Math.max(1, Math.ceil(total / limit));
  const filterCls = "h-9 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-600 outline-none focus:border-[#5f1340] focus:ring-2 focus:ring-[#5f1340]/15";

  const cards = loading ? <CardMessage loading /> : rows.length === 0 ? <CardMessage text="Belum ada mutasi" /> : rows.map((r) => (
    <div key={r.id} className="space-y-1.5 px-4 py-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-slate-800">{r.item_name}</p>
          <p className="text-[11px] text-slate-400">{fmtDateTime(r.created_at)} · {fmtName(r.employee_name)}</p>
        </div>
        <MovementBadge m={r.movement} refType={r.reference_type} />
      </div>
      <p className="text-[13px] tabular-nums text-slate-600">
        <b className="text-slate-800">{signOf(r)}{fmtQty(r.qty)} {r.unit}</b>
        <span className="text-slate-400"> · stok {fmtQty(r.qty_before)} → </span><b className="text-slate-800">{fmtQty(r.qty_after)}</b>
      </p>
      {r.notes && <p className="text-xs text-slate-500">{r.notes}</p>}
    </div>
  ));

  return (
    <div>
      <Toolbar>
        <select value={movement} onChange={(e) => { setMovement(e.target.value); setPage(1); }} className={cn(filterCls, "w-full sm:w-auto")}>
          <option value="">Semua mutasi</option>
          {Object.entries(MOVEMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
          <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} className={cn(filterCls, "min-w-0 flex-1")} />
          <span className="text-xs text-slate-400">s/d</span>
          <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} className={cn(filterCls, "min-w-0 flex-1")} />
        </div>
      </Toolbar>

      <WhTable head={HEAD} cards={cards}>
        {loading ? (
          <TableMessage colSpan={HEAD.length} loading />
        ) : rows.length === 0 ? (
          <TableMessage colSpan={HEAD.length} text="Belum ada mutasi" />
        ) : rows.map((r) => (
          <tr key={r.id} className="transition hover:bg-slate-50/70">
            <td className={cn(TD, "whitespace-nowrap text-xs text-slate-500")}>{fmtDateTime(r.created_at)}</td>
            <td className={cn(TD, "font-semibold text-slate-800")}>{r.item_name}</td>
            <td className={TD}><MovementBadge m={r.movement} refType={r.reference_type} /></td>
            <td className={cn(TD, "whitespace-nowrap tabular-nums")}>
              <p className="font-bold text-slate-800">{signOf(r)}{fmtQty(r.qty)} <span className="font-normal text-slate-400">{r.unit}</span></p>
              {r.unit_price != null && <p className="text-[11px] text-slate-400">@ {fmtRp(r.unit_price)}</p>}
            </td>
            <td className={cn(TD, "whitespace-nowrap tabular-nums text-slate-500")}>
              {fmtQty(r.qty_before)} → <b className="text-slate-800">{fmtQty(r.qty_after)}</b>
            </td>
            <td className={cn(TD, "font-medium text-slate-700")}>{fmtName(r.employee_name)}</td>
            <td className={cn(TD, "text-xs text-slate-500")}>
              <p className="mx-auto max-w-[260px]">{r.notes || "—"}</p>
            </td>
          </tr>
        ))}
      </WhTable>
      <Pager page={page} pages={pages} total={total} unit="mutasi" onPage={setPage} />
    </div>
  );
}
