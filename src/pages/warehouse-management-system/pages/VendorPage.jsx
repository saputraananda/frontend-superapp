import { useCallback, useEffect, useMemo, useState } from "react";
import {
  HiOutlinePlus, HiOutlinePencilSquare, HiOutlineTrash, HiOutlineTruck,
  HiOutlineExclamationTriangle, HiOutlineCheckCircle,
} from "react-icons/hi2";
import { api } from "../../../lib/api";
import PageHero from "../../my-waschen/components/PageHero";
import { WhModal, FieldLabel, BtnSecondary } from "../components/WhModal";
import { WhTable, TableMessage, CardMessage, CardField, Toolbar, SearchBox, Segmented } from "../components/WhTable";
import { cn, inputCls, TD } from "../utils/whFormat";

// Master vendor per unit bisnis, gaya halaman WMS.
// alora → /vendors (DB utama, juga dipakai Pengajuan Alora) · waschen → myWaschen.mst_vendor · ikm → ikm.mst_vendor_ikm
const UNITS = {
  alora: { api: "/vendors", subtitle: "Vendor / pemasok Warehouse Alora", color: "#5f1340", tone: "waschen" },
  waschen: { api: "/warehouse/waschen/vendors", subtitle: "Vendor / pemasok Waschen Laundry", color: "#5f1340" },
  ikm: { api: "/ikm/master-data/vendors", subtitle: "Vendor / pemasok PT Intersolusi Karya Mandiri", color: "#16325c" },
  cleanox: { api: "/warehouse/cleanox/vendors", subtitle: "Vendor / pemasok PT Cleanox Alora Indonesia", color: "#1f4d40" },
};

const EMPTY = { nama_vendor: "", kategori: "", alamat: "", kontak_person: "", no_telepon_1: "", no_telepon_2: "", email: "", status: "AKTIF", catatan_tambahan: "", pengiriman: "" };

const HEAD = [
  { label: "No", className: "w-14" },
  { label: "Vendor" },
  { label: "Kategori" },
  { label: "Kontak" },
  { label: "Pengiriman" },
  { label: "Status" },
  { label: "Aksi" },
];

function PrimaryBtn({ color, busy, children, className, ...p }) {
  return (
    <button type="button" {...p} style={{ backgroundColor: color }}
      className={cn("inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50", className)}>
      {busy && <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />}
      {children}
    </button>
  );
}

function VendorModal({ unit, vendor, categories, onClose, onDone, onError }) {
  const [form, setForm] = useState(() => (vendor
    ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, vendor[k] ?? EMPTY[k]]))
    : EMPTY));
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    if (!form.nama_vendor.trim()) return onError("Nama vendor wajib diisi");
    if (!form.kategori.trim()) return onError("Kategori wajib diisi");
    setBusy(true);
    try {
      const body = JSON.stringify({ ...form, nama_vendor: form.nama_vendor.trim(), kategori: form.kategori.trim() });
      if (vendor) await api(`${unit.api}/${vendor.id}`, { method: "PUT", body });
      else await api(unit.api, { method: "POST", body });
      onDone(vendor ? "Vendor diperbarui" : "Vendor ditambahkan");
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const field = (label, k, props = {}) => (
    <div>
      <FieldLabel required={props.required}>{label}</FieldLabel>
      <input value={form[k]} onChange={set(k)} className={inputCls} {...props} required={undefined} />
    </div>
  );

  return (
    <WhModal title={vendor ? "Edit Vendor" : "Tambah Vendor"} subtitle={vendor?.nama_vendor} icon={HiOutlineTruck} tone="violet"
      busy={busy} onClose={onClose} size="max-w-2xl"
      footer={<>
        <BtnSecondary onClick={onClose} disabled={busy}>Batal</BtnSecondary>
        <PrimaryBtn color={unit.color} onClick={submit} busy={busy} disabled={busy}>Simpan</PrimaryBtn>
      </>}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {field("Nama vendor", "nama_vendor", { required: true, autoFocus: true, placeholder: "PT Supplier Bersama" })}
        <div>
          <FieldLabel required>Kategori</FieldLabel>
          <input value={form.kategori} onChange={set("kategori")} list="vendor-kategori" className={inputCls} placeholder="mis. Supplier Hanger" />
          <datalist id="vendor-kategori">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </div>
        {field("Kontak person", "kontak_person")}
        {field("No. telepon 1", "no_telepon_1", { inputMode: "tel" })}
        {field("No. telepon 2", "no_telepon_2", { inputMode: "tel", placeholder: "Opsional" })}
        {field("Email", "email", { type: "email" })}
        {field("Pengiriman", "pengiriman", { placeholder: "mis. Diantar / Bayar Tempo" })}
        <div>
          <FieldLabel>Status</FieldLabel>
          <select value={form.status} onChange={set("status")} className={inputCls}>
            <option value="AKTIF">Aktif</option>
            <option value="TIDAK AKTIF">Tidak Aktif</option>
          </select>
        </div>
      </div>
      <div>
        <FieldLabel>Alamat</FieldLabel>
        <textarea value={form.alamat} onChange={set("alamat")} rows={2} className={cn(inputCls, "resize-none")} />
      </div>
      <div>
        <FieldLabel>Catatan</FieldLabel>
        <textarea value={form.catatan_tambahan} onChange={set("catatan_tambahan")} rows={2} className={cn(inputCls, "resize-none")} />
      </div>
    </WhModal>
  );
}

