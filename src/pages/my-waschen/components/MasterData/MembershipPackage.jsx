import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  HiOutlineCreditCard,
  HiOutlineMagnifyingGlass,
  HiOutlinePlus,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineXMark,
  HiOutlineCheckCircle,
  HiOutlineExclamationTriangle,
  HiOutlineArrowPath,
  HiOutlineChevronUp,
  HiOutlineChevronDown,
  HiOutlineArrowsUpDown,
  HiOutlineSparkles,
} from "react-icons/hi2";
import { api } from "../../../../lib/api";
import useLiveRefresh from "../../hooks/useLiveRefresh";
import PageHero from "../PageHero";

function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

function formatRupiah(val) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(val) || 0);
}

function SortTh({ col, label, sortBy, sortDir, onSort, className = "" }) {
  const active = sortBy === col;
  return (
    <th className={cn("px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider cursor-pointer select-none whitespace-nowrap hover:bg-slate-100", active ? "text-[#5f1340] bg-[#5f1340]/10" : "text-slate-500", className)} onClick={() => onSort(col)}>
      <div className="flex items-center gap-1">{label}{active ? (sortDir === "asc" ? <HiOutlineChevronUp className="h-3.5 w-3.5" /> : <HiOutlineChevronDown className="h-3.5 w-3.5" />) : <HiOutlineArrowsUpDown className="h-3.5 w-3.5 opacity-30" />}</div>
    </th>
  );
}

function StatusBadge({ isActive }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold", Number(isActive) === 1 ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-100 text-slate-500")}>
      {Number(isActive) === 1 ? "Aktif" : "Nonaktif"}
    </span>
  );
}

function TierBadge({ tier }) {
  const colors = { KOL: "bg-pink-50 text-pink-700 border-pink-200", Gold: "bg-amber-50 text-amber-700 border-amber-200", Platinum: "bg-slate-100 text-slate-700 border-slate-300", Diamond: "bg-cyan-50 text-cyan-700 border-cyan-200" };
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold border", colors[tier] || colors.Gold)}>
      <HiOutlineSparkles className="h-3 w-3" />{tier}
    </span>
  );
}

const EMPTY_FORM = {
  id: null,
  code: "",
  name: "",
  tier: "Gold",
  package_kind: "Membership",
  is_paid_deposit: 0,
  outlet_ids: [],
  top_up_amount: 0,
  validity_days: 180,
  description: "",
  is_active: 1,
};

