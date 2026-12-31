import { useCallback, useEffect, useMemo, useState } from "react";
import {
  HiOutlinePlus, HiOutlinePencilSquare, HiOutlineExclamationTriangle, HiOutlineCheckCircle, HiOutlineCube,
} from "react-icons/hi2";
import { api } from "../../../lib/api";
import PageHero from "../../my-waschen/components/PageHero";
import { WhModal, FieldLabel, BtnPrimary, BtnSecondary } from "../components/WhModal";
import { WhTable, TableMessage, CardMessage, CardField, Toolbar, SearchBox, Segmented } from "../components/WhTable";
import ItemPicker from "../components/ItemPicker";
import { cn, fmtQty, inputCls, TD } from "../utils/whFormat";

const HEAD = [
  { label: "No", className: "w-14" },
  { label: "Item" },
  { label: "Satuan" },
  { label: "Stok" },
  { label: "Item Outlet Waschen" },
  { label: "Status" },
  { label: "Aksi" },
];

function ItemModal({ item, units, waschenItems, onClose, onDone, onError }) {
  const isEdit = Boolean(item?.id);
  const [form, setForm] = useState(() => ({
    name: item?.name || "", unit: item?.unit || "", description: item?.description || "",
    is_active: item ? Number(item.is_active) : 1,
    waschen_item_id: item?.waschen_item_id ? String(item.waschen_item_id) : "",
  }));
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const linked = waschenItems.find((w) => String(w.item_id) === form.waschen_item_id);
  const unitDiffers = linked && form.unit && (linked.unit || "").toLowerCase() !== form.unit.trim().toLowerCase();

  const submit = async () => {
    if (!form.name.trim()) return onError("Nama item wajib diisi");
    if (!form.unit.trim()) return onError("Satuan wajib diisi");
    setBusy(true);
    try {
      const r = await api(`/warehouse/alora/items${isEdit ? `/${item.id}` : ""}`, {
        method: isEdit ? "PUT" : "POST",
        body: JSON.stringify({ ...form, waschen_item_id: Number(form.waschen_item_id) || null }),
      });
      onDone(r.message);
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <WhModal title={isEdit ? "Edit Item" : "Item Baru"} subtitle={isEdit ? item.name : "Gudang Sentral"} icon={HiOutlineCube} tone="violet"
      busy={busy} onClose={onClose}
      footer={<>
        <BtnSecondary onClick={onClose} disabled={busy}>Batal</BtnSecondary>
        <BtnPrimary onClick={submit} busy={busy} disabled={busy}>Simpan</BtnPrimary>
      </>}>
      <div>
        <FieldLabel required>Nama item</FieldLabel>
        <input value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={150} autoFocus className={inputCls} />
      </div>
      <div>
        <FieldLabel required>Satuan</FieldLabel>
        <input value={form.unit} onChange={(e) => set("unit", e.target.value)} maxLength={30} list="wh-units"
          className={inputCls} placeholder="Mis. Pcs, Pack, Botol" />
        <datalist id="wh-units">{units.map((u) => <option key={u} value={u} />)}</datalist>
      </div>
      <div>
        <div className="flex items-center justify-between">
          <FieldLabel>Item outlet Waschen</FieldLabel>
          {form.waschen_item_id && (
            <button type="button" onClick={() => set("waschen_item_id", "")} className="mb-1.5 text-[11px] font-semibold text-[#5f1340] hover:underline">Lepas</button>
          )}
        </div>
        <ItemPicker items={waschenItems} value={form.waschen_item_id} onChange={(v) => set("waschen_item_id", v)} placeholder="Tidak dihubungkan" />
        <p className={cn("mt-1.5 text-[11px]", unitDiffers ? "font-semibold text-amber-700" : "text-slate-500")}>
          {unitDiffers
            ? `Satuan outlet ${linked.unit || "-"}, satuan gudang ${form.unit}. Qty distribusi masuk ke outlet dengan angka yang sama.`
            : "Boleh dikosongkan. Saat pertama dikirim ke outlet, itemnya otomatis dibuatkan dan dihubungkan."}
        </p>
      </div>
      <div>
        <FieldLabel>Keterangan</FieldLabel>
        <input value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={255} className={inputCls} />
      </div>
      {isEdit && (
        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600">
          <input type="checkbox" checked={form.is_active === 1} onChange={(e) => set("is_active", e.target.checked ? 1 : 0)}
            className="h-4 w-4 rounded border-slate-300 accent-[#5f1340]" />
          Aktif
        </label>
      )}
    </WhModal>
  );
}

/** WMS → Gudang Sentral → Master Item. Terpisah dari item outlet; dihubungkan supaya bisa didistribusikan. */
export default function SentralMaster() {
  const [items, setItems] = useState([]);
  const [waschen, setWaschen] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("active");
  const [modal, setModal] = useState(null); // { item: object | null }
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);
  const load = useCallback(async () => {
    try {
      const r = await api("/warehouse/alora/items");
      setItems(r.data || []);
      setWaschen((r.waschen_items || []).map((w) => ({ item_id: w.id, name: w.name, unit: w.unit })));
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);
  useEffect(() => { load(); }, [load]);

  const active = (i) => Number(i.is_active) === 1;
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const pass = {
      active: (i) => Number(i.is_active) === 1,
      unlinked: (i) => Number(i.is_active) === 1 && !i.waschen_item_id,
      inactive: (i) => Number(i.is_active) !== 1,
    }[filter];
    return items.filter((i) => pass(i) && (!q || `${i.name} ${i.code}`.toLowerCase().includes(q)));
  }, [items, search, filter]);
  const units = useMemo(() => [...new Set([...items, ...waschen].map((i) => i.unit).filter(Boolean))].sort(), [items, waschen]);
  const pickable = useMemo(() => {
    const used = new Set(items.filter((i) => i.id !== modal?.item?.id && i.waschen_item_id).map((i) => String(i.waschen_item_id)));
    return waschen.filter((w) => !used.has(String(w.item_id)));
  }, [items, waschen, modal]);

  const fail = useCallback((m) => showToast(m, "error"), [showToast]);
  const chip = (i) => (
    <span className={cn("rounded-md px-2 py-0.5 text-[11px] font-semibold", active(i) ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500")}>
      {active(i) ? "Aktif" : "Nonaktif"}
    </span>
  );
  const link = (i) => (i.waschen_item_name
    ? <span className="text-slate-600">{i.waschen_item_name}</span>
    : <span className="text-slate-400">Belum dihubungkan</span>);

  const cards = loading ? <CardMessage loading /> : rows.length === 0 ? <CardMessage text="Tidak ada item" /> : rows.map((i) => (
    <div key={i.id} onClick={() => setModal({ item: i })} className="cursor-pointer space-y-3 px-4 py-4 active:bg-slate-50">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 font-semibold text-slate-800">{i.name}</p>
        {chip(i)}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <CardField label="Stok"><b className="tabular-nums">{fmtQty(i.qty_current)}</b> {i.unit}</CardField>
        <CardField label="Item outlet">{link(i)}</CardField>
      </div>
    </div>
  ));

  return (
    <div className="mx-auto max-w-[1600px] space-y-4 p-4 sm:p-6">
      {toast && (
        <div className={cn("fixed right-5 top-5 z-[10000] flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white shadow-xl",
          toast.type === "error" ? "bg-rose-600" : "bg-emerald-600")}>
          {toast.type === "error" ? <HiOutlineExclamationTriangle className="h-4 w-4" /> : <HiOutlineCheckCircle className="h-4 w-4" />}
          {toast.message}
        </div>
      )}
      <PageHero>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">Master Item</h1>
          <p className="mt-1 text-sm text-white/75">Item Gudang Sentral</p>
        </div>
      </PageHero>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <Toolbar>
          <SearchBox value={search} onChange={setSearch} placeholder="Cari item..." />
          <Segmented value={filter} onChange={setFilter}
            options={[{ key: "active", label: "Aktif" }, { key: "unlinked", label: "Belum dihubungkan" }, { key: "inactive", label: "Nonaktif" }]} />
          <button type="button" onClick={() => setModal({ item: null })}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#5f1340] px-3.5 text-xs font-semibold text-white transition hover:bg-[#4a0d31] sm:ml-auto">
            <HiOutlinePlus className="h-4 w-4" /> Item Baru
          </button>
        </Toolbar>
        <WhTable head={HEAD} cards={cards}>
          {loading ? <TableMessage colSpan={HEAD.length} loading />
            : rows.length === 0 ? <TableMessage colSpan={HEAD.length} text="Tidak ada item" />
              : rows.map((i, idx) => (
                <tr key={i.id} onClick={() => setModal({ item: i })} className="cursor-pointer transition hover:bg-slate-50/70">
                  <td className={cn(TD, "tabular-nums text-slate-400")}>{idx + 1}</td>
                  <td className={TD}><p className="font-semibold text-slate-800">{i.name}</p></td>
                  <td className={cn(TD, "text-slate-600")}>{i.unit}</td>
                  <td className={cn(TD, "font-semibold tabular-nums")}>{fmtQty(i.qty_current)}</td>
                  <td className={TD}>{link(i)}</td>
                  <td className={TD}>{chip(i)}</td>
                  <td className={TD}>
                    <button type="button" title="Edit item" aria-label={`Edit ${i.name}`}
                      onClick={(e) => { e.stopPropagation(); setModal({ item: i }); }}
                      className="mx-auto grid h-8 w-8 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-700">
                      <HiOutlinePencilSquare className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
        </WhTable>
      </section>

      {modal && (
        <ItemModal item={modal.item} units={units} waschenItems={pickable} onClose={() => setModal(null)}
          onDone={(m) => { setModal(null); showToast(m); load(); }} onError={fail} />
      )}
    </div>
  );
}
