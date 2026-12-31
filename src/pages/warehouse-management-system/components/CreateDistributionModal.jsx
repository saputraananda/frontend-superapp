import { useEffect, useMemo, useState } from "react";
import { HiOutlineTruck, HiOutlineBuildingStorefront, HiOutlinePlus, HiOutlineTrash } from "react-icons/hi2";
import { api } from "../../../lib/api";
import { WhModal, FieldLabel, BtnPrimary, BtnSecondary } from "./WhModal";
import ItemPicker from "./ItemPicker";
import { cn, fmtQty, parseQty, cleanQtyInput, inputCls } from "../utils/whFormat";

// Tujuan selain outlet Waschen (samakan dengan DEST_UNITS di backend whDistribution.controller.js)
const DEST_UNITS = [
  { key: "ikm", short: "IKM", name: "PT Intersolusi Karya Mandiri", logo: "/ikm.png", on: "border-[#16325c]/40 bg-[#16325c]/[0.04]" },
  { key: "cleanox", short: "Cleanox", name: "PT Cleanox Alora Indonesia", logo: "/cleanox.png", on: "border-[#1f4d40]/40 bg-[#1f4d40]/[0.05]" },
];
const availableText = (i) => `Tersedia ${fmtQty(i.available)} ${i.unit || ""}`;
const unitKey = (k) => `unit:${k}`;

/** Isian qty dengan satuan menyatu di dalam kotak. */
function QtyField({ value, unit, label, onChange }) {
  return (
    <span className="flex h-9 w-[124px] shrink-0 items-center overflow-hidden rounded-lg border border-slate-200 bg-white transition focus-within:border-[#5f1340] focus-within:ring-2 focus-within:ring-[#5f1340]/15">
      <input value={value} inputMode="decimal" placeholder="0" aria-label={`Qty ${label}`} onChange={(e) => onChange(cleanQtyInput(e.target.value))}
        className="h-full min-w-0 flex-1 bg-transparent px-2 text-right text-sm font-semibold tabular-nums text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-300" />
      <span className="flex h-full max-w-[64px] items-center border-l border-slate-100 bg-slate-50 px-2 text-[11px] text-slate-500" title={unit}><span className="truncate">{unit}</span></span>
    </span>
  );
}

function UnitLogo({ src }) {
  return (
    <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-100 bg-white p-1">
      <img src={src} alt="" className="max-h-full max-w-full object-contain" />
    </span>
  );
}

function SectionTitle({ title, hint }) {
  return (
    <div className="mb-2 mt-4 flex flex-wrap items-baseline justify-between gap-x-3">
      <p className="text-[13px] font-semibold text-slate-700">{title}</p>
      <p className="text-[11px] text-slate-400">{hint}</p>
    </div>
  );
}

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
  const setQty = (key, dest, v) => patch(key, (x) => ({ ...x, qty: { ...x.qty, [dest]: v } }));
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
    <WhModal title="Buat Distribusi" subtitle="Gudang Sentral → outlet / unit bisnis" icon={HiOutlineTruck} tone="sky"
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
                    <ItemPicker value={b.itemId} metaOf={availableText}
                      onChange={(v) => patch(b.key, (x) => (String(x.itemId) === v ? x : { ...x, itemId: v, qty: {} }))}
                      items={options.filter((o) => String(o.item_id) === String(b.itemId) || !usedIds.has(String(o.item_id)))} />
                  </div>
                  {blocks.length > 1 && (
                    <button type="button" onClick={() => setBlocks((bs) => bs.filter((x) => x.key !== b.key))} title="Hapus item"
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600">
                      <HiOutlineTrash className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {it && (
                  <>
                    <div className="mb-3 mt-4 flex items-center gap-3">
                      <UnitLogo src="/waschen.webp" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800">Waschen Laundry</p>
                        <p className="text-[11px] leading-snug text-slate-500">Stok berkurang setelah outlet menerima</p>
                      </div>
                    </div>
                    {!it.waschen_item_id && (
                      <p className="mb-2 rounded-xl bg-sky-50 px-3 py-2.5 text-xs text-sky-800">
                        Item ini belum ada di outlet. Otomatis dibuatkan saat dikirim.
                      </p>
                    )}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {outlets.map((o) => {
                        const on = parseQty(b.qty[o.id]) > 0;
                        return (
                          <label key={o.id} className={cn("flex cursor-text items-center gap-2.5 rounded-xl border py-2 pl-3 pr-2 transition",
                            on ? "border-[#5f1340]/40 bg-[#5f1340]/[0.04]" : "border-slate-200 hover:border-slate-300")}>
                            <HiOutlineBuildingStorefront className={cn("h-[18px] w-[18px] shrink-0", on ? "text-[#5f1340]" : "text-slate-400")} />
                            <span className="min-w-0 flex-1 text-[13px] font-medium leading-tight text-slate-700" title={o.full_name}>{o.name || o.full_name}</span>
                            <QtyField value={b.qty[o.id] ?? ""} unit={it.unit} label={o.name || o.full_name} onChange={(v) => setQty(b.key, o.id, v)} />
                          </label>
                        );
                      })}
                    </div>

                    <SectionTitle title="Unit bisnis lain" hint="Stok langsung berkurang saat dikirim" />
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {DEST_UNITS.map((u) => {
                        const k = unitKey(u.key);
                        return (
                          <label key={u.key} className={cn("flex cursor-text flex-col gap-3 rounded-2xl border p-3 transition",
                            parseQty(b.qty[k]) > 0 ? u.on : "border-slate-200 hover:border-slate-300")}>
                            <span className="flex items-center gap-3">
                              <UnitLogo src={u.logo} />
                              <span className="min-w-0">
                                <span className="block text-sm font-semibold text-slate-800">{u.short}</span>
                                <span className="block text-[11px] leading-snug text-slate-500">{u.name}</span>
                              </span>
                            </span>
                            <span className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                              <span className="text-xs text-slate-500">Qty kirim</span>
                              <QtyField value={b.qty[k] ?? ""} unit={it.unit} label={u.short} onChange={(v) => setQty(b.key, k, v)} />
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    <div className={cn("mt-4 rounded-xl px-3.5 py-3", problems[idx] ? "bg-rose-50" : "bg-slate-50")}>
                      <div className="flex items-baseline justify-between gap-3 text-xs">
                        <span className={problems[idx] ? "font-semibold text-rose-700" : "text-slate-500"}>{problems[idx] ? "Melebihi stok tersedia" : "Total dikirim"}</span>
                        <span className="tabular-nums text-slate-500">
                          <b className={cn("text-sm", problems[idx] ? "text-rose-700" : "text-slate-800")}>{fmtQty(total)}</b> dari {fmtQty(it.available)} {it.unit}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                        <div className={cn("h-full rounded-full transition-all", problems[idx] ? "bg-rose-500" : "bg-[#5f1340]")}
                          style={{ width: `${Math.min(100, (total / it.available) * 100)}%` }} />
                      </div>
                    </div>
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
        </>
      )}
    </WhModal>
  );
}