export default function MembershipPackage() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterTier, setFilterTier] = useState("");
  const [filterActive, setFilterActive] = useState("");
  const [filterOutlet, setFilterOutlet] = useState("");
  const [outlets, setOutlets] = useState([]);
  const [sortBy, setSortBy] = useState("top_up_amount");
  const [sortDir, setSortDir] = useState("asc");
  const [modalOpen, setModalOpen] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = "success") => { setToast({ message, type }); setTimeout(() => setToast(null), 3500); };

  const loadData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const query = new URLSearchParams();
      if (search) query.set("search", search);
      if (filterTier) query.set("tier", filterTier);
      if (filterActive) query.set("isActive", filterActive);
      if (filterOutlet) query.set("outletId", filterOutlet);
      if (sortBy) query.set("sortBy", sortBy);
      if (sortDir) query.set("sortDir", sortDir);
      const res = await api(`/waschen/membership-packages?${query.toString()}`);
      setData(res.data || []);
    } catch (err) { showToast(err.message, "error"); } finally { if (!silent) setLoading(false); }
  };

  useLiveRefresh(() => loadData(true));
  useEffect(() => { loadData(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [search, filterTier, filterActive, filterOutlet, sortBy, sortDir]);

  useEffect(() => {
    api("/waschen/outlets?sortBy=name&sortDir=asc").then((res) => setOutlets(res.data || [])).catch(() => setOutlets([]));
  }, []);

  const handleSort = (col) => { if (sortBy === col) setSortDir(sortDir === "asc" ? "desc" : "asc"); else { setSortBy(col); setSortDir("asc"); } };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.code.trim() || !formData.name.trim() || (formData.package_kind !== "Deposit" && !formData.top_up_amount)) {
      setFormError("Kode, Nama Paket, dan Nominal Top Up wajib diisi");
      return;
    }
    setSubmitting(true); setFormError("");
    try {
      const isDeposit = formData.package_kind === "Deposit";
      const payload = { ...formData, top_up_amount: isDeposit ? 0 : Number(formData.top_up_amount), validity_days: isDeposit ? 0 : Number(formData.validity_days) || 180, outlet_ids: (formData.outlet_ids || []).map(Number) };
      if (formData.id) {
        await api(`/waschen/membership-packages/${formData.id}`, { method: "PUT", body: JSON.stringify(payload) });
        showToast("Paket membership berhasil diperbarui");
      } else {
        await api("/waschen/membership-packages", { method: "POST", body: JSON.stringify(payload) });
        showToast("Paket membership berhasil ditambahkan");
      }
      setModalOpen(false); loadData();
    } catch (err) { setFormError(err.message); } finally { setSubmitting(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/waschen/membership-packages/${deleteTarget.id}`, { method: "DELETE" });
      showToast("Paket membership berhasil dihapus"); setDeleteTarget(null); loadData();
    } catch (err) { showToast(err.message, "error"); } finally { setDeleting(false); }
  };

  const stats = useMemo(() => ({
    total: data.length,
    active: data.filter((d) => Number(d.is_active) === 1).length,
    kol: data.filter((d) => d.tier === "KOL").length,
    gold: data.filter((d) => d.tier === "Gold").length,
    platinum: data.filter((d) => d.tier === "Platinum").length,
    diamond: data.filter((d) => d.tier === "Diamond").length,
  }), [data]);

  const inputCls = "w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#5f1340]";

  return (
    <div className="p-4 sm:p-6 lg:p-8 2xl:px-12 space-y-6 max-w-[1920px] mx-auto">
      {toast && <div className={cn("fixed top-5 right-5 z-50 flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white shadow-xl", toast.type === "error" ? "bg-rose-600" : "bg-emerald-600")}><span>{toast.message}</span></div>}

      {/* Hero Header */}
      <PageHero>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Paket Membership</h1>
              <p className="mt-3 text-sm leading-6 text-white/75 sm:text-base">
                Kelola paket deposit member KOL, Gold, Platinum, dan Diamond
              </p>
            </div>
            <button
              type="button"
              onClick={() => { setFormData(EMPTY_FORM); setFormError(""); setModalOpen(true); }}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-[#5f1340] shadow-md shadow-black/10 transition hover:bg-pink-50 active:scale-95"
            >
              <HiOutlinePlus className="h-4 w-4" />
              Tambah Paket
            </button>
          
        
      </PageHero>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[{ l: "Total Paket", v: stats.total }, { l: "Aktif", v: stats.active, c: "text-emerald-600" }, { l: "KOL", v: stats.kol, c: "text-pink-600" }, { l: "Gold", v: stats.gold, c: "text-amber-600" }, { l: "Platinum", v: stats.platinum, c: "text-slate-600" }, { l: "Diamond", v: stats.diamond, c: "text-cyan-600" }].map((s) => (
          <div key={s.l} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{s.l}</p><p className={cn("text-2xl font-bold mt-0.5", s.c || "text-slate-800")}>{s.v}</p></div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-100 p-4 bg-slate-50/50 flex flex-col sm:flex-row gap-3">
          <div className="relative w-full sm:w-72">
            <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input type="text" placeholder="Cari kode, nama paket..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs outline-none focus:border-[#5f1340]" />
          </div>
          <select value={filterTier} onChange={(e) => setFilterTier(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"><option value="">Semua Tier</option><option value="KOL">KOL</option><option value="Gold">Gold</option><option value="Platinum">Platinum</option><option value="Diamond">Diamond</option></select>
          <select value={filterOutlet} onChange={(e) => setFilterOutlet(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"><option value="">Semua Paket</option><option value="all">Paket umum saja</option>{outlets.map((o) => <option key={o.id} value={o.id}>Berlaku di {o.name}</option>)}</select>
          <select value={filterActive} onChange={(e) => setFilterActive(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"><option value="">Semua Status</option><option value="1">Aktif</option><option value="0">Nonaktif</option></select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="px-4 py-3 w-12 text-center">No</th>
                <SortTh col="code" label="Kode" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
                <SortTh col="name" label="Nama Paket" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
                <SortTh col="tier" label="Tier" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
                <th className="px-4 py-3">Outlet</th>
                <SortTh col="top_up_amount" label="Nominal Top Up" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
                <SortTh col="validity_days" label="Masa Berlaku" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? Array.from({ length: 3 }).map((_, i) => <tr key={i}><td colSpan={9} className="px-4 py-4"><div className="h-3.5 bg-slate-200 rounded animate-pulse" /></td></tr>) : data.length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-12 text-center text-slate-400">Tidak ada data paket membership</td></tr>
              ) : data.map((item, idx) => (
                <tr key={item.id} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3.5 text-center text-slate-400">{idx + 1}</td>
                  <td className="px-4 py-3.5 font-mono font-bold text-[#5f1340]">{item.code}</td>
                  <td className="px-4 py-3.5 font-semibold text-slate-800">{item.name}</td>
                  <td className="px-4 py-3.5">{item.package_kind === "Deposit" ? <span className="inline-flex whitespace-nowrap rounded-full border border-cyan-200 bg-cyan-50 px-2 py-0.5 text-[10px] font-bold text-cyan-800">{Number(item.is_paid_deposit) === 1 ? "Deposit · Berbayar" : "Deposit · Gratis"}</span> : <TierBadge tier={item.tier} />}</td>
                  <td className="px-4 py-3.5">{item.outlet_names?.length ? <div className="flex max-w-[220px] flex-wrap gap-1">{item.outlet_names.map((n) => <span key={n} className="inline-flex rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700 whitespace-nowrap">{n}</span>)}</div> : <span className="text-slate-400">Umum (semua outlet)</span>}</td>
                  <td className="px-4 py-3.5 font-bold text-emerald-700">{item.package_kind === "Deposit" ? <span className="text-[11px] font-semibold text-slate-400">Diisi saat pengajuan</span> : formatRupiah(item.top_up_amount)}</td>
                  <td className="px-4 py-3.5 text-slate-600">{item.package_kind === "Deposit" ? "Tanpa batas" : `${item.validity_days} hari (${Math.round(item.validity_days / 30)} bln)`}</td>
                  <td className="px-4 py-3.5 text-center"><StatusBadge isActive={item.is_active} /></td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex gap-1">
                      <button type="button" onClick={() => { setFormData({ ...item, tier: item.tier || "Gold", package_kind: item.package_kind || "Membership", is_paid_deposit: Number(item.is_paid_deposit) === 1 ? 1 : 0, top_up_amount: Number(item.top_up_amount), validity_days: Number(item.validity_days), outlet_ids: item.outlet_ids || (item.outlet_id ? [Number(item.outlet_id)] : []) }); setFormError(""); setModalOpen(true); }} className="rounded-lg border p-1.5 hover:border-amber-300 hover:bg-amber-50"><HiOutlinePencilSquare className="h-4 w-4" /></button>
                      <button type="button" onClick={() => setDeleteTarget(item)} className="rounded-lg border p-1.5 hover:border-rose-300 hover:bg-rose-50"><HiOutlineTrash className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && createPortal(
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="flex w-full max-w-md max-h-[92vh] sm:max-h-[90vh] flex-col overflow-hidden rounded-t-2xl border bg-white shadow-2xl sm:rounded-2xl">
            <div className="flex shrink-0 items-center justify-between border-b px-5 py-4 bg-slate-50/50">
              <h3 className="font-bold text-sm">{formData.id ? "Edit Paket" : "Tambah Paket Membership"}</h3>
              <button type="button" onClick={() => setModalOpen(false)}><HiOutlineXMark className="h-5 w-5 text-slate-400" /></button>
            </div>
            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col text-xs">
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5">
              {formError && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-700">{formError}</div>}
              <div><label className="block font-semibold mb-1">Kode Paket *</label><input type="text" value={formData.code} onChange={(e) => setFormData((p) => ({ ...p, code: e.target.value.toUpperCase() }))} placeholder="MEMBER_GOLD" className={cn(inputCls, "font-mono uppercase")} required /></div>
              <div><label className="block font-semibold mb-1">Nama Paket *</label><input type="text" value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))} className={inputCls} required /></div>
              <div>
                <label className="block font-semibold mb-1">Jenis Paket *</label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[["Membership", "Membership", "Tier, nominal & masa berlaku tetap"], ["Deposit", "Deposit", "Saldo saja tanpa tier & masa berlaku, nominal diisi saat dibuat (berbayar / gratis)"]].map(([v, label, hint]) => (
                    <button key={v} type="button" onClick={() => setFormData((p) => ({ ...p, package_kind: v }))} className={cn("rounded-xl border px-3 py-2 text-left", formData.package_kind === v ? "border-[#5f1340] bg-[#5f1340]/5" : "border-slate-200")}>
                      <span className="block text-xs font-bold text-slate-800">{label}</span>
                      <span className="block text-[10px] leading-snug text-slate-500">{hint}</span>
                    </button>
                  ))}
                </div>
              </div>
              {formData.package_kind === "Deposit" && (
                <div>
                  <label className="block font-semibold mb-1">Pembayaran Deposit *</label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {[[1, "Berbayar", "Customer bayar (metode + bukti), saldo langsung masuk"], [0, "Gratis", "Kompensasi / Partnership / KOL — perlu ACC admin"]].map(([v, label, hint]) => (
                      <button key={v} type="button" onClick={() => setFormData((p) => ({ ...p, is_paid_deposit: v }))} className={cn("rounded-xl border px-3 py-2 text-left", Number(formData.is_paid_deposit) === v ? "border-[#5f1340] bg-[#5f1340]/5" : "border-slate-200")}>
                        <span className="block text-xs font-bold text-slate-800">{label}</span>
                        <span className="block text-[10px] leading-snug text-slate-500">{hint}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {formData.package_kind !== "Deposit" && (<>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block font-semibold mb-1">Tier Paket *</label><select value={formData.tier} onChange={(e) => setFormData((p) => ({ ...p, tier: e.target.value }))} className={inputCls}><option value="KOL">KOL</option><option value="Gold">Gold</option><option value="Platinum">Platinum</option><option value="Diamond">Diamond</option></select></div>
                <div><label className="block font-semibold mb-1">Masa Berlaku (Hari)</label><input type="number" min="1" value={formData.validity_days} onChange={(e) => setFormData((p) => ({ ...p, validity_days: e.target.value }))} className={inputCls} /></div>
              </div>
              </>)}
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block font-semibold">Outlet</label>
                  {(formData.outlet_ids || []).length > 0 && (
                    <button type="button" onClick={() => setFormData((p) => ({ ...p, outlet_ids: [] }))} className="text-[10px] font-bold text-[#5f1340]">Jadikan paket umum</button>
                  )}
                </div>
                <div className={cn("rounded-xl border p-2", (formData.outlet_ids || []).length ? "border-slate-200" : "border-emerald-200 bg-emerald-50/40")}>
                  <p className="px-1 pb-1.5 text-[10px] font-semibold text-slate-500">
                    {(formData.outlet_ids || []).length
                      ? `Khusus ${(formData.outlet_ids || []).length} outlet`
                      : "Tidak ada yang dicentang = paket umum (semua outlet)"}
                  </p>
                  <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {outlets.map((o) => {
                      const on = (formData.outlet_ids || []).map(Number).includes(Number(o.id));
                      return (
                        <label key={o.id} className={cn("flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2", on ? "border-[#5f1340]/40 bg-[#5f1340]/5" : "border-slate-200 bg-white")}>
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => setFormData((p) => {
                              const cur = (p.outlet_ids || []).map(Number);
                              return { ...p, outlet_ids: on ? cur.filter((x) => x !== Number(o.id)) : [...cur, Number(o.id)] };
                            })}
                            className="h-4 w-4 accent-[#5f1340]"
                          />
                          <span className="truncate text-xs font-semibold text-slate-700">{o.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <p className="mt-1 text-[10px] text-slate-400">{formData.package_kind === "Deposit" ? "Paket umum = bisa diajukan di semua outlet; dicentang = hanya di outlet-outlet itu." : "Paket khusus outlet tidak mendapat bonus saldo & menggantikan paket umum dengan tier yang sama di outlet itu."}</p>
              </div>
              {formData.package_kind !== "Deposit" && (
              <div><label className="block font-semibold mb-1">Nominal Top Up (Rp) *</label><input type="number" min="0" value={formData.top_up_amount} onChange={(e) => setFormData((p) => ({ ...p, top_up_amount: e.target.value }))} className={inputCls} required /></div>
              )}
              <div><label className="block font-semibold mb-1">Deskripsi</label><textarea rows={2} value={formData.description} onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))} className={inputCls} /></div>
              <div><label className="block font-semibold mb-1">Status</label><select value={formData.is_active} onChange={(e) => setFormData((p) => ({ ...p, is_active: Number(e.target.value) }))} className={inputCls}><option value={1}>Aktif</option><option value={0}>Nonaktif</option></select></div>
              </div>
              <div className="flex shrink-0 justify-end gap-2 border-t bg-white px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border px-4 py-2 font-semibold text-slate-600">Batal</button>
                <button type="submit" disabled={submitting} className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#5f1340] to-[#4a0d31] px-4 py-2 font-semibold text-white disabled:opacity-50">{submitting && <HiOutlineArrowPath className="h-3.5 w-3.5 animate-spin" />}Simpan</button>
              </div>
            </form>
          </div>
        </div>, document.body)}

      {deleteTarget && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl p-5 space-y-4 border">
            <h3 className="font-bold text-sm">Hapus paket {deleteTarget.name}?</h3>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="rounded-xl border px-4 py-2 text-xs font-semibold">Batal</button>
              <button type="button" disabled={deleting} onClick={handleDelete} className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white">{deleting ? "Hapus..." : "Ya, Hapus"}</button>
            </div>
          </div>
        </div>, document.body)}
    </div>
  );
}
