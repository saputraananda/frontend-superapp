import { useCallback, useEffect, useState } from "react";
import {
  HiOutlineCheckCircle, HiOutlineXCircle, HiOutlinePhoto, HiOutlineCheck, HiOutlinePlus,
} from "react-icons/hi2";
import { api, apiUpload, assetUrl } from "../../../lib/api";
import ManualReceiptModal from "./ManualReceiptModal";
import { WhModal, FieldLabel, PhotoInput, BtnPrimary, BtnSecondary } from "./WhModal";
import { WhTable, TableMessage, CardMessage, CardField, Toolbar, SearchBox, Segmented } from "./WhTable";
import { cn, fmtQty, fmtRp, fmtDateTime, fmtName, parseQty, cleanQtyInput, inputCls, TD } from "../utils/whFormat";

const PAY_LABEL = { cash: "Cash", kredit: "Kredit" };

const STATUS_TABS = [
  { key: "Menunggu", label: "Menunggu Diterima" },
  { key: "Diterima", label: "Diterima" },
  { key: "Ditolak", label: "Ditolak" },
];

/** Kolom "Dibayar" untuk barang masuk di luar pengajuan: tampilkan sumbernya. */
function SourceBadge({ label }) {
  return <span className="inline-block rounded-md bg-violet-50 px-1.5 py-0.5 text-[11px] font-semibold text-violet-700">{label}</span>;
}

