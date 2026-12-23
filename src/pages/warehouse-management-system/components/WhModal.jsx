import { useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { HiOutlineXMark, HiOutlineCamera } from "react-icons/hi2";
import { cn } from "../utils/whFormat";

/** Kerangka modal Warehouse (header, body, footer). */
export function WhModal({ title, subtitle, icon: Icon, tone = "emerald", busy, onClose, footer, children, size = "max-w-md" }) {
  const tones = {
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-600",
    rose: "border-rose-200 bg-rose-50 text-rose-600",
    violet: "border-violet-200 bg-violet-50 text-violet-600",
    sky: "border-sky-200 bg-sky-50 text-sky-600",
  };
  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={busy ? undefined : onClose} />
      <div className={cn("relative flex w-full flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-2xl", size)}
        style={{ maxHeight: "92vh" }}>
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {Icon && (
              <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl border", tones[tone])}>
                <Icon className="h-4 w-4" />
              </span>
            )}
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-slate-800">{title}</h3>
              {subtitle && <p className="mt-0.5 truncate text-[11px] text-slate-400">{subtitle}</p>}
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Tutup"
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-50 hover:text-slate-600">
            <HiOutlineXMark className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-sm">{children}</div>
        {footer && (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/50 px-5 py-3.5">{footer}</div>
        )}
      </div>
    </div>,
    document.body
  );
}

export function FieldLabel({ children, required }) {
  return (
    <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
      {children} {required && <span className="text-rose-500">*</span>}
    </label>
  );
}

/** Pilih / ambil foto (kamera HP) + pratinjau. */
export function PhotoInput({ file, onChange, required }) {
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  return (
    <div>
      <FieldLabel required={required}>Foto</FieldLabel>
      <label className={cn("flex cursor-pointer items-center gap-3 rounded-xl border border-dashed px-3.5 py-3 transition",
        file ? "border-emerald-300 bg-emerald-50/40" : "border-slate-300 hover:border-[#5f1340]/50")}>
        {preview
          ? <img src={preview} alt="Pratinjau" className="h-14 w-14 rounded-lg object-cover" />
          : <span className="grid h-14 w-14 place-items-center rounded-lg bg-slate-100 text-slate-400"><HiOutlineCamera className="h-6 w-6" /></span>}
        <span className="min-w-0 text-xs text-slate-500">
          {file ? <span className="block truncate font-semibold text-slate-700">{file.name}</span> : "Ambil / pilih foto barang"}
          <span className="block text-[10px] text-slate-400">JPG, PNG, WEBP · maks 8 MB</span>
        </span>
        <input type="file" accept="image/*" capture="environment" className="hidden"
          onChange={(e) => onChange(e.target.files?.[0] || null)} />
      </label>
    </div>
  );
}

export function BtnSecondary({ children, ...p }) {
  return (
    <button type="button" {...p}
      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60">
      {children}
    </button>
  );
}

export function BtnPrimary({ children, busy, tone = "brand", ...p }) {
  const tones = {
    brand: "bg-gradient-to-r from-[#5f1340] to-[#4a0d31] hover:opacity-95",
    rose: "bg-rose-600 hover:bg-rose-700",
  };
  return (
    <button type="button" {...p}
      className={cn("inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold text-white shadow-sm transition disabled:opacity-50", tones[tone])}>
      {busy && <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />}
      {children}
    </button>
  );
}
