import { useEffect, useMemo, useState } from "react";
import { api } from "../../../lib/api";
import { cn, toTitleCase, formatRupiahInput, stripRupiah, rupiah } from "../utils/format";
import ClassificationPicker from "./ClassificationPicker";
import PaidQtyField from "../../pengajuan-alora/components/PaidQtyField";
import MultiSelect from "./MultiSelectDropdown";

// Form edit di modal Detail Pengajuan IKM — dipakai Tim Finance / Admin Finance (dan GA sebelum Finance),
// sama seperti "Edit Data" / "Edit Barang" / "Edit Info" di Pengajuan Alora.

const LBL = "block text-[11px] font-semibold text-slate-500 uppercase mb-1";
const INP = "w-full rounded-lg border border-cyan-200 bg-white px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-cyan-200";
const BOX = "grid grid-cols-1 sm:grid-cols-2 gap-3 bg-cyan-50/20 border border-dashed border-cyan-200 rounded-xl p-3 text-sm";

// Tombol "Edit ..." / "Batal" di pojok kanan atas kartu
export function EditToggle({ open, label, onOpen, onClose }) {
    return (
        <div className="flex justify-end -mb-1">
            {open ? (
                <button onClick={onClose} className="text-xs text-slate-500 hover:text-slate-700 font-semibold hover:underline">Batal</button>
            ) : (
                <button onClick={onOpen} className="text-xs text-cyan-600 hover:text-cyan-700 font-semibold hover:underline">{label}</button>
            )}
        </div>
    );
}

function SaveRow({ busy, disabled, onSave }) {
    return (
        <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button onClick={onSave} disabled={busy || disabled}
                className="rounded-lg bg-cyan-600 px-3 py-1 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-50 transition">
                {busy ? "Menyimpan..." : "Simpan"}
            </button>
        </div>
    );
}

const RpInput = ({ value, onChange }) => (
    <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">Rp</span>
        <input className={cn(INP, "pl-8 tabular-nums")} inputMode="numeric" value={formatRupiahInput(value)}
            onChange={(e) => onChange(stripRupiah(e.target.value).replace(/^0+(?=\d)/, ""))} placeholder="0" />
    </div>
);

// ── Edit Data: pengaju, jabatan, rumah sakit ────────────────────────────────
export function EditDataForm({ d, meta, onSaved, onError }) {
    const [employees, setEmployees] = useState([]);
    const [search, setSearch] = useState("");
    const [busy, setBusy] = useState(false);
    const [f, setF] = useState({
        employee_id: String(d.employee_id || ""),
        position_id: String(d.position_id || ""),
        hospital_ids: (d.hospitals || []).map((h) => String(h.id)),
    });
    useEffect(() => {
        let alive = true;
        api("/pengajuan-ikm/employee-options").then((r) => { if (alive) setEmployees(r.data || []); }).catch(() => {});
        return () => { alive = false; };
    }, []);
    const q = search.trim().toLowerCase();
    const shown = useMemo(() => (q ? employees.filter((e) => e.full_name?.toLowerCase().includes(q)) : employees), [employees, q]);
    // Jabatan mengikuti perusahaan pengaju: IKM → posisi IKM, management Alora → posisi WAI
    const selEmp = employees.find((x) => String(x.employee_id) === String(f.employee_id));
    const posCode = Number(selEmp?.company_id) === 1 ? "WAI" : "IKM";
    const posOptions = (meta?.all_positions || meta?.positions || []).filter((p) => !p.company_code || p.company_code === posCode);
    const pickEmployee = (id) => {
        const e = employees.find((x) => String(x.employee_id) === id);
        const code = Number(e?.company_id) === 1 ? "WAI" : "IKM";
        const own = (meta?.all_positions || []).some((p) => p.company_code === code && String(p.position_id) === String(e?.position_id));
        setF((s) => ({ ...s, employee_id: id, position_id: own ? String(e.position_id) : "" }));
    };
    const save = async () => {
        setBusy(true);
        try {
            const r = await api(`/pengajuan-ikm/${d.pr_id}/edit-data`, { method: "PUT", body: JSON.stringify(f) });
            onSaved(r.message);
        } catch (e) { onError(e.message); } finally { setBusy(false); }
    };
    return (
        <div className={BOX}>
            <div className="sm:col-span-2">
                <label className={LBL}>Pengaju <span className="text-rose-500">*</span></label>
                <input className={cn(INP, "mb-1.5 text-xs")} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama karyawan..." />
                <select className={cn(INP, "text-xs")} value={f.employee_id} onChange={(e) => pickEmployee(e.target.value)} size={q ? 6 : undefined}>
                    <option value="">— Pilih —</option>
                    {shown.map((e) => (
                        <option key={e.employee_id} value={e.employee_id}>
                            {toTitleCase(e.full_name)}{e.position_name ? ` · ${e.position_name}` : ""}
                        </option>
                    ))}
                </select>
                <p className="text-[10px] text-slate-400 mt-0.5">Jabatan otomatis mengikuti karyawan yang dipilih, dan masih bisa diganti.</p>
            </div>
            <div>
                <label className={LBL}>Jabatan <span className="text-rose-500">*</span></label>
                <select className={cn(INP, "text-xs")} value={f.position_id} onChange={(e) => setF((s) => ({ ...s, position_id: e.target.value }))}>
                    <option value="">— Pilih —</option>
                    {posOptions.map((p) => <option key={p.position_id} value={p.position_id}>{p.position_name}</option>)}
                </select>
            </div>
            <div>
                <label className={LBL}>Rumah Sakit</label>
                <MultiSelect
                    options={(meta?.hospitals || []).map((h) => ({ value: String(h.id), label: h.hospital_name }))}
                    value={f.hospital_ids}
                    onChange={(v) => setF((s) => ({ ...s, hospital_ids: v }))}
                    placeholder="Internal IKM (tanpa rumah sakit)" />
            </div>
            <SaveRow busy={busy} disabled={!f.employee_id || !f.position_id} onSave={save} />
        </div>
    );
}

