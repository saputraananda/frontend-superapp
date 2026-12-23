import { useCallback, useEffect, useMemo, useState } from "react";
import {
  HiOutlinePlus, HiOutlinePencilSquare, HiOutlineTrash, HiOutlineBuildingStorefront,
  HiOutlineExclamationTriangle, HiOutlineCheckCircle, HiOutlineCube,
} from "react-icons/hi2";
import { api } from "../../../lib/api";
import PageHero from "../../my-waschen/components/PageHero";
import BomSwitch from "../../my-waschen/components/Inventory/BomSwitch";
import { WhModal, FieldLabel, BtnPrimary, BtnSecondary } from "../components/WhModal";
import { WhTable, TableMessage, CardMessage, CardField, Toolbar, SearchBox, Segmented } from "../components/WhTable";
import useWaschenOutlets from "../hooks/useWaschenOutlets";
import { cn, fmtQty, parseQty, cleanQtyInput, inputCls, TD } from "../utils/whFormat";

const TEAMS = [
  ["Frontliner", "Frontliner"],
  ["Washing Staff", "Tim Cuci"],
  ["Ironing Staff", "Tim Setrika"],
  ["Packing Staff", "Tim Packing"],
  ["Delivery Staff", "Tim Delivery"],
];
const teamLabel = (v) => String(v || "").split(",").map((p) => TEAMS.find(([r]) => r === p.trim())?.[1] || p.trim()).filter(Boolean).join(", ");
const teamSet = (v) => new Set(String(v || "").split(",").map((s) => s.trim()).filter(Boolean));

const HEAD = [
  { label: "No", className: "w-14" },
  { label: "Item" },
  { label: "Satuan" },
  { label: "Tim" },
  { label: "Outlet" },
  { label: "Status" },
  { label: "Aksi" },
];

function IconBtn({ title, onClick, tone = "slate", children }) {
  const tones = {
    slate: "text-slate-500 hover:bg-slate-100 hover:text-slate-700",
    brand: "text-[#5f1340] hover:bg-[#5f1340]/10",
    rose: "text-rose-500 hover:bg-rose-50",
  };
  return (
    <button type="button" title={title} onClick={onClick}
      className={cn("grid h-8 w-8 place-items-center rounded-lg transition", tones[tone])}>
      {children}
    </button>
  );
}

