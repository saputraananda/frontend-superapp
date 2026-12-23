import { useEffect, useMemo, useState } from "react";
import { HiOutlineInboxArrowDown, HiOutlinePlus, HiOutlineTrash } from "react-icons/hi2";
import { api, apiUpload } from "../../../lib/api";
import { WhModal, FieldLabel, PhotoInput, BtnPrimary, BtnSecondary } from "./WhModal";
import { cn, fmtRp, parseQty, cleanQtyInput, inputCls, RECEIPT_SOURCES } from "../utils/whFormat";

let seq = 0;
const newLine = () => ({ key: ++seq, itemId: "", qty: "", price: "" });
const digits = (v) => String(v ?? "").replace(/\D/g, "");
const fmtDigits = (v) => (digits(v) ? new Intl.NumberFormat("id-ID").format(Number(digits(v))) : "");

/** Barang masuk Warehouse di luar pengajuan — stok langsung bertambah. */
export default function ManualReceiptModal({ onClose, onDone, onError }) {
  const [items, setItems] = useState(null);
  const [source, setSource] = useState("");
  const [lines, setLines] = useState(() => [newLine()]);
  const [notes, setNotes] = useState("");
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("/warehouse/alora/stock")
      .then((r) => setItems(r.data || []))
      .catch((e) => { onError(e.message); setItems([]); });
  }, [onError]);

  const itemMap = useMemo(() => new Map((items || []).map((i) => [String(i.item_id), i])), [items]);
  const used = new Set(lines.map((l) => String(l.itemId)).filter(Boolean));
  const priceRequired = source === "pembelian";
  const patch = (key, p) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...p } : l)));
  const total = lines.reduce((a, l) => a + parseQty(l.qty) * (Number(digits(l.price)) || 0), 0);

  const submit = async () => {
    if (!source) return onError("Pilih sumber barang");
    if (source === "lainnya" && !notes.trim()) return onError("Sumber Lainnya wajib isi keterangan");
    const filled = lines.filter((l) => l.itemId);
    if (!filled.length) return onError("Pilih minimal 1 item");
    if (filled.some((l) => !(parseQty(l.qty) > 0))) return onError("Qty setiap item harus lebih dari 0");
    if (priceRequired && filled.some((l) => !(Number(digits(l.price)) > 0))) return onError("Pembelian Langsung wajib isi harga satuan");
    if (!photo) return onError("Foto barang wajib dilampirkan");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("source", source);
      if (notes.trim()) fd.append("notes", notes.trim());
      fd.append("lines", JSON.stringify(filled.map((l) => ({
        item_id: Number(l.itemId), qty: parseQty(l.qty), unit_price: digits(l.price) || null,
      }))));
      fd.append("photo", photo);
      const r = await apiUpload("/warehouse/alora/receipts", { method: "POST", body: fd });
      onDone(r.message);
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <WhModal title="Barang Masuk Lain" subtitle="Di luar Pengajuan Alora — stok langsung bertambah"
      icon={HiOutlineInboxArrowDown} size="max-w-2xl" busy={busy} onClose={onClose}
      footer={<>
        <BtnSecondary onClick={onClose} disabled={busy}>Batal</BtnSecondary>
        <BtnPrimary onClick={submit} busy={busy} disabled={busy || items === null}>Simpan</BtnPrimary>
      </>}>
      <div>
        <FieldLabel required>Sumber</FieldLabel>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {RECEIPT_SOURCES.map((s) => (
            <button key={s.key} type="button" onClick={() => setSource(s.key)}
              className={cn("rounded-xl border px-3 py-2.5 text-left transition",
                source === s.key ? "border-[#5f1340] bg-[#5f1340]/5 ring-2 ring-[#5f1340]/15" : "border-slate-200 hover:border-slate-300")}>
              <p className={cn("text-[13px] font-semibold", source === s.key ? "text-[#5f1340]" : "text-slate-700")}>{s.label}</p>
              <p className="mt-0.5 text-[11px] leading-tight text-slate-400">{s.hint}</p>
            </button>
          ))}
        </div>
      </div>

      <div>
        <FieldLabel required>Item</FieldLabel>
        {items === null ? (
          <div className="py-6"><div className="mx-auto h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-[#5f1340]" /></div>
        ) : (
          <div className="space-y-2">
            {lines.map((l) => {
              const it = itemMap.get(String(l.itemId));
              return (
                <div key={l.key} className="grid grid-cols-12 gap-2 rounded-xl border border-slate-200 p-2.5">
                  <select value={l.itemId} onChange={(e) => patch(l.key, { itemId: e.target.value })}
                    className={cn(inputCls, "col-span-12 sm:col-span-5")}>
                    <option value="">Pilih item…</option>
                    {(items || []).filter((i) => String(i.item_id) === String(l.itemId) || !used.has(String(i.item_id))).map((i) => (
                      <option key={i.item_id} value={i.item_id}>{i.name}</option>
                    ))}
                  </select>
                  <div className="relative col-span-5 sm:col-span-3">
                    <input value={l.qty} onChange={(e) => patch(l.key, { qty: cleanQtyInput(e.target.value) })} inputMode="decimal"
                      placeholder="Qty" className={cn(inputCls, "pr-12 text-right tabular-nums")} />
                    <span className="pointer-events-none absolute right-3 top-1/2 max-w-[2.5rem] -translate-y-1/2 truncate text-[11px] text-slate-400">{it?.unit || ""}</span>
                  </div>
                  <div className="relative col-span-5 sm:col-span-3">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">Rp</span>
                    <input value={fmtDigits(l.price)} onChange={(e) => patch(l.key, { price: digits(e.target.value) })} inputMode="numeric"
                      placeholder={priceRequired ? "Harga satuan" : "Harga (opsional)"} className={cn(inputCls, "pl-9 text-right tabular-nums")} />
                  </div>
                  <button type="button" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                    title="Hapus baris"
                    className="col-span-2 grid place-items-center rounded-xl border border-slate-200 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 sm:col-span-1">
                    <HiOutlineTrash className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => setLines((ls) => [...ls, newLine()])}
                className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:border-[#5f1340]/40 hover:text-[#5f1340]">
                <HiOutlinePlus className="h-4 w-4" /> Tambah item
              </button>
              {total > 0 && <p className="text-xs font-semibold text-slate-500">Total {fmtRp(total)}</p>}
            </div>
          </div>
        )}
      </div>

      <div>
        <FieldLabel required={source === "lainnya"}>Keterangan</FieldLabel>
        <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500}
          placeholder="Mis. beli di toko X / sampel dari supplier Y" className={cn(inputCls, "resize-none")} />
      </div>
      <PhotoInput file={photo} onChange={setPhoto} required />
    </WhModal>
  );
}
