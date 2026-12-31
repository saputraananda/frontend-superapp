// Qty yang benar-benar dibeli — diisi Finance saat pembayaran (Pengajuan Alora & IKM).
// Boleh beda dari qty yang diajukan maupun yang disetujui GA.
const clean = (s) => String(s || "").replace(/[^\d.,]/g, "").replace(",", ".");
const fmt = (n) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(Number(n) || 0);

export default function PaidQtyField({ value, onChange, requested, approved, unit = "", inputClassName = "" }) {
    const ref = Number(approved) || Number(requested) || 0;
    const refLabel = Number(approved) ? "disetujui GA" : "diajukan";
    const n = Number(value) || 0;
    const diff = Math.round((n - ref) * 100) / 100;
    return (
        <div>
            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                Qty Dibeli <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
                <input inputMode="decimal" aria-label="Qty dibeli" value={value} placeholder="0"
                    onChange={(e) => onChange(clean(e.target.value))}
                    className={`w-full rounded-lg border border-cyan-200 bg-white px-3 text-sm tabular-nums outline-none focus:ring-2 focus:ring-cyan-200 ${unit ? "pr-20" : ""} ${inputClassName || "py-2"}`} />
                {unit && <span className="pointer-events-none absolute right-3 top-1/2 max-w-[64px] -translate-y-1/2 truncate text-xs font-semibold text-slate-400">{unit}</span>}
            </div>
            <p className="mt-0.5 text-[10px] text-slate-400">
                Diajukan {fmt(requested)}{Number(approved) ? ` · Disetujui GA ${fmt(approved)}` : ""}
            </p>
            {!(n > 0) ? (
                <p className="text-[10px] font-semibold text-rose-600">Wajib diisi, lebih dari 0.</p>
            ) : diff !== 0 && (
                <p className="text-[10px] font-semibold text-amber-600">
                    {diff > 0 ? "Lebih" : "Kurang"} {fmt(Math.abs(diff))} dari yang {refLabel}.
                </p>
            )}
        </div>
    );
}
