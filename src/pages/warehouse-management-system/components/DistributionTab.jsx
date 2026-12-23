import { useCallback, useEffect, useState } from "react";
import { HiOutlinePlus, HiOutlinePhoto, HiOutlineNoSymbol } from "react-icons/hi2";
import { api, waschenPosUploadUrl } from "../../../lib/api";
import { WhModal, FieldLabel, BtnPrimary, BtnSecondary } from "./WhModal";
import { WhTable, TableMessage, CardMessage, CardField, Toolbar, SearchBox, Segmented, Pager } from "./WhTable";
import CreateDistributionModal from "./CreateDistributionModal";
import { cn, fmtQty, fmtDateTime, fmtName, inputCls, TD } from "../utils/whFormat";

const STATUS = [
  { key: "Dikirim", label: "Dikirim" },
  { key: "Diterima", label: "Diterima" },
  { key: "Ditolak", label: "Ditolak" },
  { key: "Dibatalkan", label: "Dibatalkan" },
];

/** Qty diterima + selisih terhadap qty kirim. */
function ReceivedQty({ r }) {
  if (r.qty_received == null) return <span className="text-slate-300">—</span>;
  const diff = Math.round((r.qty_received - r.qty_expected) * 100) / 100;
  return (
    <span>
      <span className="block whitespace-nowrap font-bold tabular-nums text-emerald-700">{fmtQty(r.qty_received)} {r.unit}</span>
      {diff !== 0 && r.status === "Diterima" && (
        <span className="block text-[11px] text-amber-600">selisih {diff > 0 ? "+" : "−"}{fmtQty(Math.abs(diff))}</span>
      )}
    </span>
  );
}