function PayBadge({ method }) {
  if (!method) return null;
  return (
    <span className={cn("rounded px-1.5 py-px text-[10px] font-semibold",
      method === "kredit" ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700")}>
      {PAY_LABEL[method] || method}
    </span>
  );
}

/** Tombol Tolak/Terima (Menunggu) atau hasil proses (Diterima/Ditolak). */
function RowAction({ r, onReceive, onReject, full = false }) {
  if (r.wh_status === "Menunggu") {
    return (
      <div className={cn("gap-2", full ? "grid grid-cols-2" : "inline-flex")}>
        <button type="button" onClick={() => onReject(r)}
          className="inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600">
          <HiOutlineXCircle className="h-4 w-4" /> Tolak
        </button>
        <button type="button" onClick={() => onReceive(r)}
          className="inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-emerald-600 px-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700">
          <HiOutlineCheck className="h-4 w-4" /> Terima
        </button>
      </div>
    );
  }
  if (r.wh_status === "Diterima") {
    const diff = Number(r.qty_received) - Number(r.qty);
    return (
      <div className="inline-flex items-center gap-2">
        <span>
          <span className="block whitespace-nowrap font-bold tabular-nums text-emerald-700">+{fmtQty(r.qty_received)} {r.unit}</span>
          {diff !== 0 && (
            <span className="block text-[11px] text-amber-600">selisih {diff > 0 ? "+" : "−"}{fmtQty(Math.abs(diff))}</span>
          )}
        </span>
        {r.photo_url && (
          <a href={assetUrl(r.photo_url)} target="_blank" rel="noreferrer" title="Lihat foto"
            className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-[#5f1340]/30 hover:text-[#5f1340]">
            <HiOutlinePhoto className="h-4 w-4" />
          </a>
        )}
      </div>
    );
  }
  return (
    <span className="inline-block max-w-[180px] rounded-md bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-600" title={r.reject_reason}>
      {r.reject_reason || "Ditolak"}
    </span>
  );
}

const total = (r) => (r.unit_price == null ? null : Number(r.qty) * Number(r.unit_price));

/** Barang Masuk Gudang Sentral — dari pembayaran pengajuan (Finance pilih item turunan). */
export default function IncomingTab({ onToast, onChanged, reloadKey, liveKey }) {
  const [status, setStatus] = useState("Menunggu");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [receive, setReceive] = useState(null);
  const [reject, setReject] = useState(null);
  const [manual, setManual] = useState(false);

  // quiet = muat ulang otomatis (realtime) tanpa spinner / toast
  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const q = new URLSearchParams({ status, limit: "200" });
      if (search.trim()) q.set("search", search.trim());
      const r = await api(`/warehouse/alora/incoming?${q}`);
      setRows(r.data || []);
      setCount(r.total || 0);
    } catch (e) {
      if (!quiet) onToast(e.message, "error");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [status, search, onToast]);

  useEffect(() => { load(); }, [load, reloadKey]);
  useEffect(() => { if (liveKey) load(true); }, [liveKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const done = (msg) => { onToast(msg); setReceive(null); setReject(null); setManual(false); load(); onChanged?.(); };

  const pending = status === "Menunggu";
  const emptyText = pending ? "Tidak ada barang yang menunggu diterima" : "Belum ada data";
  const head = [
    { label: "No", className: "w-12" },
    { label: "Item" },
    { label: "Pengajuan" },
    { label: pending ? "Dibayar" : "Dibayar / Sumber" },
    { label: "Qty" },
    { label: "Nilai" },
    ...(pending ? [] : [{ label: "Diproses" }]),
    { label: pending ? "Aksi" : "Hasil" },
  ];

  const cards = loading ? <CardMessage loading /> : rows.length === 0 ? <CardMessage text={emptyText} /> : rows.map((r) => (
    <div key={r.id} className="space-y-3 px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-slate-800">{r.item_name}</p>
          <p className="text-xs text-slate-400">{r.classification_name || "—"}</p>
        </div>
        <span className="shrink-0 rounded-md bg-[#5f1340]/5 px-1.5 py-0.5 font-mono text-xs font-semibold text-[#5f1340]">{r.pr_code}</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <CardField label="Qty">
          <b className="tabular-nums">{fmtQty(r.qty)}</b> <span className="text-slate-400">{r.unit}</span>
        </CardField>
        <CardField label="Nilai">
          <b className="tabular-nums">{fmtRp(total(r))}</b>
          {r.unit_price != null && <p className="text-[11px] text-slate-400">@ {fmtRp(r.unit_price)}</p>}
        </CardField>
        {r.kind === "manual" ? (
          <CardField label="Sumber" className="col-span-2"><SourceBadge label={r.source_label} />
            {r.nama_barang && <p className="mt-1 text-xs text-slate-500">{r.nama_barang}</p>}
          </CardField>
        ) : (
          <>
            <CardField label="Pengaju">{fmtName(r.requester_name)}</CardField>
            <CardField label="Dibayar">
              {fmtName(r.paid_by_name)}
              <p className="flex items-center gap-1.5 text-[11px] text-slate-400"><PayBadge method={r.payment_method} />{fmtDateTime(r.paid_at)}</p>
            </CardField>
          </>
        )}
        {!pending && (
          <CardField label="Diproses" className="col-span-2">
            {fmtName(r.received_by_name)} <span className="text-[11px] text-slate-400">· {fmtDateTime(r.received_at)}</span>
          </CardField>
        )}
      </div>
      <div className={pending ? "" : "flex justify-end"}>
        <RowAction r={r} onReceive={setReceive} onReject={setReject} full={pending} />
      </div>
    </div>
  ));

  return (
    <div>
      <Toolbar>
        <Segmented options={STATUS_TABS} value={status} onChange={setStatus} />
        <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
          <SearchBox value={search} onChange={setSearch} placeholder="Cari item / kode..." className="flex-1" />
          <button type="button" onClick={() => setManual(true)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#5f1340] px-3.5 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#4a0d31]">
            <HiOutlinePlus className="h-4 w-4" /> <span className="hidden sm:inline">Barang Masuk Lain</span><span className="sm:hidden">Lain</span>
          </button>
        </div>
      </Toolbar>

      <WhTable wide head={head} cards={cards}>
        {loading ? (
          <TableMessage colSpan={head.length} loading />
        ) : rows.length === 0 ? (
          <TableMessage colSpan={head.length} text={emptyText} />
        ) : rows.map((r, i) => (
          <tr key={r.id} className="transition hover:bg-slate-50/70">
            <td className={cn(TD, "text-slate-400 tabular-nums")}>{i + 1}</td>
            <td className={TD}>
              <p className="font-semibold text-slate-800">{r.item_name}</p>
              <p className="text-[11px] text-slate-400">{r.classification_name || "—"}</p>
            </td>
            <td className={TD}>
              <span className="inline-block whitespace-nowrap rounded-md bg-[#5f1340]/5 px-1.5 py-0.5 font-mono text-xs font-semibold text-[#5f1340]">{r.pr_code}</span>
              {r.nama_barang && <p className="mx-auto mt-1 max-w-[160px] truncate text-xs text-slate-500" title={r.nama_barang}>{r.nama_barang}</p>}
              {r.kind !== "manual" && <p className="text-[11px] text-slate-400">oleh {fmtName(r.requester_name)}</p>}
            </td>
            <td className={TD}>
              {r.kind === "manual" ? <SourceBadge label={r.source_label} /> : (
                <>
                  <p className="font-medium text-slate-700">{fmtName(r.paid_by_name)}</p>
                  <p className="mt-0.5 flex items-center justify-center gap-1.5 whitespace-nowrap text-[11px] text-slate-400">
                    <PayBadge method={r.payment_method} />{fmtDateTime(r.paid_at)}
                  </p>
                </>
              )}
            </td>
            <td className={cn(TD, "whitespace-nowrap font-semibold tabular-nums text-slate-800")}>
              {fmtQty(r.qty)} <span className="font-normal text-slate-400">{r.unit}</span>
            </td>
            <td className={cn(TD, "whitespace-nowrap tabular-nums")}>
              <p className="font-semibold text-slate-800">{fmtRp(total(r))}</p>
              {r.unit_price != null && <p className="text-[11px] text-slate-400">@ {fmtRp(r.unit_price)}</p>}
            </td>
            {!pending && (
              <td className={TD}>
                <p className="font-medium text-slate-700">{fmtName(r.received_by_name)}</p>
                <p className="whitespace-nowrap text-[11px] text-slate-400">{fmtDateTime(r.received_at)}</p>
              </td>
            )}
            <td className={TD}>
              <RowAction r={r} onReceive={setReceive} onReject={setReject} />
            </td>
          </tr>
        ))}
      </WhTable>
      {!loading && count > rows.length && (
        <p className="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-400">Menampilkan {rows.length} dari {count}. Persempit dengan pencarian.</p>
      )}

      {manual && <ManualReceiptModal onClose={() => setManual(false)} onDone={(m) => { setStatus("Diterima"); done(m); }} onError={(m) => onToast(m, "error")} />}
      {receive && <ReceiveModal row={receive} onClose={() => setReceive(null)} onDone={done} onError={(m) => onToast(m, "error")} />}
      {reject && <RejectModal row={reject} onClose={() => setReject(null)} onDone={done} onError={(m) => onToast(m, "error")} />}
    </div>
  );
}

function ReceiveModal({ row, onClose, onDone, onError }) {
  const [qty, setQty] = useState(String(Number(row.qty)).replace(".", ","));
  const [notes, setNotes] = useState("");
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const q = parseQty(qty);
  const diff = Math.round((q - Number(row.qty)) * 100) / 100;

  const submit = async () => {
    if (!(q > 0)) return onError("Qty diterima wajib lebih dari 0");
    if (!photo) return onError("Foto barang wajib dilampirkan");
    if (diff && !notes.trim()) return onError("Qty berbeda dari pembelian — isi catatan alasannya");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("qty_received", String(q));
      if (notes.trim()) fd.append("notes", notes.trim());
      fd.append("photo", photo);
      const r = await apiUpload(`/warehouse/alora/incoming/${row.id}/receive`, { method: "POST", body: fd });
      onDone(r.message);
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <WhModal title="Terima Barang" subtitle={`${row.item_name} · ${row.pr_code}`} icon={HiOutlineCheckCircle}
      busy={busy} onClose={onClose}
      footer={<>
        <BtnSecondary onClick={onClose} disabled={busy}>Batal</BtnSecondary>
        <BtnPrimary onClick={submit} busy={busy} disabled={busy}>Konfirmasi Terima</BtnPrimary>
      </>}>
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs">
        <div><p className="text-slate-400">Qty dibeli</p><p className="font-bold text-slate-700">{fmtQty(row.qty)} {row.unit}</p></div>
        <div><p className="text-slate-400">Harga satuan</p><p className="font-bold text-slate-700">{fmtRp(row.unit_price)}</p></div>
      </div>
      <div>
        <FieldLabel required>Qty diterima ({row.unit || "satuan item"})</FieldLabel>
        <input value={qty} onChange={(e) => setQty(cleanQtyInput(e.target.value))} inputMode="decimal" className={inputCls} autoFocus />
        {diff !== 0 && q > 0 && (
          <p className="mt-1 text-[11px] font-semibold text-amber-600">
            {diff > 0 ? "Lebih" : "Kurang"} {fmtQty(Math.abs(diff))} {row.unit} dari yang dibeli — wajib isi catatan.
          </p>
        )}
      </div>
      <div>
        <FieldLabel required={diff !== 0}>Catatan</FieldLabel>
        <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500}
          placeholder="Mis. 1 pack rusak, sisa menyusul" className={cn(inputCls, "resize-none")} />
      </div>
      <PhotoInput file={photo} onChange={setPhoto} required />
      <p className="text-[11px] text-slate-400">Stok Gudang Sentral bertambah sesuai qty diterima. Petugas & jam tercatat otomatis.</p>
    </WhModal>
  );
}

function RejectModal({ row, onClose, onDone, onError }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!reason.trim()) return onError("Alasan penolakan wajib diisi");
    setBusy(true);
    try {
      const r = await api(`/warehouse/alora/incoming/${row.id}/reject`, { method: "POST", body: JSON.stringify({ reason: reason.trim() }) });
      onDone(r.message);
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <WhModal title="Tolak Barang" subtitle={`${row.item_name} · ${row.pr_code}`} icon={HiOutlineXCircle} tone="rose"
      busy={busy} onClose={onClose}
      footer={<>
        <BtnSecondary onClick={onClose} disabled={busy}>Batal</BtnSecondary>
        <BtnPrimary tone="rose" onClick={submit} busy={busy} disabled={busy}>Tolak</BtnPrimary>
      </>}>
      <p className="text-xs text-slate-500">Barang tidak masuk stok Warehouse. Pengajuan tidak berubah.</p>
      <div>
        <FieldLabel required>Alasan</FieldLabel>
        <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} autoFocus
          placeholder="Mis. barang tidak datang / salah barang / langsung dikirim ke outlet" className={cn(inputCls, "resize-none")} />
      </div>
    </WhModal>
  );
}
