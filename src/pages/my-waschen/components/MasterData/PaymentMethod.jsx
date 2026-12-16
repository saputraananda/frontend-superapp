import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  HiOutlineBanknotes,
  HiOutlineCalendarDays,
  HiOutlineClock,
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
} from "react-icons/hi2";
import { api } from "../../../../lib/api";
import useLiveRefresh from "../../hooks/useLiveRefresh";
import PageHero from "../PageHero";

function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

function SortTh({ col, label, sortBy, sortDir, onSort, className = "" }) {
  const active = sortBy === col;
  return (
    <th
      className={cn(
        "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider cursor-pointer select-none whitespace-nowrap transition-colors hover:bg-slate-100",
        active ? "text-[#5f1340] bg-[#5f1340]/10" : "text-slate-500",
        className,
      )}
      onClick={() => onSort(col)}
    >
      <div className="flex items-center gap-1">
        {label}
        {active ? (
          sortDir === "asc" ? (
            <HiOutlineChevronUp className="h-3.5 w-3.5 text-[#5f1340]" />
          ) : (
            <HiOutlineChevronDown className="h-3.5 w-3.5 text-[#5f1340]" />
          )
        ) : (
          <HiOutlineArrowsUpDown className="h-3.5 w-3.5 opacity-30" />
        )}
      </div>
    </th>
  );
}

function StatusBadge({ isActive }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold select-none",
        Number(isActive) === 1
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-slate-200 bg-slate-100 text-slate-500",
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", Number(isActive) === 1 ? "bg-emerald-500" : "bg-slate-400")} />
      {Number(isActive) === 1 ? "Aktif" : "Nonaktif"}
    </span>
  );
}

const EMPTY_FORM = {
  id: null,
  code: "",
  name: "",
  label: "",
  group: "Tunai",
  requires_member_balance: 0,
  is_active: 1,
};