/** Kolom hasil: penerima outlet / penolak / pembatal. */
function Outcome({ r }) {
  if (r.status === "Dibatalkan") {
    return (
      <div>
        <p className="font-medium text-slate-700">{fmtName(r.cancelled_by_name)}</p>
        <p className="whitespace-nowrap text-[11px] text-slate-400">{fmtDateTime(r.cancelled_at)}</p>
        {r.cancel_reason && <p className="mx-auto mt-1 max-w-[220px] text-[11px] text-rose-600">{r.cancel_reason}</p>}
      </div>
    );
  }
  return (
    <div className="inline-flex items-center gap-2">
      <div>
        <p className="font-medium text-slate-700">{fmtName(r.received_by_name)}</p>
        <p className="whitespace-nowrap text-[11px] text-slate-400">{fmtDateTime(r.received_at)}</p>
        {r.notes && <p className={cn("mx-auto mt-1 max-w-[220px] text-[11px]", r.status === "Ditolak" ? "text-rose-600" : "text-slate-500")}>{r.notes}</p>}
      </div>
      {r.photo_url && (
        <a href={waschenPosUploadUrl(r.photo_url)} target="_blank" rel="noreferrer" title="Foto penerimaan"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-[#5f1340]/30 hover:text-[#5f1340]">
          <HiOutlinePhoto className="h-4 w-4" />
        </a>
      )}
    </div>
  );
}

function CancelButton({ onClick, full }) {
  return (
    <button type="button" onClick={onClick}
      className={cn("inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600",
        full && "w-full")}>
      <HiOutlineNoSymbol className="h-4 w-4" /> Batalkan
    </button>
  );
}

/** Distribusi Warehouse Alora → outlet / unit bisnis. Status per kiriman (tujuan × item). */
export default function DistributionTab({ onToast, onChanged, reloadKey, liveKey }) {
  const [status, setStatus] = useState("Dikirim");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [cancel, setCancel] = useState(null);
  const limit = 50;

  // quiet = muat ulang otomatis (realtime) tanpa spinner / toast
  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const q = new URLSearchParams({ status, page: String(page), limit: String(limit) });
      if (search.trim()) q.set("search", search.trim());
      const r = await api(`/warehouse/alora/distributions?${q}`);
      setRows(r.data || []);
      setTotal(r.total || 0);
      setCounts(r.counts || {});
    } catch (e) {
      if (!quiet) onToast(e.message, "error");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [status, page, search, onToast]);

  useEffect(() => { load(); }, [load, reloadKey]);
  useEffect(() => { if (liveKey) load(true); }, [liveKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const done = (msg) => { onToast(msg); setCreating(false); setCancel(null); load(); onChanged?.(); };
  const sent = status === "Dikirim";
  const emptyText = sent ? "Tidak ada kiriman yang menunggu diterima outlet" : "Belum ada data";
  const head = [
    { label: "No", className: "w-12" },
    { label: "Distribusi" },
    { label: "Tujuan" },
    { label: "Item" },
    { label: "Qty Kirim" },
    ...(sent ? [{ label: "Aksi" }] : [{ label: "Diterima" }, { label: status === "Dibatalkan" ? "Dibatalkan" : "Penerima" }]),
  ];

  const cards = loading ? <CardMessage loading /> : rows.length === 0 ? <CardMessage text={emptyText} /> : rows.map((r) => (
    <div key={r.id} className="space-y-3 px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-slate-800">{r.item_name}</p>
          <p className="text-xs text-slate-500">{r.outlet_name}</p>
        </div>
        <span className="shrink-0 rounded-md bg-sky-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-sky-700">{r.transfer_no}</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <CardField label="Qty Kirim"><b className="tabular-nums">{fmtQty(r.qty_expected)}</b> <span className="text-slate-400">{r.unit}</span></CardField>
        <CardField label="Dikirim">{fmtName(r.created_by_name)}<p className="text-[11px] text-slate-400">{fmtDateTime(r.created_at)}</p></CardField>
        {!sent && <CardField label="Diterima"><ReceivedQty r={r} /></CardField>}
        {!sent && <CardField label={status === "Dibatalkan" ? "Dibatalkan" : "Outlet"}><Outcome r={r} /></CardField>}
      </div>
      {sent && <CancelButton full onClick={() => setCancel(r)} />}
    </div>
  ));

  return (
    <div>
      <Toolbar>
        <Segmented value={status} onChange={(k) => { setStatus(k); setPage(1); }}
          options={STATUS.map((s) => ({ ...s, count: s.key === "Dikirim" ? counts.Dikirim : 0 }))} />
        <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
          <SearchBox value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Cari no / item / tujuan..." className="flex-1" />
          <button type="button" onClick={() => setCreating(true)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#5f1340] px-3.5 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#4a0d31]">
            <HiOutlinePlus className="h-4 w-4" /> Buat Distribusi
          </button>
        </div>
      </Toolbar>

      <WhTable head={head} cards={cards}>
        {loading ? (
          <TableMessage colSpan={head.length} loading />
        ) : rows.length === 0 ? (
          <TableMessage colSpan={head.length} text={emptyText} />
        ) : rows.map((r, i) => (
          <tr key={r.id} className="transition hover:bg-slate-50/70">
            <td className={cn(TD, "text-slate-400 tabular-nums")}>{(page - 1) * limit + i + 1}</td>
            <td className={TD}>
              <span className="inline-block whitespace-nowrap rounded-md bg-sky-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-sky-700">{r.transfer_no}</span>
              <p className="mt-1 whitespace-nowrap text-[11px] text-slate-400">{fmtDateTime(r.created_at)} · {fmtName(r.created_by_name)}</p>
            </td>
            <td className={cn(TD, "font-medium text-slate-700")}>{r.outlet_name}</td>
            <td className={cn(TD, "font-semibold text-slate-800")}>{r.item_name}</td>
            <td className={cn(TD, "whitespace-nowrap font-semibold tabular-nums text-slate-800")}>
              {fmtQty(r.qty_expected)} <span className="font-normal text-slate-400">{r.unit}</span>
            </td>
            {sent ? (
              <td className={TD}><CancelButton onClick={() => setCancel(r)} /></td>
            ) : (
              <>
                <td className={TD}><ReceivedQty r={r} /></td>
                <td className={TD}><Outcome r={r} /></td>
              </>
            )}
          </tr>
        ))}
      </WhTable>
      <Pager page={page} pages={Math.max(1, Math.ceil(total / limit))} total={total} unit="kiriman" onPage={setPage} />

      {creating && <CreateDistributionModal onClose={() => setCreating(false)} onDone={done} onError={(m) => onToast(m, "error")} />}
      {cancel && <CancelModal row={cancel} onClose={() => setCancel(null)} onDone={done} onError={(m) => onToast(m, "error")} />}
    </div>
  );
}

function CancelModal({ row, onClose, onDone, onError }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!reason.trim()) return onError("Alasan pembatalan wajib diisi");
    setBusy(true);
    try {
      const r = await api(`/warehouse/alora/distributions/${row.id}/cancel`, {
        method: "POST", body: JSON.stringify({ reason: reason.trim() }),
      });
      onDone(r.message);
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <WhModal title="Batalkan Kiriman" subtitle={`${row.transfer_no} · ${row.item_name} → ${row.outlet_name}`}
      icon={HiOutlineNoSymbol} tone="rose" busy={busy} onClose={onClose}
      footer={<>
        <BtnSecondary onClick={onClose} disabled={busy}>Kembali</BtnSecondary>
        <BtnPrimary tone="rose" onClick={submit} busy={busy} disabled={busy}>Batalkan Kiriman</BtnPrimary>
      </>}>
      <p className="text-xs text-slate-500">
        {fmtQty(row.qty_expected)} {row.unit} kembali tersedia di Warehouse. Outlet tidak bisa menerima kiriman ini lagi.
      </p>
      <div>
        <FieldLabel required>Alasan</FieldLabel>
        <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} autoFocus
          placeholder="Mis. salah outlet / salah qty" className={cn(inputCls, "resize-none")} />
      </div>
    </WhModal>
  );
}