function DeleteModal({ unit, vendor, onClose, onDone, onError }) {
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await api(`${unit.api}/${vendor.id}`, { method: "DELETE" });
      onDone("Vendor dihapus");
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <WhModal title="Hapus Vendor" subtitle={vendor.nama_vendor} icon={HiOutlineTrash} tone="rose" busy={busy} onClose={onClose}
      footer={<>
        <BtnSecondary onClick={onClose} disabled={busy}>Batal</BtnSecondary>
        <PrimaryBtn color="#e11d48" onClick={submit} busy={busy} disabled={busy}>Hapus</PrimaryBtn>
      </>}>
      <p className="text-sm text-slate-600">Kalau vendor masih dipakai di pengajuan, lebih aman ubah statusnya jadi Tidak Aktif.</p>
    </WhModal>
  );
}

/** WMS → Master Vendor (Waschen Laundry / IKM). */
export default function VendorPage({ unit: unitKey = "waschen" }) {
  const unit = UNITS[unitKey] || UNITS.waschen;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("AKTIF");
  const [modal, setModal] = useState(null); // { type: 'edit'|'delete', vendor }
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await api(unit.api);
      setItems(Array.isArray(r) ? r : r.vendors || r.data || []);
    } catch (e) {
      showToast(e.message || "Gagal memuat vendor", "error");
    } finally {
      setLoading(false);
    }
  }, [unit.api, showToast]);
  useEffect(() => { load(); }, [load]);

  const categories = useMemo(() => [...new Set(items.map((v) => v.kategori).filter(Boolean))].sort(), [items]);
  const counts = useMemo(() => ({
    AKTIF: items.filter((v) => v.status === "AKTIF").length,
    "TIDAK AKTIF": items.filter((v) => v.status !== "AKTIF").length,
  }), [items]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((v) =>
      (status === "all" || (status === "AKTIF" ? v.status === "AKTIF" : v.status !== "AKTIF"))
      && (!q || `${v.nama_vendor} ${v.kategori || ""} ${v.kontak_person || ""} ${v.no_telepon_1 || ""}`.toLowerCase().includes(q)));
  }, [items, search, status]);

  const done = (m) => { setModal(null); showToast(m); load(); };
  const fail = (m) => showToast(m, "error");

  const statusChip = (v) => (
    <span className={cn("rounded-md px-2 py-0.5 text-[11px] font-semibold", v.status === "AKTIF" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500")}>
      {v.status === "AKTIF" ? "Aktif" : "Tidak Aktif"}
    </span>
  );
  const contact = (v) => (
    <span className="block leading-tight">
      <span className="text-slate-700">{v.kontak_person || "—"}</span>
      {v.no_telepon_1 && <span className="mt-0.5 block text-[11px] text-slate-400">{v.no_telepon_1}{v.no_telepon_2 ? ` · ${v.no_telepon_2}` : ""}</span>}
    </span>
  );
  const actions = (v) => (
    <div className="flex items-center justify-center gap-1">
      <button type="button" title="Edit" onClick={() => setModal({ type: "edit", vendor: v })}
        className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-700">
        <HiOutlinePencilSquare className="h-4 w-4" />
      </button>
      <button type="button" title="Hapus" onClick={() => setModal({ type: "delete", vendor: v })}
        className="grid h-8 w-8 place-items-center rounded-lg text-rose-500 transition hover:bg-rose-50">
        <HiOutlineTrash className="h-4 w-4" />
      </button>
    </div>
  );

  const cards = loading ? <CardMessage loading /> : rows.length === 0 ? <CardMessage text="Tidak ada vendor" /> : rows.map((v) => (
    <div key={v.id} className="space-y-3 px-4 py-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-slate-800">{v.nama_vendor}</p>
          <p className="text-[11px] text-slate-400">{v.kategori || "—"}</p>
        </div>
        {statusChip(v)}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <CardField label="Kontak">{contact(v)}</CardField>
        <CardField label="Pengiriman">{v.pengiriman || "—"}</CardField>
      </div>
      {actions(v)}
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

      <PageHero tone={unit.tone || unitKey}>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">Master Vendor</h1>
          <p className="mt-1 text-sm text-white/75">{unit.subtitle}</p>
        </div>
      </PageHero>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <Toolbar>
          <SearchBox value={search} onChange={setSearch} placeholder="Cari vendor, kategori, kontak..." />
          <Segmented value={status} onChange={setStatus} options={[
            { key: "AKTIF", label: `Aktif (${counts.AKTIF})` },
            { key: "TIDAK AKTIF", label: `Tidak Aktif (${counts["TIDAK AKTIF"]})` },
            { key: "all", label: "Semua" },
          ]} />
          <PrimaryBtn color={unit.color} onClick={() => setModal({ type: "edit", vendor: null })} className="h-9 px-3.5 sm:ml-auto">
            <HiOutlinePlus className="h-4 w-4" /> Tambah Vendor
          </PrimaryBtn>
        </Toolbar>

        <WhTable head={HEAD} cards={cards}>
          {loading ? (
            <TableMessage colSpan={HEAD.length} loading />
          ) : rows.length === 0 ? (
            <TableMessage colSpan={HEAD.length} text="Tidak ada vendor" />
          ) : rows.map((v, i) => (
            <tr key={v.id} className="transition hover:bg-slate-50/70">
              <td className={cn(TD, "tabular-nums text-slate-400")}>{i + 1}</td>
              <td className={TD}>
                <p className="font-semibold text-slate-800">{v.nama_vendor}</p>
                {v.alamat && <p className="mx-auto max-w-[280px] truncate text-[11px] text-slate-400" title={v.alamat}>{v.alamat}</p>}
              </td>
              <td className={cn(TD, "text-xs text-slate-600")}>{v.kategori || "—"}</td>
              <td className={cn(TD, "text-xs")}>{contact(v)}</td>
              <td className={cn(TD, "text-xs text-slate-500")}>{v.pengiriman || "—"}</td>
              <td className={TD}>{statusChip(v)}</td>
              <td className={TD}>{actions(v)}</td>
            </tr>
          ))}
        </WhTable>
      </section>

      {modal?.type === "edit" && <VendorModal unit={unit} vendor={modal.vendor} categories={categories} onClose={() => setModal(null)} onDone={done} onError={fail} />}
      {modal?.type === "delete" && <DeleteModal unit={unit} vendor={modal.vendor} onClose={() => setModal(null)} onDone={done} onError={fail} />}
    </div>
  );
}
