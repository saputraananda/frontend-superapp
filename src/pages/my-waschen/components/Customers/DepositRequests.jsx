import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  HiOutlineCheckCircle,
  HiOutlineXCircle,
  HiOutlineMagnifyingGlass,
  HiOutlineArrowPath,
  HiOutlineXMark,
  HiOutlineDocumentText,
} from "react-icons/hi2";
import { api, apiUpload } from "../../../../lib/api";
import { fmtEmployeeName } from "../../utils/hrisUtils";

const cn = (...c) => c.filter(Boolean).join(" ");
const fmtIDR = (v) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(v) || 0);
const fmtDate = (v) => {
  if (!v) return "—";
  const d = new Date(String(v).replace(" ", "T"));
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};
const INPUT = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#5f1340]/40";
const STATUS_BADGE = {
  Pengajuan: "border-amber-200 bg-amber-50 text-amber-700",
  Disetujui: "border-emerald-200 bg-emerald-50 text-emerald-700",
  Ditolak: "border-rose-200 bg-rose-50 text-rose-700",
};
const STATUS_TABS = ["Semua", "Pengajuan", "Disetujui", "Ditolak"];

/** Cari nota referensi (multi) — nomor, nama & alamat customer. */
function NotaRefPicker({ value, onChange }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  useEffect(() => {
    if (q.trim().length < 3) { setResults([]); return undefined; }
    const t = setTimeout(() => {
      api(`/waschen/deposit-requests/nota-search?q=${encodeURIComponent(q.trim())}`).then((r) => setResults(r.data || [])).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="space-y-1.5">
      {value.map((r) => (
        <div key={r.order_no} className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
          <div className="min-w-0">
            <p className="font-mono text-xs font-bold text-[#5f1340]">{r.order_no}</p>
            <p className="truncate text-[11px] text-slate-500">{r.customer_name || "—"} · {r.customer_address || "—"}</p>
          </div>
          <button type="button" onClick={() => onChange(value.filter((x) => x.order_no !== r.order_no))} className="text-slate-400 hover:text-rose-600"><HiOutlineXMark className="h-4 w-4" /></button>
        </div>
      ))}
      <div className="relative">
        <HiOutlineDocumentText className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari no nota / nama / no HP (opsional)" className={cn(INPUT, "pl-9")} />
        {results.length > 0 && (
          <ul className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
            {results.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => { if (!value.some((x) => x.order_no === n.order_no)) onChange([...value, n]); setQ(""); setResults([]); }} className="w-full px-3 py-2 text-left hover:bg-slate-50">
                  <span className="block font-mono text-xs font-bold text-[#5f1340]">{n.order_no}</span>
                  <span className="block text-[11px] text-slate-500">{n.customer_name || "—"} · {n.customer_address || "—"}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Buat deposit langsung (admin) → saldo langsung bertambah. Dipakai juga di halaman Data Membership. */
export function CreateModal({ open, onClose, onDone, packages, showToast }) {
  const [custQ, setCustQ] = useState("");
  const [custResults, setCustResults] = useState([]);
  const [customer, setCustomer] = useState(null);
  const [packageId, setPackageId] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [refs, setRefs] = useState([]);
  const [saving, setSaving] = useState(false);
  // Deposit berbayar: metode bayar + bukti wajib, saldo langsung masuk (diproses server POS)
  const [methods, setMethods] = useState([]);
  const [method, setMethod] = useState("");
  const [proof, setProof] = useState(null);

  useEffect(() => {
    if (!open) return;
    setCustQ(""); setCustomer(null); setAmount(""); setReason(""); setRefs([]); setMethod(""); setProof(null);
    setPackageId(packages[0] ? String(packages[0].id) : "");
    api("/waschen/memberships/payment-methods").then((r) => setMethods(r.data || [])).catch(() => setMethods([]));
  }, [open, packages]);

  useEffect(() => {
    if (customer || custQ.trim().length < 2) { setCustResults([]); return undefined; }
    const t = setTimeout(() => {
      api(`/waschen/customers?search=${encodeURIComponent(custQ.trim())}&limit=8`).then((r) => setCustResults(r.data || [])).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [custQ, customer]);

  if (!open) return null;
  const amountNum = Number(String(amount).replace(/\D/g, "")) || 0;
  const pkg = packages.find((p) => String(p.id) === String(packageId));
  const isPaid = Number(pkg?.is_paid_deposit) === 1;
  const groups = methods.reduce((m, x) => { (m[x.group] ||= []).push(x); return m; }, {});

  const save = async () => {
    if (!customer) return showToast("error", "Pilih customer dulu");
    if (!packageId) return showToast("error", "Belum ada paket deposit aktif");
    if (amountNum <= 0) return showToast("error", "Nominal wajib > 0");
    if (isPaid) {
      if (!method) return showToast("error", "Pilih metode bayar");
      if (!proof) return showToast("error", "Bukti bayar wajib dilampirkan");
      setSaving(true);
      try {
        const fd = new FormData();
        fd.append("customerId", String(customer.id));
        fd.append("packageId", String(packageId));
        if (customer.preferred_outlet_id) fd.append("outletId", String(customer.preferred_outlet_id));
        fd.append("amount", String(amountNum));
        fd.append("paymentMethod", method);
        if (reason.trim()) fd.append("notes", reason.trim());
        fd.append("proof", proof);
        const res = await apiUpload("/waschen/deposit-requests/paid", { method: "POST", body: fd });
        showToast("success", res.message || "Deposit masuk ke saldo customer");
        onDone();
      } catch (err) {
        showToast("error", err.message || "Gagal menyimpan deposit");
      } finally {
        setSaving(false);
      }
      return;
    }
    if (!reason.trim()) return showToast("error", "Alasan wajib diisi");
    setSaving(true);
    try {
      const res = await api("/waschen/deposit-requests", {
        method: "POST",
        body: JSON.stringify({ customerId: customer.id, packageId: Number(packageId), amount: amountNum, reason: reason.trim(), refTransactions: refs.map((r) => ({ id: r.id, order_no: r.order_no })) }),
      });
      showToast("success", res.message || "Deposit masuk ke saldo customer");
      onDone();
    } catch (err) {
      showToast("error", err.message || "Gagal membuat deposit");
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4" onClick={() => !saving && onClose()}>
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Buat Deposit Langsung</h3>
            <p className="text-[11px] text-slate-500">Dibuat admin → langsung disetujui, saldo customer langsung bertambah.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><HiOutlineXMark className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Customer *</p>
            {customer ? (
              <div className="flex items-start justify-between gap-2 rounded-xl border border-[#5f1340]/20 bg-[#5f1340]/[0.03] px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-800">{customer.name}</p>
                  <p className="text-[11px] text-slate-500">{customer.phone || "—"} · Saldo {fmtIDR(customer.deposit_balance)}</p>
                </div>
                <button type="button" onClick={() => { setCustomer(null); setCustQ(""); }} className="text-[11px] font-bold text-[#5f1340]">Ganti</button>
              </div>
            ) : (
              <div className="relative">
                <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input value={custQ} onChange={(e) => setCustQ(e.target.value)} placeholder="Cari nama / no HP" className={cn(INPUT, "pl-9")} />
                {custResults.length > 0 && (
                  <ul className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                    {custResults.map((c) => (
                      <li key={c.id}>
                        <button type="button" onClick={() => { setCustomer(c); setCustResults([]); }} className="w-full px-3 py-2 text-left hover:bg-slate-50">
                          <span className="block text-xs font-bold text-slate-800">{c.name}</span>
                          <span className="block text-[11px] text-slate-500">{c.phone || "—"} · {c.full_address || c.address || "—"}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Kategori *</p>
              <select value={packageId} onChange={(e) => setPackageId(e.target.value)} className={INPUT}>
                {!packages.length && <option value="">Belum ada paket deposit</option>}
                {packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Nominal *</p>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">Rp</span>
                <input inputMode="numeric" value={amountNum ? amountNum.toLocaleString("id-ID") : ""} onChange={(e) => setAmount(e.target.value)} placeholder="0" className={cn(INPUT, "pl-9 font-bold tabular-nums")} />
              </div>
            </div>
          </div>
          {isPaid && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Metode bayar *</p>
                <select value={method} onChange={(e) => setMethod(e.target.value)} className={INPUT}>
                  <option value="">Pilih metode</option>
                  {Object.entries(groups).map(([g, list]) => (
                    <optgroup key={g} label={g}>
                      {list.map((m) => {
                        const v = m.name === g ? m.name : `${m.name} (${g})`;
                        return <option key={m.id} value={v}>{m.label || m.name}</option>;
                      })}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div>
                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Bukti bayar *</p>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                  <span className="truncate">{proof ? proof.name : "Pilih foto / PDF"}</span>
                  <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => setProof(e.target.files?.[0] || null)} />
                </label>
              </div>
            </div>
          )}
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{isPaid ? "Catatan (opsional)" : "Alasan *"}</p>
            <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={2000} className={cn(INPUT, "resize-none")} placeholder={isPaid ? "Contoh: titip deposit untuk cuci bulanan" : "Contoh: kompensasi baju rusak"} />
          </div>
          {!isPaid && (
            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Nota referensi (opsional)</p>
              <NotaRefPicker value={refs} onChange={setRefs} />
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 px-5 py-3">
          <button type="button" disabled={saving} onClick={onClose} className="rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-600 disabled:opacity-50">Batal</button>
          <button type="button" disabled={saving} onClick={save} className="rounded-xl bg-[#5f1340] py-2.5 text-xs font-bold text-white hover:bg-[#4d0f33] disabled:opacity-50">
            {saving ? "Menyimpan..." : `Masukkan Saldo${amountNum ? ` ${fmtIDR(amountNum)}` : ""}`}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/** Daftar pengajuan deposit (dari POS / admin) + Setujui / Tolak. Dipakai sebagai tab di Data Deposit. */
export function RequestsPanel({ showToast, onChanged, reloadKey = 0 }) {
  const [rows, setRows] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("Semua");
  const [search, setSearch] = useState("");
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [approveTarget, setApproveTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (status !== "Semua") q.set("status", status);
      if (search.trim()) q.set("search", search.trim());
      const res = await api(`/waschen/deposit-requests?${q}`);
      setRows(res.data || []);
      setPendingCount(res.pendingCount || 0);
    } catch (err) {
      showToast("error", err.message || "Gagal memuat pengajuan deposit");
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load, reloadKey]);

  const doApprove = async () => {
    if (!approveTarget) return;
    setBusy(true);
    try {
      const res = await api(`/waschen/deposit-requests/${approveTarget.id}/approve`, { method: "PATCH" });
      showToast("success", res.message || "Disetujui");
      setApproveTarget(null);
      load();
      onChanged?.();
    } catch (err) {
      showToast("error", err.message || "Gagal menyetujui");
    } finally {
      setBusy(false);
    }
  };

  const doReject = async () => {
    if (!rejectTarget || !rejectReason.trim()) return;
    setBusy(true);
    try {
      const res = await api(`/waschen/deposit-requests/${rejectTarget.id}/reject`, { method: "PATCH", body: JSON.stringify({ reason: rejectReason.trim() }) });
      showToast("success", res.message || "Ditolak");
      setRejectTarget(null);
      setRejectReason("");
      load();
      onChanged?.();
    } catch (err) {
      showToast("error", err.message || "Gagal menolak");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1.5 overflow-x-auto">
            {STATUS_TABS.map((s) => (
              <button key={s} type="button" onClick={() => setStatus(s)} className={cn("shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold", status === s ? "bg-[#5f1340] text-white" : "border border-slate-200 text-slate-600 hover:bg-slate-50")}>
                {s}{s === "Pengajuan" && pendingCount ? ` (${pendingCount})` : ""}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div className="relative w-full sm:w-72">
              <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari customer / alasan" className={cn(INPUT, "pl-9")} />
            </div>
            <button type="button" onClick={load} className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50" title="Muat ulang"><HiOutlineArrowPath className={cn("h-4 w-4", loading && "animate-spin")} /></button>
          </div>
        </div>

        {loading ? (
          <p className="py-12 text-center text-xs text-slate-400">Memuat...</p>
        ) : rows.length === 0 ? (
          <p className="py-14 text-center text-sm font-semibold text-slate-400">Belum ada pengajuan deposit</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-800">{r.customerName || "—"}</span>
                    <span className="text-[11px] text-slate-400">{r.customerPhone || ""}</span>
                    <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-bold", STATUS_BADGE[r.status])}>{r.status}</span>
                    <span className="rounded-full border border-cyan-200 bg-cyan-50 px-2 py-0.5 text-[10px] font-bold text-cyan-800">{r.category}</span>
                    <span className="text-[10px] font-semibold text-slate-400">{r.source === "SuperApp" ? "Dibuat admin" : "Dari POS"}</span>
                  </div>
                  <p className="text-xs text-slate-600">{r.reason}</p>
                  {r.refTransactions.length > 0 && <p className="break-all font-mono text-[11px] font-bold text-[#5f1340]">Nota: {r.refTransactions.map((x) => x.order_no).join(", ")}</p>}
                  <p className="text-[11px] text-slate-400">
                    {r.outletName || "—"} · Diajukan {fmtEmployeeName(r.requestedByName) || "—"} · {fmtDate(r.createdAt)}
                    {r.reviewedByName ? ` · ${r.status} oleh ${r.reviewedByName} ${fmtDate(r.reviewedAt)}` : ""}
                  </p>
                  {r.status === "Ditolak" && r.rejectedReason && <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700"><b>Alasan ditolak:</b> {r.rejectedReason}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-3 lg:flex-col lg:items-end">
                  <p className="text-base font-black tabular-nums text-emerald-700">+{fmtIDR(r.amount)}</p>
                  {r.status === "Pengajuan" && (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => { setRejectTarget(r); setRejectReason(""); }} className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"><HiOutlineXCircle className="h-4 w-4" /> Tolak</button>
                      <button type="button" onClick={() => setApproveTarget(r)} className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"><HiOutlineCheckCircle className="h-4 w-4" /> Setujui</button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>


      {approveTarget && createPortal(
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 p-4" onClick={() => !busy && setApproveTarget(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-sm font-bold text-slate-800">Setujui deposit?</h3>
            <p className="text-xs text-slate-500">Saldo <b>{approveTarget.customerName}</b> bertambah <b className="text-emerald-700">{fmtIDR(approveTarget.amount)}</b> ({approveTarget.category}). Saldo ini tidak bisa dicairkan.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={busy} onClick={() => setApproveTarget(null)} className="rounded-xl border border-slate-200 py-2 text-xs font-semibold disabled:opacity-50">Batal</button>
              <button type="button" disabled={busy} onClick={doApprove} className="rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white disabled:opacity-50">{busy ? "Memproses..." : "Setujui"}</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {rejectTarget && createPortal(
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 p-4" onClick={() => !busy && setRejectTarget(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-sm font-bold text-slate-800">Tolak pengajuan deposit?</h3>
            <p className="text-xs text-slate-500">{rejectTarget.customerName} · {rejectTarget.category} · {fmtIDR(rejectTarget.amount)}. Saldo tidak berubah.</p>
            <textarea rows={3} autoFocus value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Alasan penolakan *" className={cn(INPUT, "resize-none")} />
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={busy} onClick={() => setRejectTarget(null)} className="rounded-xl border border-slate-200 py-2 text-xs font-semibold disabled:opacity-50">Batal</button>
              <button type="button" disabled={busy || !rejectReason.trim()} onClick={doReject} className="rounded-xl bg-rose-600 py-2 text-xs font-bold text-white disabled:opacity-50">{busy ? "Memproses..." : "Tolak"}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