export default function PaymentMethod() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterActive, setFilterActive] = useState("");
  const [sortBy, setSortBy] = useState("id");
  const [sortDir, setSortDir] = useState("asc");
  const [modalOpen, setModalOpen] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState(null);
  const [backdate, setBackdate] = useState({ enabled: false, outletIds: null, outlets: [], updated_by: null, updated_at: null, logs: [], loading: true, saving: false });
  // Draft pilihan outlet: null = semua outlet, array = outlet tertentu (disimpan lewat tombol Simpan)
  const [outletDraft, setOutletDraft] = useState(null);
  const [showBackdateLog, setShowBackdateLog] = useState(false);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadSettings = async () => {
    try {
      const res = await api("/waschen/payment-methods/settings");
      setBackdate((p) => ({
        ...p,
        enabled: Number(res.data?.allow_backdate_payment) === 1,
        outletIds: Array.isArray(res.data?.outlet_ids) ? res.data.outlet_ids : null,
        outlets: res.data?.outlets || [],
        updated_by: res.data?.updated_by || null,
        updated_at: res.data?.updated_at || null,
        logs: res.data?.logs || [],
        loading: false,
      }));
    } catch (err) {
      setBackdate((p) => ({ ...p, loading: false }));
      showToast(err.message, "error");
    }
  };

  useEffect(() => { setOutletDraft(backdate.outletIds); }, [backdate.outletIds]);

  const outletName = (id) => backdate.outlets.find((o) => Number(o.id) === Number(id))?.name || `Outlet #${id}`;
  const outletScopeLabel = (ids) => (Array.isArray(ids) ? ids.map(outletName).join(", ") : "Semua outlet");
  const outletDirty = JSON.stringify(outletDraft) !== JSON.stringify(backdate.outletIds);

  const toggleOutlet = (id) => {
    setOutletDraft((cur) => {
      const list = Array.isArray(cur) ? cur : [];
      const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      return next.sort((a, b) => a - b);
    });
  };

  const saveOutlets = async () => {
    if (Array.isArray(outletDraft) && !outletDraft.length) {
      showToast("Pilih minimal satu outlet, atau pilih Semua Outlet", "error");
      return;
    }
    setBackdate((p) => ({ ...p, saving: true }));
    try {
      const res = await api("/waschen/payment-methods/settings", {
        method: "PUT",
        body: JSON.stringify({ allow_backdate_payment: backdate.enabled ? 1 : 0, outlet_ids: outletDraft }),
      });
      showToast(res.message || "Outlet bayar backdate disimpan");
      await loadSettings();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setBackdate((p) => ({ ...p, saving: false }));
    }
  };

  const toggleBackdate = async () => {
    const next = !backdate.enabled;
    setBackdate((p) => ({ ...p, saving: true }));
    try {
      const res = await api("/waschen/payment-methods/settings", {
        method: "PUT",
        body: JSON.stringify({ allow_backdate_payment: next ? 1 : 0 }),
      });
      showToast(res.message || (next ? "Bayar backdate diaktifkan" : "Bayar backdate dinonaktifkan"));
      await loadSettings();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setBackdate((p) => ({ ...p, saving: false }));
    }
  };

  useEffect(() => { loadSettings(); }, []);

  const loadData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const query = new URLSearchParams();
      if (search) query.set("search", search);
      if (filterActive) query.set("isActive", filterActive);
      if (sortBy) query.set("sortBy", sortBy);
      if (sortDir) query.set("sortDir", sortDir);
      const res = await api(`/waschen/payment-methods?${query.toString()}`);
      setData(res.data || []);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useLiveRefresh(() => loadData(true));
  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, filterActive, sortBy, sortDir]);

  const handleSort = (col) => {
    if (sortBy === col) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortBy(col); setSortDir("asc"); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.code.trim() || !formData.name.trim() || !formData.label.trim()) {
      setFormError("Kode, Nama, dan Label wajib diisi");
      return;
    }
    setSubmitting(true);
    setFormError("");
    try {
      const payload = { ...formData, requires_member_balance: Number(formData.requires_member_balance) };
      if (formData.id) {
        await api(`/waschen/payment-methods/${formData.id}`, { method: "PUT", body: JSON.stringify(payload) });
        showToast("Metode pembayaran berhasil diperbarui");
      } else {
        await api("/waschen/payment-methods", { method: "POST", body: JSON.stringify(payload) });
        showToast("Metode pembayaran berhasil ditambahkan");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api(`/waschen/payment-methods/${deleteTarget.id}`, { method: "DELETE" });
      showToast("Metode pembayaran berhasil dihapus");
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setDeleting(false);
    }
  };

  const stats = useMemo(() => ({
    total: data.length,
    active: data.filter((d) => Number(d.is_active) === 1).length,
    memberBalance: data.filter((d) => Number(d.requires_member_balance) === 1).length,
  }), [data]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 2xl:px-12 space-y-6 max-w-[1920px] mx-auto">
      {toast && (
        <div className={cn("fixed top-5 right-5 z-50 flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white shadow-xl", toast.type === "error" ? "bg-rose-600" : "bg-emerald-600")}>
          {toast.type === "error" ? <HiOutlineExclamationTriangle className="h-4 w-4" /> : <HiOutlineCheckCircle className="h-4 w-4" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Hero Header */}
      <PageHero>

            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Metode Pembayaran</h1>
              <p className="mt-3 text-sm leading-6 text-white/75 sm:text-base">
                Kelola pilihan cara bayar di kasir
              </p>
            </div>
            <button
              type="button"
              onClick={() => { setFormData(EMPTY_FORM); setFormError(""); setModalOpen(true); }}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-[#5f1340] shadow-md shadow-black/10 transition hover:bg-pink-50 active:scale-95"
            >
              <HiOutlinePlus className="h-4 w-4" /><span>Tambah Metode</span>
            </button>
          
        
      </PageHero>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Total Metode", value: stats.total, icon: HiOutlineBanknotes, color: "purple" },
          { label: "Aktif", value: stats.active, icon: HiOutlineCheckCircle, color: "emerald" },
          { label: "Butuh Saldo Member", value: stats.memberBalance, icon: HiOutlineExclamationTriangle, color: "amber" },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{s.label}</p>
              <p className={cn("text-2xl font-bold mt-0.5", s.color === "emerald" ? "text-emerald-600" : "text-slate-800")}>{s.value}</p>
            </div>
            <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl", s.color === "emerald" ? "bg-emerald-50 text-emerald-600" : s.color === "amber" ? "bg-amber-50 text-amber-600" : "bg-purple-50 text-purple-600")}>
              <s.icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Setelan Bayar Backdate (berlaku di semua modal pelunasan POS) */}
      <div className={cn(
        "rounded-2xl border bg-white p-4 sm:p-5 shadow-sm flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between transition-colors",
        backdate.enabled ? "border-amber-300 bg-amber-50/40" : "border-slate-200",
      )}>
        <div className="flex items-start gap-3 min-w-0">
          <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", backdate.enabled ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-500")}>
            <HiOutlineCalendarDays className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-800">Bayar Backdate</h2>
              <span className={cn(
                "rounded-full border px-2 py-0.5 text-[10px] font-bold",
                backdate.enabled ? "border-amber-300 bg-amber-100 text-amber-800" : "border-slate-200 bg-slate-100 text-slate-500",
              )}>
                {backdate.loading ? "Memuat..." : backdate.enabled ? "Aktif" : "Nonaktif"}
              </span>
            </div>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Bila aktif, kasir di My Waschen POS bisa memilih <b>tanggal bayar</b> di semua modal pelunasan
              (Update Pembayaran & Gabung Bayar Nota). Tanggal tidak boleh di masa depan atau sebelum tanggal nota.
              Revenue dan setoran tunai tercatat di tanggal bayar yang dipilih. Bisa dibatasi hanya untuk outlet
              tertentu (dilihat dari outlet pemilik nota).
            </p>
            {backdate.updated_at && (
              <p className="mt-1 text-[11px] text-slate-400">
                Terakhir diubah {new Date(backdate.updated_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
                {backdate.updated_by ? ` oleh ${backdate.updated_by}` : ""}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={backdate.enabled}
          aria-label="Aktifkan bayar backdate"
          disabled={backdate.loading || backdate.saving}
          onClick={toggleBackdate}
          className="inline-flex shrink-0 items-center gap-3 self-start rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 sm:self-auto"
        >
          <span className={cn("relative inline-flex h-6 w-11 items-center rounded-full transition-colors", backdate.enabled ? "bg-amber-500" : "bg-slate-300")}>
            <span className={cn("inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform", backdate.enabled ? "translate-x-5" : "translate-x-0.5")} />
          </span>
          {backdate.saving ? "Menyimpan..." : backdate.enabled ? "Nonaktifkan" : "Aktifkan"}
        </button>
      </div>

      {/* Outlet yang boleh bayar backdate (hanya saat aktif) */}
      {backdate.enabled && !backdate.loading && (
        <div className="-mt-3 rounded-2xl border border-amber-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold text-slate-700">Outlet yang boleh bayar backdate</p>
              <p className="mt-0.5 text-[11px] text-slate-400">Outlet yang tidak dipilih hanya bisa bayar dengan tanggal hari ini.</p>
            </div>
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setOutletDraft(null)}
                className={cn("rounded-lg px-3 py-1.5 transition", outletDraft === null ? "bg-white text-amber-800 shadow-sm" : "text-slate-500 hover:text-slate-700")}
              >
                Semua Outlet
              </button>
              <button
                type="button"
                onClick={() => setOutletDraft((cur) => (Array.isArray(cur) ? cur : []))}
                className={cn("rounded-lg px-3 py-1.5 transition", Array.isArray(outletDraft) ? "bg-white text-amber-800 shadow-sm" : "text-slate-500 hover:text-slate-700")}
              >
                Outlet Tertentu
              </button>
            </div>
          </div>
          {Array.isArray(outletDraft) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {backdate.outlets.map((o) => {
                const id = Number(o.id);
                const on = outletDraft.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleOutlet(id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition",
                      on ? "border-amber-400 bg-amber-50 text-amber-800" : "border-slate-200 bg-white text-slate-500 hover:border-slate-300",
                    )}
                  >
                    <span className={cn("flex h-4 w-4 items-center justify-center rounded border text-[10px]", on ? "border-amber-500 bg-amber-500 text-white" : "border-slate-300")}>
                      {on ? "✓" : ""}
                    </span>
                    {o.name}
                  </button>
                );
              })}
            </div>
          )}
          {outletDirty && (
            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setOutletDraft(backdate.outletIds)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={backdate.saving}
                onClick={saveOutlets}
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-amber-600 disabled:opacity-60"
              >
                {backdate.saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Log aktif / nonaktif Bayar Backdate */}
      <div className="-mt-3 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => setShowBackdateLog((v) => !v)}
          className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-semibold text-slate-600 hover:bg-slate-50"
        >
          <span className="inline-flex items-center gap-2">
            <HiOutlineClock className="h-4 w-4 text-slate-400" />
            Log Bayar Backdate
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">{backdate.logs.length}</span>
          </span>
          {showBackdateLog ? <HiOutlineChevronUp className="h-4 w-4" /> : <HiOutlineChevronDown className="h-4 w-4" />}
        </button>
        {showBackdateLog && (
          backdate.logs.length === 0 ? (
            <p className="border-t border-slate-100 px-4 py-6 text-center text-xs text-slate-400">Belum ada riwayat perubahan</p>
          ) : (
            <div className="max-h-72 overflow-auto border-t border-slate-100">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Waktu</th>
                    <th className="px-4 py-2.5 font-semibold">Aksi</th>
                    <th className="px-4 py-2.5 font-semibold">Outlet</th>
                    <th className="px-4 py-2.5 font-semibold">Oleh</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {backdate.logs.map((l) => {
                    const on = Number(l.is_active) === 1;
                    const t = new Date(l.changed_at);
                    return (
                      <tr key={l.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-2.5 whitespace-nowrap text-slate-700">
                          <span className="font-semibold">{t.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}</span>
                          <span className="ml-1.5 font-mono tabular-nums text-slate-500">{t.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold",
                            on ? "border-amber-300 bg-amber-50 text-amber-800" : "border-slate-200 bg-slate-100 text-slate-600")}>
                            {on ? "Diaktifkan" : "Dinonaktifkan"}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{on ? outletScopeLabel(l.outlet_ids) : "—"}</td>
                        <td className="px-4 py-2.5 font-semibold text-slate-700">{l.changed_by || "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-100 p-4 bg-slate-50/50 flex flex-col sm:flex-row gap-3">
          <div className="relative w-full sm:w-72">
            <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input type="text" placeholder="Cari kode, nama, label..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs outline-none focus:border-[#5f1340] focus:ring-1 focus:ring-[#5f1340]" />
          </div>
          <select value={filterActive} onChange={(e) => setFilterActive(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#5f1340] text-slate-600">
            <option value="">Semua Status</option>
            <option value="1">Aktif</option>
            <option value="0">Nonaktif</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold uppercase tracking-wider w-12 text-center">No</th>
                <SortTh col="code" label="Kode" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
                <SortTh col="group" label="Grup" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
                <SortTh col="name" label="Nama" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
                <SortTh col="label" label="Label Tampilan" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
                <th className="px-4 py-3 font-semibold uppercase tracking-wider text-center">Saldo Member</th>
                <th className="px-4 py-3 font-semibold uppercase tracking-wider text-center">Status</th>
                <th className="px-4 py-3 font-semibold uppercase tracking-wider text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse"><td colSpan={8} className="px-4 py-4"><div className="h-3.5 rounded bg-slate-200 w-full" /></td></tr>
                ))
              ) : data.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-slate-400">Tidak ada data metode pembayaran</td></tr>
              ) : (
                data.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3.5 text-center text-slate-400 font-medium tabular-nums">{idx + 1}</td>
                    <td className="px-4 py-3.5 font-bold font-mono text-[#5f1340]">{item.code}</td>
                    <td className="px-4 py-3.5 text-slate-600">{item.group || "—"}</td>
                    <td className="px-4 py-3.5 font-semibold text-slate-800">{item.name}</td>
                    <td className="px-4 py-3.5 text-slate-600">{item.label}</td>
                    <td className="px-4 py-3.5 text-center">
                      {Number(item.requires_member_balance) === 1 ? (
                        <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-700">Ya</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-center"><StatusBadge isActive={item.is_active} /></td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => { setFormData({ id: item.id, code: item.code || "", name: item.name || "", label: item.label || "", group: item.group || "Tunai", requires_member_balance: Number(item.requires_member_balance), is_active: Number(item.is_active) }); setFormError(""); setModalOpen(true); }}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700 transition">
                          <HiOutlinePencilSquare className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => setDeleteTarget(item)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 transition">
                          <HiOutlineTrash className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50/50">
              <h3 className="font-bold text-slate-800 text-sm">{formData.id ? "Edit Metode Pembayaran" : "Tambah Metode Pembayaran"}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"><HiOutlineXMark className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-700 flex items-center gap-2">
                  <HiOutlineExclamationTriangle className="h-4 w-4 shrink-0" /><span>{formError}</span>
                </div>
              )}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kode *</label>
                <input type="text" value={formData.code} onChange={(e) => setFormData((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#5f1340] font-mono uppercase" required />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama *</label>
                <input type="text" value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#5f1340]" required />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Label Tampilan *</label>
                <input type="text" value={formData.label} onChange={(e) => setFormData((p) => ({ ...p, label: e.target.value }))}
                  placeholder="Teks yang muncul di POS" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#5f1340]" required />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Grup</label>
                <input type="text" value={formData.group} onChange={(e) => setFormData((p) => ({ ...p, group: e.target.value }))}
                  placeholder="Tunai / EDC BCA / Transfer Bank" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#5f1340]" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status</label>
                <select value={formData.is_active} onChange={(e) => setFormData((p) => ({ ...p, is_active: Number(e.target.value) }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#5f1340]">
                  <option value={1}>Aktif</option><option value={0}>Nonaktif</option>
                </select>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={Number(formData.requires_member_balance) === 1}
                  onChange={(e) => setFormData((p) => ({ ...p, requires_member_balance: e.target.checked ? 1 : 0 }))}
                  className="rounded border-slate-300 text-[#5f1340] focus:ring-[#5f1340]" />
                <span className="font-semibold text-slate-700">Membutuhkan saldo deposit member</span>
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Batal</button>
                <button type="submit" disabled={submitting} className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#5f1340] to-[#4a0d31] px-4 py-2 text-xs font-semibold text-white shadow-md disabled:opacity-50">
                  {submitting && <HiOutlineArrowPath className="h-3.5 w-3.5 animate-spin" />}
                  <span>{submitting ? "Menyimpan..." : "Simpan"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>, document.body)}

      {deleteTarget && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl p-5 border border-slate-200 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50"><HiOutlineExclamationTriangle className="h-6 w-6" /></div>
              <h3 className="font-bold text-slate-800 text-sm">Hapus Metode Pembayaran?</h3>
            </div>
            <p className="text-xs text-slate-600">Hapus <strong>{deleteTarget.name}</strong> ({deleteTarget.code})? Tindakan ini tidak dapat dibatalkan.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Batal</button>
              <button type="button" disabled={deleting} onClick={handleDelete} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
                {deleting && <HiOutlineArrowPath className="h-3.5 w-3.5 animate-spin" />}<span>{deleting ? "Hapus..." : "Ya, Hapus"}</span>
              </button>
            </div>
          </div>
        </div>, document.body)}
    </div>
  );
}
