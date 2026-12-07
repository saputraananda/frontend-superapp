import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { HiOutlineXMark, HiOutlineMagnifyingGlass, HiOutlinePaperClip } from "react-icons/hi2";
import { api, apiUpload } from "../../../../lib/api";

const cn = (...c) => c.filter(Boolean).join(" ");
const fmtIDR = (v) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(v) || 0);
const INPUT = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#5f1340]/40";
const LABEL = "mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400";

function readLoggedInEmployee() {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "null");
    return user?.employee?.employee_id ? user.employee : null;
  } catch {
    return null;
  }
}

/**
 * Tambah / top up member dari Alora SuperApp — sama seperti Aktivasi Member di POS
 * (diproses server POS: bonus saldo, tier tertinggi dipertahankan, kelebihan bayar, bukti wajib).
 */
export default function AddMemberModal({ open, onClose, onDone, outlets = [], showToast }) {
  const [custQ, setCustQ] = useState("");
  const [custResults, setCustResults] = useState([]);
  const [customer, setCustomer] = useState(null);
  const [outletId, setOutletId] = useState("");
  const [packages, setPackages] = useState([]);
  const [packageId, setPackageId] = useState("");
  const [methods, setMethods] = useState([]);
  const [method, setMethod] = useState("");
  const [paid, setPaid] = useState("");
  const [overpay, setOverpay] = useState("change");
  const [proof, setProof] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCustQ(""); setCustomer(null); setProof(null); setOverpay("change"); setMethod("");
    api("/waschen/memberships/payment-methods").then((r) => setMethods(r.data || [])).catch(() => setMethods([]));
  }, [open]);

  // Paket member (bukan Deposit) yang berlaku di outlet terpilih
  useEffect(() => {
    if (!open) return;
    const q = outletId ? `?outletId=${outletId}&isActive=1` : "?outletId=all&isActive=1";
    api(`/waschen/membership-packages${q}`)
      .then((r) => {
        const list = (r.data || []).filter((p) => p.package_kind !== "Deposit");
        setPackages(list);
        setPackageId(list[0] ? String(list[0].id) : "");
      })
      .catch(() => setPackages([]));
  }, [open, outletId]);

  useEffect(() => {
    if (customer || custQ.trim().length < 2) { setCustResults([]); return undefined; }
    const t = setTimeout(() => {
      api(`/waschen/customers?search=${encodeURIComponent(custQ.trim())}&limit=8`).then((r) => setCustResults(r.data || [])).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [custQ, customer]);

  const pkg = useMemo(() => packages.find((p) => String(p.id) === String(packageId)), [packages, packageId]);
  const price = Number(pkg?.top_up_amount) || 0;
  useEffect(() => { setPaid(price ? String(price) : ""); }, [price]);
  const paidNum = Number(String(paid).replace(/\D/g, "")) || 0;
  const excess = Math.max(0, paidNum - price);

  if (!open) return null;

  const save = async () => {
    if (!customer) return showToast("error", "Pilih customer dulu");
    if (!outletId) return showToast("error", "Pilih outlet");
    if (!pkg) return showToast("error", "Pilih paket member");
    if (!method) return showToast("error", "Pilih metode bayar");
    if (paidNum < price) return showToast("error", `Nominal bayar minimal ${fmtIDR(price)}`);
    if (!proof) return showToast("error", "Bukti bayar wajib dilampirkan");
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("customerId", String(customer.id));
      fd.append("packageId", String(pkg.id));
      fd.append("outletId", String(outletId));
      fd.append("paymentMethod", method);
      fd.append("paidAmount", String(paidNum));
      fd.append("overpaymentAction", excess > 0 ? overpay : "change");
      const emp = readLoggedInEmployee();
      if (emp?.employee_id) fd.append("cashierEmployeeId", String(emp.employee_id));
      fd.append("proof", proof);
      const res = await apiUpload("/waschen/memberships/activate", { method: "POST", body: fd });
      showToast("success", res.message || "Member berhasil diaktifkan");
      onDone();
    } catch (err) {
      showToast("error", err.message || "Gagal mengaktifkan member");
    } finally {
      setSaving(false);
    }
  };

  const groups = methods.reduce((m, x) => { (m[x.group] ||= []).push(x); return m; }, {});

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4" onClick={() => !saving && onClose()}>
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl sm:rounded-3xl">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Tambah Member</h3>
            <p className="text-[11px] text-slate-500">Sama seperti Aktivasi Member di POS — saldo + bonus langsung masuk.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><HiOutlineXMark className="h-5 w-5" /></button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div>
            <span className={LABEL}>Customer *</span>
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
                        <button type="button" onClick={() => { setCustomer(c); setCustResults([]); if (!outletId && c.preferred_outlet_id) setOutletId(String(c.preferred_outlet_id)); }} className="w-full px-3 py-2 text-left hover:bg-slate-50">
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <span className={LABEL}>Outlet *</span>
              <select value={outletId} onChange={(e) => setOutletId(e.target.value)} className={INPUT}>
                <option value="">Pilih outlet</option>
                {outlets.map((o) => <option key={o.id} value={o.id}>{o.full_name || o.name}</option>)}
              </select>
            </div>
            <div>
              <span className={LABEL}>Paket Member *</span>
              <select value={packageId} onChange={(e) => setPackageId(e.target.value)} className={INPUT} disabled={!packages.length}>
                {!packages.length && <option value="">Tidak ada paket</option>}
                {packages.map((p) => <option key={p.id} value={p.id}>{p.name} — {fmtIDR(p.top_up_amount)}</option>)}
              </select>
            </div>
          </div>
          {pkg && (
            <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
              Tier <b>{pkg.tier || "—"}</b> · berlaku {pkg.validity_days} hari{pkg.outlet_names?.length ? ` · khusus ${pkg.outlet_names.join(", ")} (tanpa bonus saldo)` : ""}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <span className={LABEL}>Metode Bayar *</span>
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
              <span className={LABEL}>Nominal Bayar *</span>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">Rp</span>
                <input inputMode="numeric" value={paidNum ? paidNum.toLocaleString("id-ID") : ""} onChange={(e) => setPaid(e.target.value)} className={cn(INPUT, "pl-9 font-bold tabular-nums")} />
              </div>
            </div>
          </div>
          {excess > 0 && (
            <div>
              <span className={LABEL}>Kelebihan bayar {fmtIDR(excess)}</span>
              <div className="grid grid-cols-3 gap-2">
                {[["change", "Kembalian"], ["deposit", "Masuk saldo"], ["refund", "Refund"]].map(([v, l]) => (
                  <button key={v} type="button" onClick={() => setOverpay(v)} className={cn("rounded-xl border py-2 text-xs font-bold", overpay === v ? "border-[#5f1340] bg-[#5f1340]/5 text-[#5f1340]" : "border-slate-200 text-slate-600")}>{l}</button>
                ))}
              </div>
            </div>
          )}

          <div>
            <span className={LABEL}>Bukti Bayar * (foto / PDF, maks 5 MB)</span>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-3 text-xs font-semibold text-slate-600 hover:bg-slate-50">
              <HiOutlinePaperClip className="h-4 w-4" />
              <span className="truncate">{proof ? proof.name : "Pilih file bukti bayar"}</span>
              <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => setProof(e.target.files?.[0] || null)} />
            </label>
          </div>
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-slate-100 px-5 py-3">
          <button type="button" disabled={saving} onClick={onClose} className="rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-600 disabled:opacity-50">Batal</button>
          <button type="button" disabled={saving} onClick={save} className="rounded-xl bg-[#5f1340] py-2.5 text-xs font-bold text-white hover:bg-[#4d0f33] disabled:opacity-50">
            {saving ? "Memproses..." : `Aktifkan Member${pkg ? ` ${fmtIDR(paidNum)}` : ""}`}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