function ItemModal({ item, units, onClose, onDone, onError, outlets }) {
  const isEdit = Boolean(item?.id);
  const [form, setForm] = useState(() => ({
    name: item?.name || "",
    unit_id: item?.unit_id ? String(item.unit_id) : "",
    owner_role: item?.owner_role || "",
    description: item?.description || "",
    is_active: item ? Number(item.is_active) : 1,
  }));
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const teams = teamSet(form.owner_role);
  const toggleTeam = (r) => {
    const s = teamSet(form.owner_role);
    if (s.has(r)) s.delete(r); else s.add(r);
    set("owner_role", TEAMS.map(([v]) => v).filter((v) => s.has(v)).join(","));
  };

  const submit = async () => {
    if (!form.name.trim()) return onError("Nama item wajib diisi");
    if (!form.unit_id) return onError("Satuan wajib dipilih");
    setBusy(true);
    try {
      const body = JSON.stringify({ ...form, name: form.name.trim(), unit_id: Number(form.unit_id) });
      if (isEdit) {
        await api(`/waschen/inventory/items/${item.id}`, { method: "PUT", body });
        onDone("Item diperbarui");
      } else {
        const r = await api("/waschen/inventory/items", { method: "POST", body });
        // Item baru langsung dipasang ke semua outlet (min 0) — bisa diatur lewat Outlet & Min
        if (r.id && outlets.length) {
          await api(`/warehouse/waschen/catalog/${r.id}/outlets`, {
            method: "PUT",
            body: JSON.stringify({ outlets: outlets.map((o) => ({ outlet_id: o.id, active: true, min_stock: 0 })) }),
          });
        }
        onDone("Item ditambahkan ke semua outlet");
      }
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <WhModal title={isEdit ? "Edit Item" : "Item Baru"} subtitle={isEdit ? item.code : undefined} icon={HiOutlineCube} tone="violet"
      busy={busy} onClose={onClose}
      footer={<>
        <BtnSecondary onClick={onClose} disabled={busy}>Batal</BtnSecondary>
        <BtnPrimary onClick={submit} busy={busy} disabled={busy}>Simpan</BtnPrimary>
      </>}>
      <div>
        <FieldLabel required>Nama item</FieldLabel>
        <input value={form.name} onChange={(e) => set("name", e.target.value)} autoFocus className={inputCls} placeholder="mis. Deterjen Prowash" />
      </div>
      <div>
        <FieldLabel required>Satuan</FieldLabel>
        <select value={form.unit_id} onChange={(e) => set("unit_id", e.target.value)} className={inputCls}>
          <option value="">Pilih satuan</option>
          {units.map((u) => <option key={u.id} value={u.id}>{u.symbol || u.name}</option>)}
        </select>
      </div>
      <div>
        <FieldLabel>Tim pemakai</FieldLabel>
        <div className="flex flex-wrap gap-1.5">
          {TEAMS.map(([v, label]) => (
            <button key={v} type="button" onClick={() => toggleTeam(v)}
              className={cn("rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition",
                teams.has(v) ? "border-[#5f1340] bg-[#5f1340]/[0.06] text-[#5f1340]" : "border-slate-200 text-slate-500 hover:bg-slate-50")}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <FieldLabel>Keterangan</FieldLabel>
        <input value={form.description} onChange={(e) => set("description", e.target.value)} className={inputCls} />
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

function OutletModal({ item, outlets, onClose, onDone, onError }) {
  const [rows, setRows] = useState(() => outlets.map((o) => {
    const cur = item.outlets.find((x) => String(x.outlet_id) === String(o.id));
    return { outlet_id: o.id, name: o.name || o.full_name, active: Boolean(cur?.active), min: cur ? String(cur.min_stock) : "0" };
  }));
  const [busy, setBusy] = useState(false);
  const patch = (i, p) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const allOn = rows.every((r) => r.active);

  const submit = async () => {
    setBusy(true);
    try {
      const r = await api(`/warehouse/waschen/catalog/${item.id}/outlets`, {
        method: "PUT",
        body: JSON.stringify({ outlets: rows.map((x) => ({ outlet_id: x.outlet_id, active: x.active, min_stock: parseQty(x.min) })) }),
      });
      onDone(r.message || "Tersimpan");
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <WhModal title="Outlet & Min Stock" subtitle={`${item.name} · ${item.unit || ""}`} icon={HiOutlineBuildingStorefront} tone="sky"
      busy={busy} onClose={onClose}
      footer={<>
        <BtnSecondary onClick={onClose} disabled={busy}>Batal</BtnSecondary>
        <BtnPrimary onClick={submit} busy={busy} disabled={busy}>Simpan</BtnPrimary>
      </>}>
      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        <button type="button" onClick={() => setRows((rs) => rs.map((r) => ({ ...r, active: !allOn })))}
          className="normal-case tracking-normal text-[#5f1340] hover:underline">
          {allOn ? "Lepas semua" : "Pilih semua"}
        </button>
        <span className="w-20 text-center">Min ({item.unit || "-"})</span>
      </div>
      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {rows.map((r, i) => (
          <div key={r.outlet_id} className="flex items-center gap-3 px-3 py-2">
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={r.active} onChange={(e) => patch(i, { active: e.target.checked })}
                className="h-4 w-4 shrink-0 rounded border-slate-300 accent-[#5f1340]" />
              <span className={cn(!r.active && "text-slate-400")}>{r.name}</span>
            </label>
            <input value={r.min} disabled={!r.active} onChange={(e) => patch(i, { min: cleanQtyInput(e.target.value) })}
              inputMode="decimal" className="h-9 w-20 shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-center text-sm tabular-nums text-slate-800 outline-none focus:border-[#5f1340] focus:ring-2 focus:ring-[#5f1340]/20 disabled:bg-slate-50 disabled:text-slate-300" />
          </div>
        ))}
      </div>
      <p className="text-[11px] text-slate-400">Melepas item tidak mengubah angka stok. Stok diubah lewat Set / SO / barang masuk.</p>
    </WhModal>
  );
}

function DeleteModal({ item, onClose, onDone, onError }) {
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      const r = await api(`/waschen/inventory/items/${item.id}`, { method: "DELETE" });
      onDone(r.message || "Item dihapus");
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <WhModal title="Hapus Item" subtitle={item.name} icon={HiOutlineTrash} tone="rose" busy={busy} onClose={onClose}
      footer={<>
        <BtnSecondary onClick={onClose} disabled={busy}>Batal</BtnSecondary>
        <BtnPrimary onClick={submit} busy={busy} disabled={busy} tone="rose">Hapus</BtnPrimary>
      </>}>
      <p className="text-sm text-slate-600">Kalau item sudah pernah dipakai outlet, item hanya dinonaktifkan dan riwayatnya tetap ada.</p>
    </WhModal>
  );
}

/** WMS → Waschen Laundry → Master Item: katalog sederhana (item, satuan, tim, outlet & min stock). */
export default function WaschenMaster() {
  const { outlets } = useWaschenOutlets();
  const [items, setItems] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("active");
  const [team, setTeam] = useState("");
  const [modal, setModal] = useState(null); // { type: 'item'|'outlet'|'delete', item }
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await api("/warehouse/waschen/catalog");
      setItems(r.data || []);
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    api("/waschen/units?isActive=1").then((r) => setUnits(r.data || [])).catch(() => {});
  }, []);

  const activeOutletIds = useMemo(() => new Set(outlets.map((o) => String(o.id))), [outlets]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) =>
      (status === "all" || (status === "active" ? i.is_active === 1 : i.is_active !== 1))
      && (!team || teamSet(i.owner_role).has(team))
      && (!q || `${i.name} ${i.code || ""}`.toLowerCase().includes(q)));
  }, [items, search, status, team]);

  const outletInfo = (i) => {
    const on = i.outlets.filter((o) => o.active && activeOutletIds.has(String(o.outlet_id)));
    const mins = [...new Set(on.map((o) => o.min_stock))];
    return {
      count: on.length,
      min: !on.length ? null : mins.length === 1 ? `min ${fmtQty(mins[0])}` : `min ${fmtQty(Math.min(...mins))}–${fmtQty(Math.max(...mins))}`,
    };
  };

  const done = (m) => { setModal(null); showToast(m); load(); };
  const fail = (m) => showToast(m, "error");
  const total = outlets.length;

  const actions = (i) => (
    <div className="flex items-center justify-center gap-1">
      <IconBtn title="Outlet & min stock" tone="brand" onClick={() => setModal({ type: "outlet", item: i })}><HiOutlineBuildingStorefront className="h-4 w-4" /></IconBtn>
      <IconBtn title="Edit item" onClick={() => setModal({ type: "item", item: i })}><HiOutlinePencilSquare className="h-4 w-4" /></IconBtn>
      {i.is_active === 1 && <IconBtn title="Hapus" tone="rose" onClick={() => setModal({ type: "delete", item: i })}><HiOutlineTrash className="h-4 w-4" /></IconBtn>}
    </div>
  );
  const statusChip = (i) => (
    <span className={cn("rounded-md px-2 py-0.5 text-[11px] font-semibold", i.is_active === 1 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500")}>
      {i.is_active === 1 ? "Aktif" : "Nonaktif"}
    </span>
  );
  const outletCell = (i) => {
    const o = outletInfo(i);
    return (
      <span className="block leading-tight">
        <span className={cn("font-semibold tabular-nums", o.count ? "text-slate-800" : "text-slate-300")}>{o.count}/{total}</span>
        {o.min && <span className="mt-0.5 block text-[11px] text-slate-400">{o.min}</span>}
      </span>
    );
  };

  const cards = loading ? <CardMessage loading /> : rows.length === 0 ? <CardMessage text="Tidak ada item" /> : rows.map((i) => (
    <div key={i.id} className="space-y-3 px-4 py-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-slate-800">{i.name}</p>
          <p className="text-[11px] text-slate-400">{i.code}</p>
        </div>
        {statusChip(i)}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <CardField label="Satuan">{i.unit || "—"}</CardField>
        <CardField label="Tim">{teamLabel(i.owner_role) || "—"}</CardField>
        <CardField label="Outlet">{outletCell(i)}</CardField>
      </div>
      {actions(i)}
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
          <p className="mt-1 text-sm text-white/75">Katalog item · outlet · min stock</p>
        </div>
        <BomSwitch onToast={showToast} />
      </PageHero>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <Toolbar>
          <SearchBox value={search} onChange={setSearch} placeholder="Cari item..." />
          <select value={team} onChange={(e) => setTeam(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 outline-none focus:border-[#5f1340]">
            <option value="">Semua tim</option>
            {TEAMS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <Segmented value={status} onChange={setStatus}
            options={[{ key: "active", label: "Aktif" }, { key: "inactive", label: "Nonaktif" }, { key: "all", label: "Semua" }]} />
          <button type="button" onClick={() => setModal({ type: "item", item: null })}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#5f1340] px-3.5 text-xs font-semibold text-white shadow-sm hover:bg-[#4d0f34] sm:ml-auto">
            <HiOutlinePlus className="h-4 w-4" /> Item Baru
          </button>
        </Toolbar>

        <WhTable head={HEAD} cards={cards}>
          {loading ? (
            <TableMessage colSpan={HEAD.length} loading />
          ) : rows.length === 0 ? (
            <TableMessage colSpan={HEAD.length} text="Tidak ada item" />
          ) : rows.map((i, idx) => (
            <tr key={i.id} className="transition hover:bg-slate-50/70">
              <td className={cn(TD, "tabular-nums text-slate-400")}>{idx + 1}</td>
              <td className={TD}>
                <p className="font-semibold text-slate-800">{i.name}</p>
                <p className="text-[11px] text-slate-400">{i.code}</p>
              </td>
              <td className={cn(TD, "text-slate-600")}>{i.unit || "—"}</td>
              <td className={cn(TD, "text-xs text-slate-500")}>{teamLabel(i.owner_role) || "—"}</td>
              <td className={TD}>{outletCell(i)}</td>
              <td className={TD}>{statusChip(i)}</td>
              <td className={TD}>{actions(i)}</td>
            </tr>
          ))}
        </WhTable>
      </section>

      {modal?.type === "item" && <ItemModal item={modal.item} units={units} outlets={outlets} onClose={() => setModal(null)} onDone={done} onError={fail} />}
      {modal?.type === "outlet" && <OutletModal item={modal.item} outlets={outlets} onClose={() => setModal(null)} onDone={done} onError={fail} />}
      {modal?.type === "delete" && <DeleteModal item={modal.item} onClose={() => setModal(null)} onDone={done} onError={fail} />}
    </div>
  );
}
