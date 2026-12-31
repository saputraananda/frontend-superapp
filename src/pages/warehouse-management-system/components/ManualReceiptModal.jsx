import { useEffect, useMemo, useState } from "react";
import {
  HiOutlineInboxArrowDown, HiOutlinePlus, HiOutlineTrash,
  HiOutlineArchiveBox, HiOutlineShoppingBag, HiOutlineGift, HiOutlineEllipsisHorizontalCircle,
} from "react-icons/hi2";
import { api, apiUpload } from "../../../lib/api";
import { WhModal, FieldLabel, PhotoInput, BtnPrimary, BtnSecondary } from "./WhModal";
import ItemPicker from "./ItemPicker";
import { cn, fmtRp, parseQty, cleanQtyInput, inputCls, RECEIPT_SOURCES } from "../utils/whFormat";

const SOURCE_ICON = {
  saldo_awal: HiOutlineArchiveBox,
  pembelian: HiOutlineShoppingBag,
  hibah: HiOutlineGift,
  lainnya: HiOutlineEllipsisHorizontalCircle,
};
const NOTE_HINT = {
  saldo_awal: "Mis. stok fisik per 31 Desember",
  pembelian: "Mis. beli di toko X",
  hibah: "Mis. sampel dari supplier Y",
  lainnya: "Jelaskan asal barang",
};
// Kolom baris item (desktop) — dipakai kepala tabel & tiap baris supaya sejajar
const COLS = "sm:grid-cols-[minmax(0,1fr)_8.5rem_9.5rem_2.25rem]";
const boxCls = "flex h-10 items-center overflow-hidden rounded-xl border border-slate-200 bg-white transition focus-within:border-[#5f1340] focus-within:ring-2 focus-within:ring-[#5f1340]/20";
const boxInput = "h-full w-full min-w-0 bg-transparent px-3 text-[13px] tabular-nums text-slate-800 outline-none placeholder:text-slate-400";

let seq = 0;
const newLine = () => ({ key: ++seq, itemId: "", qty: "", price: "" });
const digits = (v) => String(v ?? "").replace(/\D/g, "");
const fmtDigits = (v) => (digits(v) ? new Intl.NumberFormat("id-ID").format(Number(digits(v))) : "");

function RemoveButton({ onClick, className }) {
  return (
    <button type="button" onClick={onClick} title="Hapus baris" aria-label="Hapus baris"
      className={cn("grid h-10 w-9 shrink-0 place-items-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600", className)}>
      <HiOutlineTrash className="h-4 w-4" />
    </button>
  );
}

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
  const removeLine = (key) => setLines((ls) => ls.filter((l) => l.key !== key));
  const filledCount = lines.filter((l) => l.itemId).length;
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
    <WhModal title="Barang Masuk Lain" subtitle="Di luar pengajuan, stok langsung bertambah"
      icon={HiOutlineInboxArrowDown} size="max-w-2xl" busy={busy} onClose={onClose}
      footer={<>
        <div className="mr-auto min-w-0 leading-tight">
          <p className="text-xs font-semibold text-slate-700">{filledCount} item</p>
          {total > 0 && <p className="mt-0.5 truncate text-[11px] tabular-nums text-slate-500">Total {fmtRp(total)}</p>}
        </div>
        <BtnSecondary onClick={onClose} disabled={busy}>Batal</BtnSecondary>
        <BtnPrimary onClick={submit} busy={busy} disabled={busy || items === null}>Simpan</BtnPrimary>
      </>}>
      <div>
        <FieldLabel required>Sumber</FieldLabel>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {RECEIPT_SOURCES.map((s) => {
            const on = source === s.key;
            const Icon = SOURCE_ICON[s.key];
            return (
              <button key={s.key} type="button" onClick={() => setSource(s.key)} aria-pressed={on}
                className={cn("flex h-full flex-col items-start rounded-xl border p-3 text-left transition",
                  on ? "border-[#5f1340] bg-[#5f1340]/5 ring-1 ring-[#5f1340]" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50")}>
                <Icon className={cn("h-5 w-5", on ? "text-[#5f1340]" : "text-slate-400")} />
                <span className={cn("mt-2 text-[13px] font-semibold leading-tight", on ? "text-[#5f1340]" : "text-slate-700")}>{s.label}</span>
                <span className="mt-1 text-[11px] leading-snug text-slate-500">{s.hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <FieldLabel required>Item</FieldLabel>
        {items === null ? (
          <div className="py-6"><div className="mx-auto h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-[#5f1340]" /></div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200">
            <div className={cn("hidden gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-500 sm:grid", COLS)}>
              <span>Nama item</span>
              <span>Qty</span>
              <span>Harga satuan{priceRequired ? <span className="text-rose-500"> *</span> : <span className="font-normal text-slate-400"> (opsional)</span>}</span>
              <span />
            </div>
            <div className="divide-y divide-slate-100">
              {lines.map((l) => {
                const it = itemMap.get(String(l.itemId));
                return (
                  <div key={l.key} className={cn("grid grid-cols-2 gap-2 p-3 sm:items-center", COLS)}>
                    <div className="col-span-2 flex min-w-0 gap-2 sm:col-span-1">
                      <div className="min-w-0 flex-1">
                        <ItemPicker value={l.itemId} onChange={(v) => patch(l.key, { itemId: v })}
                          items={items.filter((i) => String(i.item_id) === String(l.itemId) || !used.has(String(i.item_id)))} />
                      </div>
                      {lines.length > 1 && <RemoveButton className="sm:hidden" onClick={() => removeLine(l.key)} />}
                    </div>
                    <div className={boxCls}>
                      <input value={l.qty} onChange={(e) => patch(l.key, { qty: cleanQtyInput(e.target.value) })} inputMode="decimal"
                        placeholder="Qty" aria-label="Qty" className={boxInput} />
                      {it?.unit && <span className="shrink-0 pr-3 text-[11px] font-medium text-slate-500">{it.unit}</span>}
                    </div>
                    <div className={boxCls}>
                      <span className="shrink-0 pl-3 text-[11px] font-medium text-slate-500">Rp</span>
                      <input value={fmtDigits(l.price)} onChange={(e) => patch(l.key, { price: digits(e.target.value) })} inputMode="numeric"
                        placeholder="Harga" aria-label="Harga satuan" className={cn(boxInput, "pl-2")} />
                    </div>
                    {lines.length > 1 && <RemoveButton className="hidden sm:grid" onClick={() => removeLine(l.key)} />}
                  </div>
                );
              })}
            </div>
            <button type="button" onClick={() => setLines((ls) => [...ls, newLine()])}
              className="flex w-full items-center justify-center gap-1.5 border-t border-slate-200 bg-slate-50/60 py-2.5 text-xs font-semibold text-[#5f1340] transition hover:bg-[#5f1340]/5">
              <HiOutlinePlus className="h-4 w-4" /> Tambah item
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col">
          <FieldLabel required={source === "lainnya"}>Keterangan</FieldLabel>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500}
            placeholder={NOTE_HINT[source] || "Catatan barang masuk"} className={cn(inputCls, "min-h-[82px] flex-1 resize-none text-[13px]")} />
        </div>
        <PhotoInput file={photo} onChange={setPhoto} required />
      </div>
    </WhModal>
  );
}
