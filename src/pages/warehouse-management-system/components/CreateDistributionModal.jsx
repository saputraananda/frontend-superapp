import { useEffect, useMemo, useState } from "react";
import { HiOutlineTruck, HiOutlinePlus, HiOutlineTrash } from "react-icons/hi2";
import { api } from "../../../lib/api";
import { WhModal, FieldLabel, BtnPrimary, BtnSecondary } from "./WhModal";
import { cn, fmtQty, parseQty, cleanQtyInput, inputCls } from "../utils/whFormat";

// Tujuan selain outlet Waschen (samakan dengan DEST_UNITS di backend whDistribution.controller.js)
const DEST_UNITS = [
  { key: "ikm", name: "PT Intersolusi Karya Mandiri" },
  { key: "cleanox", name: "PT Cleanox Alora Indonesia" },
];
const unitKey = (k) => `unit:${k}`;

let seq = 0;
const newBlock = () => ({ key: ++seq, itemId: "", qty: {} });

/**
 * Buat distribusi: per item, isi qty untuk satu atau beberapa outlet Waschen
 * dan/atau unit bisnis lain (IKM, Cleanox — langsung keluar dari Warehouse).
 * Total per item tidak boleh melebihi stok Tersedia (dicek juga di server).
 */
export default function CreateDistributionModal({ onClose, onDone, onError }) {
  const [stock, setStock] = useState(null);
  const [outlets, setOutlets] = useState([]);
  const [blocks, setBlocks] = useState(() => [newBlock()]);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api("/warehouse/alora/stock?only_stock=1"), api("/warehouse/alora/outlets")])
      .then(([s, o]) => { setStock(s.data || []); setOutlets(o.data || []); })
      .catch((e) => { onError(e.message); setStock([]); });
  }, [onError]);

  const itemMap = useMemo(() => new Map((stock || []).map((s) => [String(s.item_id), s])), [stock]);
  const options = useMemo(() => (stock || []).filter((s) => s.available > 0), [stock]);

  const patch = (key, fn) => setBlocks((bs) => bs.map((b) => (b.key === key ? fn(b) : b)));
  const totalOf = (b) => Object.values(b.qty).reduce((a, v) => a + parseQty(v), 0);

  const problems = blocks.map((b) => {
    if (!b.itemId) return null;
    const avail = itemMap.get(String(b.itemId))?.available ?? 0;
    const total = totalOf(b);
    return total > avail ? `melebihi tersedia (${fmtQty(avail)})` : null;
  });

  const submit = async () => {
    const lines = blocks.flatMap((b) => (b.itemId
      ? Object.entries(b.qty)
        .filter(([, v]) => parseQty(v) > 0)
        .map(([dest, v]) => (dest.startsWith("unit:")
          ? { item_id: Number(b.itemId), dest_unit: dest.slice(5), qty: parseQty(v) }
          : { item_id: Number(b.itemId), outlet_id: Number(dest), qty: parseQty(v) }))
      : []));
    if (!lines.length) return onError("Pilih item dan isi qty minimal 1 tujuan");
    if (problems.some(Boolean)) return onError("Ada item yang qty-nya melebihi stok tersedia");
    setBusy(true);
    try {
      const r = await api("/warehouse/alora/distributions", {
        method: "POST",
        body: JSON.stringify({ notes: notes.trim() || null, lines }),
      });
      onDone(r.message);
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const usedIds = new Set(blocks.map((b) => String(b.itemId)).filter(Boolean));

  return (
    <WhModal title="Buat Distribusi" subtitle="Warehouse Alora → outlet / unit bisnis" icon={HiOutlineTruck} tone="sky"
      size="max-w-2xl" busy={busy} onClose={onClose}
      footer={<>
        <BtnSecondary onClick={onClose} disabled={busy}>Batal</BtnSecondary>
        <BtnPrimary onClick={submit} busy={busy} disabled={busy || stock === null}>Kirim</BtnPrimary>
      </>}>
      {stock === null ? (
        <div className="py-10 text-center"><div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-[#5f1340]" /></div>
      ) : options.length === 0 ? (
        <p className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">Belum ada stok tersedia di Warehouse.</p>
      ) : (
        <>
          {blocks.map((b, idx) => {
            const it = itemMap.get(String(b.itemId));
            const total = totalOf(b);
            return (
              <div key={b.key} className="rounded-2xl border border-slate-200 p-3.5">
                <div className="flex items-end gap-2">
                  <div className="min-w-0 flex-1">
                    <FieldLabel required>Item {blocks.length > 1 ? idx + 1 : ""}</FieldLabel>
                    <select value={b.itemId} onChange={(e) => patch(b.key, (x) => ({ ...x, itemId: e.target.value }))} className={inputCls}>
                      <option value="">Pilih item…</option>
                      {options.filter((o) => String(o.item_id) === String(b.itemId) || !usedIds.has(String(o.item_id))).map((o) => (
                        <option key={o.item_id} value={o.item_id}>{o.name} — tersedia {fmtQty(o.available)} {o.unit || ""}</option>
                      ))}
                    </select>
                  </div>
                  {blocks.length > 1 && (
                    <button type="button" onClick={() => setBlocks((bs) => bs.filter((x) => x.key !== b.key))} title="Hapus item"
                      className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600">
                      <HiOutlineTrash className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {it && (
                  <>
                    <p className="mt-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Outlet Waschen Laundry</p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {outlets.map((o) => (
                        <label key={o.id} className={cn("flex items-center gap-2 rounded-xl border px-3 py-2 transition",
                          parseQty(b.qty[o.id]) > 0 ? "border-sky-300 bg-sky-50/50" : "border-slate-200")}>
                          <span className="min-w-0 flex-1 text-[13px] font-medium leading-tight text-slate-700" title={o.full_name}>{o.name || o.full_name}</span>
                          <input value={b.qty[o.id] ?? ""} inputMode="decimal" placeholder="0"
                            onChange={(e) => {
                              const v = cleanQtyInput(e.target.value);
                              patch(b.key, (x) => ({ ...x, qty: { ...x.qty, [o.id]: v } }));
                            }}
                            className="h-8 w-16 shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-right text-sm tabular-nums outline-none focus:border-[#5f1340]" />
                          <span className="w-9 shrink-0 truncate text-[11px] text-slate-400">{it.unit}</span>
                        </label>
                      ))}
                    </div>
                    <p className="mt-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Unit bisnis lain</p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {DEST_UNITS.map((u) => (
                        <label key={u.key} className={cn("flex items-center gap-2 rounded-xl border px-3 py-2 transition",
                          parseQty(b.qty[unitKey(u.key)]) > 0 ? "border-violet-300 bg-violet-50/50" : "border-slate-200")}>
                          <span className="min-w-0 flex-1 text-[13px] font-medium leading-tight text-slate-700" title={u.name}>{u.name}</span>
                          <input value={b.qty[unitKey(u.key)] ?? ""} inputMode="decimal" placeholder="0"
                            onChange={(e) => {
                              const v = cleanQtyInput(e.target.value);
                              patch(b.key, (x) => ({ ...x, qty: { ...x.qty, [unitKey(u.key)]: v } }));
                            }}
                            className="h-8 w-16 shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-right text-sm tabular-nums outline-none focus:border-[#5f1340]" />
                          <span className="w-9 shrink-0 truncate text-[11px] text-slate-400">{it.unit}</span>
                        </label>
                      ))}
                    </div>
                    <p className={cn("mt-2 text-right text-xs font-semibold", problems[idx] ? "text-rose-600" : "text-slate-500")}>
                      Total {fmtQty(total)} / tersedia {fmtQty(it.available)} {it.unit}
                      {problems[idx] && " — melebihi stok"}
                    </p>
                  </>
                )}
              </div>
            );
          })}

          {blocks.length < options.length && (
            <button type="button" onClick={() => setBlocks((bs) => [...bs, newBlock()])}
              className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:border-[#5f1340]/40 hover:text-[#5f1340]">
              <HiOutlinePlus className="h-4 w-4" /> Tambah item
            </button>
          )}

          <div>
            <FieldLabel>Catatan</FieldLabel>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500}
              placeholder="Opsional — mis. penerima / lokasi di unit bisnis" className={cn(inputCls, "resize-none")} />
          </div>
          <p className="text-[11px] text-slate-400">
            Outlet Waschen: stok Warehouse berkurang setelah outlet Approve penerimaan di POS.
            Unit bisnis lain: stok Warehouse langsung berkurang saat dikirim (belum ada penerimaan di unit tersebut).
          </p>
        </>
      )}
    </WhModal>
  );
}