// ── Edit Barang ─────────────────────────────────────────────────────────────
export function EditItemForm({ d, meta, onSaved, onError }) {
    const reimb = d.type === "reimburse";
    const [busy, setBusy] = useState(false);
    const [f, setF] = useState({
        nama_barang: d.nama_barang || "",
        deskripsi: d.deskripsi || "",
        merk: d.merk || "",
        qty: d.qty != null ? String(Number(d.qty)) : "1",
        satuan_id: d.satuan_id ? String(d.satuan_id) : "",
        estimasi_harga: d.estimasi_harga != null ? String(Math.round(Number(d.estimasi_harga))) : "",
        alasan_pembelian: d.alasan_pembelian || "",
    });
    const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
    const save = async () => {
        setBusy(true);
        try {
            const r = await api(`/pengajuan-ikm/${d.pr_id}/edit-item`, { method: "PUT", body: JSON.stringify(f) });
            onSaved(r.message);
        } catch (e) { onError(e.message); } finally { setBusy(false); }
    };
    const okToSave = f.nama_barang.trim() && Number(f.estimasi_harga) > 0 && f.alasan_pembelian.trim() && (reimb || Number(f.qty) > 0);
    return (
        <div className={BOX}>
            <div className="sm:col-span-2">
                <label className={LBL}>{reimb ? "Keperluan" : "Nama Barang"} <span className="text-rose-500">*</span></label>
                <input className={INP} value={f.nama_barang} onChange={(e) => set("nama_barang", e.target.value)} />
            </div>
            <div className="sm:col-span-2">
                <label className={LBL}>Deskripsi</label>
                <textarea rows={2} className={INP} value={f.deskripsi} onChange={(e) => set("deskripsi", e.target.value)} />
            </div>
            {!reimb && (
                <>
                    <div>
                        <label className={LBL}>Merk</label>
                        <input className={INP} value={f.merk} onChange={(e) => set("merk", e.target.value)} />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label className={LBL}>Jumlah <span className="text-rose-500">*</span></label>
                            <input type="number" step="any" min="0" className={INP} value={f.qty} onChange={(e) => set("qty", e.target.value)} />
                        </div>
                        <div>
                            <label className={LBL}>Satuan</label>
                            <select className={INP} value={f.satuan_id} onChange={(e) => set("satuan_id", e.target.value)}>
                                <option value="">—</option>
                                {(meta?.satuan || []).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                            </select>
                        </div>
                    </div>
                </>
            )}
            <div>
                <label className={LBL}>{reimb ? "Nominal" : "Estimasi Harga Satuan"} <span className="text-rose-500">*</span></label>
                <RpInput value={f.estimasi_harga} onChange={(v) => set("estimasi_harga", v)} />
                {!reimb && Number(f.qty) > 1 && Number(f.estimasi_harga) > 0 && (
                    <p className="text-[10px] text-slate-500 mt-0.5">Total: {rupiah(Number(f.qty) * Number(f.estimasi_harga))}</p>
                )}
            </div>
            <div className="sm:col-span-2">
                <label className={LBL}>{reimb ? "Keterangan" : "Alasan Pembelian"} <span className="text-rose-500">*</span></label>
                <textarea rows={2} className={INP} value={f.alasan_pembelian} onChange={(e) => set("alasan_pembelian", e.target.value)} />
            </div>
            <SaveRow busy={busy} disabled={!okToSave} onSave={save} />
        </div>
    );
}

// ── Edit Info Pembayaran (setelah dibayar) ──────────────────────────────────
export function EditPaymentForm({ d, meta, onSaved, onError }) {
    const [busy, setBusy] = useState(false);
    const [nominal, setNominal] = useState(String(Math.round(Number(d.nominal_bayar || 0))));
    const [adminFee, setAdminFee] = useState(d.admin_fee ? String(Math.round(Number(d.admin_fee))) : "");
    const [classes, setClasses] = useState((d.classifications || []).map((c) => ({ id: c.classification_id, nominal: c.nominal != null ? String(Math.round(Number(c.nominal))) : "" })));
    const [custom, setCustom] = useState("");
    const [adding, setAdding] = useState(false);
    const [extra, setExtra] = useState([]);
    const reimb = d.type === "reimburse";
    const [paidQty, setPaidQty] = useState(String(Number(d.paid_qty ?? d.ga_qty ?? d.qty ?? 1)));
    const options = [...(meta?.classifications || []), ...extra.filter((x) => !(meta?.classifications || []).some((c) => c.id === x.id))]
        .filter((c) => Number(c.is_active))
        .sort((a, b) => a.classification_name.localeCompare(b.classification_name));

    const addCustom = async () => {
        const name = custom.trim();
        if (name.length < 2) return onError("Nama klasifikasi minimal 2 karakter");
        setAdding(true);
        try {
            const r = await api("/pengajuan-ikm/master-classification", { method: "POST", body: JSON.stringify({ classification_name: name }) });
            if (r?.data?.id) { setExtra((p) => [...p, r.data]); setClasses((c) => [...c, { id: r.data.id, nominal: "" }]); }
            setCustom("");
        } catch (e) { onError(e.message); } finally { setAdding(false); }
    };
    const save = async () => {
        setBusy(true);
        try {
            const r = await api(`/pengajuan-ikm/${d.pr_id}/edit-payment`, {
                method: "PUT",
                body: JSON.stringify({ ...(reimb ? {} : { paid_qty: paidQty }), nominal_bayar: nominal, admin_fee: adminFee, classifications: classes }),
            });
            onSaved(r.message);
        } catch (e) { onError(e.message); } finally { setBusy(false); }
    };
    return (
        <div className={BOX}>
            <div>
                <label className={LBL}>Nominal Bayar <span className="text-rose-500">*</span></label>
                {d.can_edit_payment_nominal ? (
                    <RpInput value={nominal} onChange={setNominal} />
                ) : (
                    <>
                        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-600">{rupiah(d.nominal_bayar)}</div>
                        <p className="text-[10px] text-slate-400 mt-0.5">Dibayar beberapa kali (cicilan), nominal tidak bisa diubah.</p>
                    </>
                )}
            </div>
            <div>
                <label className={LBL}>Biaya Admin (Opsional)</label>
                <RpInput value={adminFee} onChange={setAdminFee} />
            </div>
            {!reimb && (
                <PaidQtyField value={paidQty} onChange={setPaidQty} inputClassName="py-1.5"
                    requested={d.qty} approved={d.ga_qty} unit={d.satuan || ""} />
            )}
            <div className="sm:col-span-2">
                <label className={LBL}>Klasifikasi <span className="text-rose-500">*</span></label>
                <ClassificationPicker
                    options={options}
                    value={classes.map((c) => String(c.id))}
                    onChange={(ids) => setClasses((cur) => ids.map((id) => cur.find((c) => String(c.id) === id) || { id: Number(id), nominal: "" }))}
                    custom={custom}
                    onCustomChange={setCustom}
                    onAddCustom={addCustom}
                    adding={adding}
                    splits={Object.fromEntries(classes.map((c) => [String(c.id), formatRupiahInput(c.nominal)]))}
                    onSplitsChange={(sp) => setClasses((cur) => cur.map((c) => ({ ...c, nominal: stripRupiah(sp[String(c.id)] || "") })))}
                    totalNominal={Number(nominal) || 0} />
            </div>
            <SaveRow busy={busy} disabled={!classes.length || !(Number(nominal) > 0) || (!reimb && !(Number(paidQty) > 0))} onSave={save} />
        </div>
    );
}
