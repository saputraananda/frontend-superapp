import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api, assetUrl, BASE_URL } from "../../../lib/api";
import VendorOptions from "./VendorOptions";
import { vendorKeyOf, splitVendorKey } from "../utils/vendorKey";
import MultiSelectDropdown from "./MultiSelectDropdown";
import PaidQtyField from "./PaidQtyField";
import PayItemsEditor from "./PayItemsEditor";
import { prItemsToRows, rowsToPrItemsPayload, gaItemsToRows, rowsToGaItemsPayload, gaItemsError, payPrefillFromGa } from "../utils/payItems";
import GaItemsEditor from "./GaItemsEditor";
import PurchaseItemsTable from "./PurchaseItemsTable";
import {
    HiOutlineDocumentPlus,
    HiOutlineCreditCard,
    HiOutlineXMark,
    HiOutlineCheckCircle,
    HiOutlineExclamationTriangle,
    HiOutlineEye,
    HiOutlineDocumentText,
    HiOutlineArrowDownTray,
    HiOutlineMagnifyingGlass,
    HiOutlinePlus,
    HiOutlineCheck,
    HiOutlineChevronDown,
    HiOutlinePaperAirplane,
    HiOutlinePencilSquare,
    HiOutlineBanknotes,
    HiOutlineFlag,
    HiOutlineTrash,
    HiOutlineClipboardDocumentCheck,
    HiOutlineForward,
} from "react-icons/hi2";

function cn(...c) { return c.filter(Boolean).join(" "); }

// Title Case helper — konsistensi tampilan nama
const toTitleCase = (str) => {
    if (!str) return str;
    return String(str)
        .toLowerCase()
        .replace(/(?:^|\s+)\S/g, (c) => c.toUpperCase());
};

const STATUS_CONFIG = {
    1: { label: "Telah Diajukan", cls: "bg-amber-50 text-amber-700 border-amber-200" },
    2: { label: "Disetujui SPV Departemen", cls: "bg-blue-50 text-blue-700 border-blue-200" },
    3: { label: "Disetujui Direktur", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    4: { label: "PR Ready", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
    5: { label: "Menunggu Bayar", cls: "bg-orange-50 text-orange-700 border-orange-200" },
    6: { label: "Terbayar", cls: "bg-cyan-50 text-cyan-700 border-cyan-200" },
    7: { label: "Selesai", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    9: { label: "Ditolak", cls: "bg-rose-50 text-rose-700 border-rose-200" },
};

const REIMBURSE_STATUS_CONFIG = {
    1: { label: "Telah Diajukan", cls: "bg-amber-50 text-amber-700 border-amber-200" },
    2: { label: "Disetujui SPV Departemen", cls: "bg-blue-50 text-blue-700 border-blue-200" },
    5: { label: "Disetujui SPV Finance", cls: "bg-orange-50 text-orange-700 border-orange-200" },
    7: { label: "Selesai", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    9: { label: "Ditolak", cls: "bg-rose-50 text-rose-700 border-rose-200" },
};

// Pilihan klasifikasi (multi) — dipakai di panel Proses Pembayaran & Edit Info
function ClassificationPicker({ options, value, onChange, custom, onCustomChange, onAddCustom, adding,
    splits = {}, onSplitsChange, totalNominal = 0 }) {
    const toggle = (id) => {
        const s = String(id);
        const next = value.includes(s) ? value.filter(v => v !== s) : [...value, s];
        onChange(next);
        if (onSplitsChange && value.includes(s)) {
            const rest = { ...splits };
            delete rest[s];
            onSplitsChange(rest);
        }
    };
    // Satu input dipakai ganda: filter daftar, sekaligus nama klasifikasi baru
    const q = custom.trim().toLowerCase();
    const shown = q ? options.filter(c => c.classification_name?.toLowerCase().includes(q)) : options;
    const exactExists = options.some(c => c.classification_name?.toLowerCase() === q);
    const canCreate = q.length >= 2 && !exactExists;
    const selected = value
        .map(id => options.find(c => String(c.id) === id))
        .filter(Boolean);
    const splitSum = selected.reduce((a, c) => a + (Number(stripRupiah(splits[String(c.id)] || "")) || 0), 0);
    const splitTotal = Number(totalNominal || 0);

    const showSplit = !!onSplitsChange && selected.length > 1;

    // Tutup dropdown saat klik di luar
    const boxRef = useRef(null);
    const [openList, setOpenList] = useState(false);
    useEffect(() => {
        if (!openList) return;
        const onDocDown = (e) => {
            if (boxRef.current && !boxRef.current.contains(e.target)) setOpenList(false);
        };
        document.addEventListener("mousedown", onDocDown);
        return () => document.removeEventListener("mousedown", onDocDown);
    }, [openList]);

    const summary = selected.length === 0
        ? "— Pilih klasifikasi —"
        : selected.length === 1
            ? selected[0].classification_name
            : `${selected.length} klasifikasi dipilih`;

    return (
        <div ref={boxRef} className="relative">
            {/* Trigger — tampil seperti select biasa */}
            <button type="button" onClick={() => setOpenList(o => !o)}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-cyan-200 bg-white px-3 py-2 text-left text-sm outline-none transition focus:ring-2 focus:ring-cyan-200">
                <span className={cn("min-w-0 flex-1 truncate", selected.length ? "text-slate-700" : "text-slate-400")}>
                    {summary}
                </span>
                <HiOutlineChevronDown className={cn("h-4 w-4 shrink-0 text-slate-400 transition", openList && "rotate-180")} />
            </button>

            {/* Panel dropdown */}
            {openList && (
                <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-xl border border-cyan-200 bg-white shadow-lg shadow-slate-200/70">
                    <div className="relative border-b border-slate-200">
                        <HiOutlineMagnifyingGlass className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                            autoFocus
                            className="w-full bg-white py-2 pl-8 pr-3 text-xs outline-none placeholder:text-slate-400"
                            value={custom}
                            maxLength={100}
                            onChange={e => onCustomChange(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); if (canCreate) onAddCustom(); } }}
                            placeholder="Cari klasifikasi, atau ketik nama baru..." />
                    </div>

                    <div className="max-h-52 overflow-y-auto">
                        {options.length === 0 && (
                            <p className="px-2.5 py-2 text-xs text-slate-400">Memuat klasifikasi...</p>
                        )}
                        {options.length > 0 && shown.length === 0 && !canCreate && (
                            <p className="px-2.5 py-2 text-xs text-slate-400">Tidak ada yang cocok.</p>
                        )}
                        {shown.map(c => {
                            const on = value.includes(String(c.id));
                            return (
                                <button key={c.id} type="button" onClick={() => toggle(c.id)}
                                    className={cn(
                                        "flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs transition",
                                        on ? "bg-cyan-50/60 font-semibold text-cyan-700" : "text-slate-600 hover:bg-slate-50"
                                    )}>
                                    <span className={cn(
                                        "grid h-4 w-4 shrink-0 place-items-center rounded border transition",
                                        on ? "border-cyan-600 bg-cyan-600 text-white" : "border-slate-300 bg-white"
                                    )}>
                                        {on && <HiOutlineCheck className="h-3 w-3" />}
                                    </span>
                                    <span className="min-w-0 flex-1 truncate">{c.classification_name}</span>
                                </button>
                            );
                        })}
                    </div>

                    {canCreate && (
                        <button type="button" onClick={onAddCustom} disabled={adding}
                            className="flex w-full items-center justify-center gap-1.5 border-t border-dashed border-cyan-300 bg-cyan-50/60 px-3 py-2 text-[11px] font-semibold text-cyan-700 transition hover:bg-cyan-50 disabled:opacity-50">
                            <HiOutlinePlus className="h-3.5 w-3.5" />
                            {adding ? "Menambahkan..." : `Tambah "${custom.trim()}" sebagai klasifikasi baru`}
                        </button>
                    )}

                    <button type="button" onClick={() => setOpenList(false)}
                        className="w-full border-t border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100">
                        Selesai
                    </button>
                </div>
            )}

            {/* Terpilih — satu baris per klasifikasi, nominal langsung di sampingnya */}
            {selected.length > 0 && (
                <div className="mt-1.5 divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200">
                    {selected.map(c => (
                        <div key={c.id} className="flex items-center gap-2 bg-cyan-50/40 px-2.5 py-1.5">
                            <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-700">
                                {c.classification_name}
                            </span>
                            {showSplit && (
                                <div className="relative w-32 shrink-0">
                                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">Rp</span>
                                    <input
                                        className="w-full rounded-lg border border-slate-200 bg-white py-1 pl-6 pr-2 text-right text-xs tabular-nums outline-none focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100"
                                        inputMode="numeric"
                                        value={splits[String(c.id)] || ""}
                                        onChange={e => onSplitsChange({ ...splits, [String(c.id)]: formatRupiah(e.target.value) })}
                                        placeholder="0" />
                                </div>
                            )}
                            <button type="button" onClick={() => toggle(c.id)} aria-label={`Hapus ${c.classification_name}`}
                                className="grid h-5 w-5 shrink-0 place-items-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-rose-600">
                                <HiOutlineXMark className="h-4 w-4" />
                            </button>
                        </div>
                    ))}
                    {showSplit && (
                        <div className="flex items-center justify-between bg-white px-2.5 py-1.5 text-[11px]">
                            <span className="text-slate-500">Total split</span>
                            <span className={cn("font-semibold tabular-nums",
                                splitSum > 0 && splitSum === splitTotal ? "text-emerald-600" : "text-slate-700")}>
                                {formatRp(splitSum)}
                            </span>
                        </div>
                    )}
                </div>
            )}
            {showSplit && splitTotal > 0 && splitSum > 0 && splitSum !== splitTotal && (
                <p className="mt-1 text-[10px] font-medium text-amber-600">
                    {splitTotal > splitSum
                        ? `Kurang ${formatRp(splitTotal - splitSum)} dari Nominal Bayar (${formatRp(splitTotal)}).`
                        : `Lebih ${formatRp(splitSum - splitTotal)} dari Nominal Bayar (${formatRp(splitTotal)}).`}
                </p>
            )}
        </div>
    );
}

const formatRp = (v) =>
    new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(v) || 0);

const formatRupiah = (raw) => {
    if (raw === "" || raw == null) return "";

    if (typeof raw === "number") {
        return new Intl.NumberFormat("id-ID").format(Math.round(raw));
    }

    let s = String(raw).trim();

    if (/^-?\d+\.\d{1,2}$/.test(s) || /^-?\d+$/.test(s)) {
        return new Intl.NumberFormat("id-ID").format(Math.round(parseFloat(s)));
    }

    const digits = s.replace(/\D/g, "");
    if (!digits) return "";

    const n = Number(digits);
    if (!Number.isFinite(n)) return "";

    return new Intl.NumberFormat("id-ID").format(Math.round(n));
};
const stripRupiah = (s) => String(s || "").replace(/\D/g, "");

const WASCHEN_COMPANY_ID = 5;
const allocKey = (classId, companyId, outletId) => `${classId}:${companyId}:${outletId || 0}`;

// Satu baris bayar per kategori. Waschen Laundry dipecah per outlet yang dipilih.
function scopeTargets(data) {
    if (!data) return [];
    const companies = data.companies?.length
        ? data.companies
        : (data.company_id ? [{ company_id: data.company_id, company_name: data.company_name }] : []);
    const outlets = data.outlets?.length
        ? data.outlets
        : (data.outlet_id ? [{ outlet_id: data.outlet_id, outlet_name: data.outlet_name }] : []);
    const targets = [];
    for (const c of companies) {
        if (Number(c.company_id) === WASCHEN_COMPANY_ID && outlets.length) {
            for (const o of outlets) {
                targets.push({
                    company_id: Number(c.company_id),
                    outlet_id: Number(o.outlet_id),
                    label: o.outlet_name || "Outlet",
                });
            }
        } else {
            targets.push({
                company_id: Number(c.company_id),
                outlet_id: null,
                label: c.company_name || "Kategori",
            });
        }
    }
    return targets;
}

const qtyKey = (companyId, outletId) => `${companyId}:${outletId || 0}`;
const stripQty = (s) => String(s || "").replace(/[^\d.,]/g, "").replace(",", ".");
const fmtQty = (n) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(Number(n) || 0);
const r2 = (n) => Math.round(n * 100) / 100;

// Qty per outlet (bukan per klasifikasi). Hanya muncul bila jumlah pengajuan > 1.
function AllocationSplit({ classIds, classOptions, targets, value, onChange, totalNominal,
    qtyValue = {}, onQtyChange, prQty = 0 }) {
    if (targets.length <= 1 || !classIds.length) return null;
    const classes = classIds.map(id => {
        const opt = classOptions.find(c => String(c.id) === String(id));
        return { id: String(id), name: opt?.classification_name || "Klasifikasi" };
    });
    const showQty = prQty > 1 && !!onQtyChange;
    const qtyBeside = showQty && classes.length === 1;
    const qtySum = r2(targets.reduce((s, t) => s + (Number(qtyValue[qtyKey(t.company_id, t.outlet_id)]) || 0), 0));
    const qtyInput = (t) => (
        <div className="relative w-24 shrink-0">
            <input
                className="w-full rounded-lg border border-slate-200 bg-white py-1 px-2 text-right text-xs tabular-nums outline-none focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100"
                inputMode="decimal"
                value={qtyValue[qtyKey(t.company_id, t.outlet_id)] ?? ""}
                onChange={e => onQtyChange({ ...qtyValue, [qtyKey(t.company_id, t.outlet_id)]: stripQty(e.target.value) })}
                placeholder="Jumlah" />
        </div>
    );
    const sum = classes.reduce((s, c) => s + targets.reduce((s2, t) => (
        s2 + (Number(stripRupiah(value[allocKey(c.id, t.company_id, t.outlet_id)] || "")) || 0)
    ), 0), 0);
    const splitTotal = Number(totalNominal || 0);
    return (
        <div className="mt-2 overflow-hidden rounded-lg border border-slate-200">
            {classes.map(c => (
                <div key={c.id}>
                    {classes.length > 1 && (
                        <p className="bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600">{c.name}</p>
                    )}
                    {targets.map(t => {
                        const k = allocKey(c.id, t.company_id, t.outlet_id);
                        return (
                            <div key={k} className="flex items-center gap-2 border-t border-slate-100 bg-white px-2.5 py-1.5 first:border-t-0">
                                <span className="min-w-0 flex-1 truncate text-xs text-slate-600">{t.label}</span>
                                {qtyBeside && qtyInput(t)}
                                <div className="relative w-32 shrink-0">
                                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">Rp</span>
                                    <input
                                        className="w-full rounded-lg border border-slate-200 bg-white py-1 pl-6 pr-2 text-right text-xs tabular-nums outline-none focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100"
                                        inputMode="numeric"
                                        value={value[k] || ""}
                                        onChange={e => onChange({ ...value, [k]: formatRupiah(e.target.value) })}
                                        placeholder="0" />
                                </div>
                            </div>
                        );
                    })}
                </div>
            ))}
            {showQty && !qtyBeside && (
                <div>
                    <p className="bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600">Qty per outlet</p>
                    {targets.map(t => (
                        <div key={qtyKey(t.company_id, t.outlet_id)} className="flex items-center gap-2 border-t border-slate-100 bg-white px-2.5 py-1.5 first:border-t-0">
                            <span className="min-w-0 flex-1 truncate text-xs text-slate-600">{t.label}</span>
                            {qtyInput(t)}
                        </div>
                    ))}
                </div>
            )}
            {showQty && (
                <div className="flex items-center justify-between border-t border-slate-100 bg-white px-2.5 py-1.5 text-[11px]">
                    <span className="text-slate-500">Total qty</span>
                    <span className={cn("font-semibold tabular-nums",
                        qtySum > 0 && qtySum === r2(prQty) ? "text-emerald-600" : "text-slate-700")}>
                        {fmtQty(qtySum)} / {fmtQty(prQty)}
                    </span>
                </div>
            )}
            {showQty && qtySum !== r2(prQty) && (
                <p className="border-t border-amber-100 bg-amber-50 px-2.5 py-1 text-[10px] font-medium text-amber-700">
                    {qtySum < r2(prQty)
                        ? `Kurang ${fmtQty(r2(prQty) - qtySum)} dari total (${fmtQty(prQty)}).`
                        : `Lebih ${fmtQty(qtySum - r2(prQty))} dari total (${fmtQty(prQty)}).`}
                </p>
            )}
            <div className="flex items-center justify-between border-t border-slate-100 bg-white px-2.5 py-1.5 text-[11px]">
                <span className="text-slate-500">Total alokasi</span>
                <span className={cn("font-semibold tabular-nums",
                    sum > 0 && sum === splitTotal ? "text-emerald-600" : "text-slate-700")}>
                    {formatRp(sum)}
                </span>
            </div>
            {splitTotal > 0 && sum > 0 && sum !== splitTotal && (
                <p className="border-t border-amber-100 bg-amber-50 px-2.5 py-1 text-[10px] font-medium text-amber-700">
                    {splitTotal > sum
                        ? `Kurang ${formatRp(splitTotal - sum)} dari Nominal Bayar (${formatRp(splitTotal)}).`
                        : `Lebih ${formatRp(sum - splitTotal)} dari Nominal Bayar (${formatRp(splitTotal)}).`}
                </p>
            )}
        </div>
    );
}

const formatDate = (s) => {
    if (!s) return "—";
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
};

// ── attachment helpers (sama persis dengan FormPengajuan) ─────────────────────
const getExt = (name) => (String(name || "").split(".").pop() || "").toLowerCase();
const isImageExt = (ext) => ["jpg", "jpeg", "png", "webp", "gif", "bmp"].includes(ext);
const isPdfExt = (ext) => ext === "pdf";

// Pastikan URL selalu absolute (tambahkan https:// jika belum ada protocol)
const ensureAbsoluteUrl = (url) => {
    if (!url) return url;
    const trimmed = url.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
};

// ── PreviewModal (sama persis dengan FormPengajuan) ──────────────────────────
function PreviewModal({ item, onClose }) {
    if (!item) return null;
    const { kind, name, src, downloadUrl } = item;
    return createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
            <div className="relative w-full max-w-5xl h-[88vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-200">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 bg-white">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg shrink-0",
                            kind === "image" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700")}>
                            {kind === "image"
                                ? <HiOutlineEye className="h-4 w-4" />
                                : <HiOutlineDocumentText className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-800 truncate">{name}</p>
                            <p className="text-[11px] text-slate-400">{kind === "image" ? "Gambar" : "PDF Document"}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                        {downloadUrl && (
                            <a href={downloadUrl} download={name}
                                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 transition"
                                title="Download">
                                <HiOutlineArrowDownTray className="h-4 w-4" />
                            </a>
                        )}
                        <button onClick={onClose}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 transition">
                            <HiOutlineXMark className="h-4 w-4" />
                        </button>
                    </div>
                </div>
                <div className="flex-1 overflow-hidden bg-slate-100">
                    {kind === "image" ? (
                        <div className="flex h-full w-full items-center justify-center overflow-auto p-4">
                            <img src={src} alt={name}
                                className="max-h-full max-w-full object-contain rounded-lg shadow-lg" />
                        </div>
                    ) : (
                        <iframe src={src} title={name} className="h-full w-full border-0" />
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
}

function StatusBadge({ status, isReimburse }) {
    const config = isReimburse ? REIMBURSE_STATUS_CONFIG : STATUS_CONFIG;
    const c = config[status] ?? STATUS_CONFIG[1];
    return (
        <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap", c.cls)}>
            {c.label}
        </span>
    );
}

function Toast({ toast }) {
    if (!toast) return null;
    return (
        <div className={cn("fixed top-5 right-5 z-[10001] flex items-center gap-3 rounded-xl px-5 py-3 text-sm font-medium shadow-lg border",
            toast.type === "success" ? "bg-emerald-50/95 border-emerald-200 text-emerald-700" : "bg-rose-50/95 border-rose-200 text-rose-700")}>
            {toast.type === "success" ? <HiOutlineCheckCircle className="h-5 w-5" /> : <HiOutlineExclamationTriangle className="h-5 w-5" />}
            {toast.msg}
        </div>
    );
}

/**
 * Shared detail modal untuk Purchase Request / Reimburse.
 * Props:
 * - open, onClose, prId, onChanged, currentEmployee
 * - readOnly (default false): jika true, sembunyikan tombol approve/reject
 */
export default function PengajuanDetailModal({
    open,
    onClose,
    prId,
    onChanged,
    currentEmployee,
    readOnly = false,
}) {
    const [loading, setLoading] = useState(false);
    const [detail, setDetail] = useState(null);
    const [rejectOpen, setRejectOpen] = useState(false);
    const [rejectReason, setRejectReason] = useState("");
    const [acting, setActing] = useState(false);
    const [toast, setToast] = useState(null);
    const [preview, setPreview] = useState(null); // { kind, name, src, downloadUrl }
    const [spvNote, setSpvNote] = useState("");
    const [spvNoteOpen, setSpvNoteOpen] = useState(false);
    const [spvRequiresGa, setSpvRequiresGa] = useState("1"); // "1" = butuh approval GA, "0" = skip GA

    // GA review state
    const [gaOpen, setGaOpen] = useState(false);
    const [gaQty, setGaQty] = useState("");
    const [gaItemRows, setGaItemRows] = useState([]); // Item inventori pilihan GA
    const [gaMerk, setGaMerk] = useState("");
    const [gaVendor, setGaVendor] = useState("");
    const [gaNote, setGaNote] = useState("");
    const [gaVendorMode, setGaVendorMode] = useState(""); // 'vendor' | 'link'
    const [gaVendorId, setGaVendorId] = useState("");
    const [gaLinkUrl, setGaLinkUrl] = useState("");
    const [gaLinkTitle, setGaLinkTitle] = useState("");
    const [vendorList, setVendorList] = useState([]);
    const [gaInvoiceFile, setGaInvoiceFile] = useState(null);

    // ── derived data (di-declare di sini karena dipakai di hooks dan JSX) ────
    const data = detail?.data;
    const attachments = detail?.attachments || [];
    const logs = detail?.logs || [];
    const isReimburse = data?.type === "reimburse";
    const myJobLevel = Number(currentEmployee?.job_level_id);
    const myDeptId = currentEmployee?.department_id;
    const myPosition = currentEmployee?.position_name || "";
    const myIsGA = myPosition.toLowerCase().includes("general affair");
    const myIsFinance = myPosition.toLowerCase().includes("finance")
        || myPosition.toLowerCase().includes("accounting")
        || myPosition.toLowerCase().includes("accountiing");
    const status = Number(data?.status);
    const myEmployeeId = currentEmployee?.employee_id;

    // Finance review state
    const [finOpen, setFinOpen] = useState(false);
    const [finNote, setFinNote] = useState("");

    // Payment state
    const [payOpen, setPayOpen] = useState(false);
    const [payClassification, setPayClass] = useState([]); // array of id (string) — multi klasifikasi
    const [payClassSplits, setPayClassSplits] = useState({}); // { [id]: nominal terformat }
    const [payAlloc, setPayAlloc] = useState({}); // { "class:company:outlet": nominal terformat }
    const [paidQty, setPaidQty] = useState(""); // qty yang benar-benar dibeli
    const [payQty, setPayQty] = useState({}); // { "company:outlet": qty } — qty per outlet
    const [payItems, setPayItems] = useState([]); // Item Pembelian (WMS) → Gudang Sentral
    const [payNote, setPayNote] = useState("");
    const [payFiles, setPayFiles] = useState([]); // multi-file array
    const [payMethod, setPayMethod] = useState(""); // 'cash' | 'kredit'
    const [payTerminValue, setPayTV] = useState("");
    const [payTerminUnit, setPayTU] = useState(""); // 'hari' | 'bulan' | 'tahun'
    const [payNominalBayar, setPayNB] = useState(""); // nominal bayar aktual (formatted)
    const [payAdminFee, setPayAdminFee] = useState(""); // biaya admin (formatted)
    const [classificationList, setClassificationList] = useState([]); // list classifications
    const [payPaidAt, setPayPaidAt] = useState(""); // waktu pembayaran (datetime-local)
    const [editPayOpen, setEditPayOpen] = useState(false);

    // Complete state (karyawan upload invoice)
    const [completeOpen, setCompleteOpen] = useState(false);
    const [invoiceFile, setInvoiceFile] = useState(null);

    // Header edit (Finance)
    const [headerEditOpen, setHeaderEditOpen] = useState(false);
    const [hdrEmployeeId, setHdrEmployeeId] = useState("");
    const [hdrCompanyIds, setHdrCompanyIds] = useState([]);
    const [hdrOutletIds, setHdrOutletIds] = useState([]);
    const [employeeOptions, setEmployeeOptions] = useState([]);
    const [hdrEmpSearch, setHdrEmpSearch] = useState("");
    const [companyOptions, setCompanyOptions] = useState([]);
    const [outletOptions, setOutletOptions] = useState([]);

    // Klasifikasi custom
    const [classCustom, setClassCustom] = useState("");
    const [classAdding, setClassAdding] = useState(false);

    // Lampiran (Finance / GA)
    const [attBusy, setAttBusy] = useState(false);

    // Edit detail barang (GA)
    const [itemEditOpen, setItemEditOpen] = useState(false);
    const [itemForm, setItemForm] = useState({});
    const [satuanOptions, setSatuanOptions] = useState([]);

    const showToast = (type, msg) => { setToast({ type, msg }); setTimeout(() => setToast(null), 3000); };

    const load = useCallback(async () => {
        if (!prId) return;
        setLoading(true);
        try {
            const d = await api(`/pengajuan/${prId}`);
            setDetail(d);
        } catch (err) {
            showToast("error", err.message || "Gagal memuat detail");
        } finally { setLoading(false); }
    }, [prId]);

    useEffect(() => {
        if (open) {
            load();
        } else {
            setDetail(null);
            setRejectOpen(false);
            setRejectReason("");
            setPreview(null);
            setGaOpen(false);
            setGaQty(""); setGaMerk(""); setGaVendor(""); setGaNote("");
            setGaVendorMode(""); setGaVendorId(""); setGaLinkUrl(""); setGaLinkTitle("");
            setVendorList([]);
            setGaInvoiceFile(null);
            setClassificationList([]);
            setFinOpen(false); setFinNote("");
            setPayOpen(false); setPayClass([]); setPayClassSplits({}); setPayAlloc({}); setPayQty({}); setPayItems([]); setPayNote(""); setPayFiles([]);
            setPayMethod(""); setPayTV(""); setPayTU(""); setPayNB(""); setPayAdminFee(""); setPayPaidAt("");
            setCompleteOpen(false); setInvoiceFile(null);
            setEditPayOpen(false);
            setHeaderEditOpen(false); setHdrEmployeeId(""); setHdrCompanyIds([]); setHdrOutletIds([]);
            setEmployeeOptions([]); setCompanyOptions([]); setOutletOptions([]); setHdrEmpSearch("");
            setClassCustom(""); setAttBusy(false);
            setItemEditOpen(false); setItemForm({}); setSatuanOptions([]);
        }
    }, [open, load]);

    // ── open preview — sama persis seperti openPreviewExisting di FormPengajuan ──
    const openPreview = (att) => {
        const ext = getExt(att.original_name || att.file_path);
        const src = assetUrl(att.file_path);
        if (isImageExt(ext)) {
            setPreview({ kind: "image", name: att.original_name || att.file_path, src, downloadUrl: src });
        } else if (isPdfExt(ext)) {
            setPreview({ kind: "pdf", name: att.original_name || att.file_path, src, downloadUrl: src });
        } else {
            // tipe lain (doc, xls, dll) → buka di tab baru
            window.open(src, "_blank", "noopener");
        }
    };

    if (!open) return null;

    const canApproveSpv = !readOnly && myJobLevel === 3 && status === 1 && data?.department_id === myDeptId;
    // SPV menentukan butuh approval GA atau tidak (pengajuan biasa yang belum diset skip GA oleh Finance)
    const canChooseGa = canApproveSpv && !isReimburse && !data?.is_routine && Number(data?.requires_ga) !== 0;
    const canApproveBod = !readOnly && !isReimburse && (myJobLevel === 1 || myJobLevel === 2) && status === 2;
    const canReject = !readOnly && (
        (myJobLevel === 3 && status === 1 && data?.department_id === myDeptId)
        || (!isReimburse && (myJobLevel === 1 || myJobLevel === 2) && [1, 2].includes(status))
    );
    const canApproveGA = !readOnly && !isReimburse && myIsGA && [2, 3].includes(status);
    const canRejectGA = !readOnly && !isReimburse && myIsGA && [2, 3].includes(status);
    const canEditVendorGA = !readOnly && !isReimburse && myIsGA && status === 4;
    // GA boleh edit detail pengajuan selama belum diproses Finance (status < 5)
    const canEditGA = !readOnly && !isReimburse && myIsGA && status < 5;
    const canEditHeader = (myIsFinance && !readOnly) || canEditGA;
    const canDeleteAtt = (myIsFinance && !readOnly) || canEditGA;
    const canAddAtt = (myIsFinance && !readOnly) || (!readOnly && !isReimburse && myIsGA && status !== 9);
    const canApproveFinance = !readOnly && myIsFinance && myJobLevel === 3
        && (isReimburse ? status === 2 : status === 4);
    const canRejectFinance = !readOnly && myIsFinance && myJobLevel === 3
        && (isReimburse ? status === 2 : status === 4);
    const canPayment = !readOnly && myIsFinance && status === 5;
    const canRejectPayment = !readOnly && myIsFinance && status === 5;
    const canComplete = !readOnly && !isReimburse && status === 6 && (data?.employee_id === myEmployeeId || myIsGA);

    const doApprove = async (opts) => {
        setActing(true);
        try {
            const body = {};
            if (spvNote.trim()) body.spv_note = spvNote.trim();
            if (opts?.requiresGa === "0" || opts?.requiresGa === "1") body.requires_ga = opts.requiresGa;
            await api(`/pengajuan/${prId}/approve`, { method: "POST", body: JSON.stringify(body) });
            showToast("success", "Pengajuan disetujui");
            onChanged?.();
            setTimeout(onClose, 600);
        } catch (err) {
            showToast("error", err.message);
        } finally { setActing(false); }
    };

    const doReject = async () => {
        if (!rejectReason.trim()) return showToast("error", "Alasan wajib diisi");
        setActing(true);
        try {
            await api(`/pengajuan/${prId}/reject`, { method: "POST", body: JSON.stringify({ reason: rejectReason.trim() }) });
            showToast("success", "Pengajuan ditolak");
            onChanged?.();
            setTimeout(onClose, 600);
        } catch (err) {
            showToast("error", err.message);
        } finally { setActing(false); }
    };

    const doRejectPayment = async () => {
        if (!rejectReason.trim()) return showToast("error", "Alasan wajib diisi");
        setActing(true);
        try {
            await api(`/pengajuan/${prId}/reject-payment`, { method: "POST", body: JSON.stringify({ reason: rejectReason.trim() }) });
            showToast("success", "Pembayaran ditolak");
            onChanged?.();
            setTimeout(onClose, 600);
        } catch (err) {
            showToast("error", err.message);
        } finally { setActing(false); }
    };

    const doApproveGA = async () => {
        const gaErr = gaItemsError(gaItemRows);
        if (gaErr) return showToast("error", gaErr);
        setActing(true);
        try {
            const fd = new FormData();
            fd.append("ga_items", JSON.stringify(rowsToGaItemsPayload(gaItemRows)));
            if (gaQty) fd.append("ga_qty", gaQty);
            if (gaMerk) fd.append("ga_merk", gaMerk);
            if (gaNote) fd.append("ga_note", gaNote);
            if (gaVendorMode) fd.append("vendor_mode", gaVendorMode);
            if (gaVendorMode === "vendor") {
                if (gaVendorId) {
                    const vk = splitVendorKey(gaVendorId);
                    fd.append("vendor_id", vk.id);
                    fd.append("vendor_source", vk.source);
                }
                if (gaVendor) fd.append("vendor", gaVendor);
            } else if (gaVendorMode === "link") {
                if (gaLinkUrl) fd.append("link_url", gaLinkUrl);
                if (gaLinkTitle) fd.append("link_title", gaLinkTitle);
            }
            if (gaInvoiceFile) {
                fd.append("ga_invoice", gaInvoiceFile);
            }

            await fetch(`${import.meta.env.VITE_API_URL || ""}/pengajuan/${prId}/approve-ga`, {
                method: "POST",
                body: fd,
                credentials: "include",
            }).then(async r => {
                const j = await r.json();
                if (!r.ok) throw new Error(j.message || "Gagal");
                return j;
            });

            onChanged?.();
            if (status === 4) {
                // Edit hasil review (status tetap PR Ready) — tetap di modal
                showToast("success", "Hasil review GA diperbarui");
                setGaOpen(false);
                setGaInvoiceFile(null);
                load();
            } else {
                showToast("success", "Disetujui GA — PO siap");
                setTimeout(onClose, 600);
            }
        } catch (err) {
            showToast("error", err.message);
        } finally { setActing(false); }
    };

    const doRejectGA = async () => {
        if (!rejectReason.trim()) return showToast("error", "Alasan wajib diisi");
        setActing(true);
        try {
            await api(`/pengajuan/${prId}/reject-ga`, { method: "POST", body: JSON.stringify({ reason: rejectReason.trim() }) });
            showToast("success", "Pengajuan ditolak oleh GA");
            onChanged?.();
            setTimeout(onClose, 600);
        } catch (err) {
            showToast("error", err.message);
        } finally { setActing(false); }
    };

    const doApproveFinance = async () => {
        setActing(true);
        try {
            await api(`/pengajuan/${prId}/approve-finance`, {
                method: "POST",
                body: JSON.stringify({ finance_note: finNote.trim() || undefined }),
            });
            showToast("success", "Disetujui SPV Finance — menunggu pembayaran");
            onChanged?.();
            setTimeout(onClose, 600);
        } catch (err) {
            showToast("error", err.message);
        } finally { setActing(false); }
    };

    const doRejectFinance = async () => {
        if (!rejectReason.trim()) return showToast("error", "Alasan wajib diisi");
        setActing(true);
        try {
            await api(`/pengajuan/${prId}/reject-finance`, { method: "POST", body: JSON.stringify({ reason: rejectReason.trim() }) });
            showToast("success", "Pengajuan ditolak oleh SPV Finance");
            onChanged?.();
            setTimeout(onClose, 600);
        } catch (err) {
            showToast("error", err.message);
        } finally { setActing(false); }
    };

    // Helper: format datetime-local ke ISO string untuk form value
    const nowDatetimeLocal = () => {
        const d = new Date();
        // Format: YYYY-MM-DDTHH:mm (required by datetime-local input)
        const pad = (n) => String(n).padStart(2, "0");
        return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };

    // { [classification_id]: nominal }. Backend isi otomatis jika klasifikasi tunggal.
    const buildSplitPayload = () => Object.fromEntries(
        payClassification
            .map(id => [id, Number(stripRupiah(payClassSplits[id] || "")) || null])
            .filter(([, n]) => n)
    );

    const payTargets = scopeTargets(data);
    const buildAllocationPayload = () => {
        if (payTargets.length <= 1) return [];
        return payClassification.flatMap(cid => payTargets.map(t => ({
            classification_id: Number(cid),
            company_id: t.company_id,
            outlet_id: t.outlet_id,
            nominal: Number(stripRupiah(payAlloc[allocKey(cid, t.company_id, t.outlet_id)] || "")) || 0,
        })));
    };
    // Qty per outlet — hanya bila >1 outlet dan qty dibeli > 1.
    // Acuannya qty dibeli (diisi Finance); reimburse memakai qty pengajuan.
    const approvedQty = Number(data?.ga_qty) || Number(data?.qty) || 0;
    const prQty = isReimburse ? approvedQty : (Number(paidQty) || 0);
    // Satu item inventori dengan qty yang masih sama → ikut berubah
    const changePaidQty = (v) => {
        setPayItems(rows => rows.length === 1 && !payItemsLocked && Number(rows[0].qty || 0) === Number(paidQty || 0)
            ? [{ ...rows[0], qty: v }] : rows);
        setPaidQty(v);
    };
    const qtyActive = payTargets.length > 1 && prQty > 1;
    const buildQtyPayload = () => !qtyActive ? [] : payTargets.map(t => ({
        company_id: t.company_id,
        outlet_id: t.outlet_id,
        qty: Number(payQty[qtyKey(t.company_id, t.outlet_id)]) || 0,
    }));
    const allocationMismatch = () => {
        if (payTargets.length <= 1) return "";
        const nom = Number(stripRupiah(payNominalBayar)) || 0;
        if (nom && payClassification.length) {
            const sum = buildAllocationPayload().reduce((s, r) => s + (r.nominal || 0), 0);
            if (sum !== nom) return "Total alokasi harus sama dengan nominal bayar";
        }
        if (qtyActive && payClassification.length) {
            const qsum = r2(buildQtyPayload().reduce((s, r) => s + r.qty, 0));
            if (qsum !== r2(prQty)) return `Total qty outlet harus sama dengan ${isReimburse ? "jumlah pengajuan" : "qty dibeli"} (${fmtQty(prQty)})`;
        }
        return "";
    };

    // Item Pembelian (WMS): terkunci bila ada item yang sudah Diterima/Ditolak Warehouse
    const payItemsLocked = (data?.items || []).some(i => i.wh_status && i.wh_status !== "Menunggu");
    const payItemsError = () => {
        if (payItemsLocked) return "";
        if (payItems.some(r => !r.item_id)) return "Pilih item pada setiap baris Item Pembelian (atau hapus barisnya)";
        if (payItems.some(r => !payClassification.includes(String(r.classification_id)))) return "Pilih klasifikasi pada setiap baris Item Pembelian";
        if (payItems.some(r => !(Number(String(r.qty).replace(",", ".")) > 0))) return "Qty Item Pembelian wajib lebih dari 0";
        return "";
    };

    const doPayment = async () => {
        if (!payClassification.length) return showToast("error", "Klasifikasi wajib dipilih");
        const itemErr = payItemsError();
        if (itemErr) return showToast("error", itemErr);
        if (!payMethod) return showToast("error", "Metode pembayaran wajib dipilih");
        if (!isReimburse && !(Number(paidQty) > 0)) return showToast("error", "Qty dibeli wajib diisi dan lebih dari 0");
        if (payMethod === "kredit" && (!payTerminValue || !payTerminUnit)) return showToast("error", "Termin wajib diisi untuk kredit");
        if (!payFiles.length) return showToast("error", "Bukti pembayaran wajib dilampirkan");
        const allocErr = allocationMismatch();
        if (allocErr) return showToast("error", allocErr);
        setActing(true);
        try {
            const fd = new FormData();
            fd.append("classification_ids", JSON.stringify(payClassification));
            fd.append("classification_splits", JSON.stringify(buildSplitPayload()));
            if (payTargets.length > 1) fd.append("allocations", JSON.stringify(buildAllocationPayload()));
            if (qtyActive) fd.append("allocation_qty", JSON.stringify(buildQtyPayload()));
            fd.append("items", JSON.stringify(rowsToPrItemsPayload(payItems)));
            fd.append("payment_method", payMethod);
            if (!isReimburse) fd.append("paid_qty", paidQty);
            if (payMethod === "kredit") {
                fd.append("termin_value", payTerminValue);
                fd.append("termin_unit", payTerminUnit);
            }
            // Waktu pembayaran (gunakan yang diisi user, fallback ke NOW di backend)
            if (payPaidAt) fd.append("paid_at", payPaidAt);
            // Nominal bayar aktual
            const nomBayar = stripRupiah(payNominalBayar);
            if (nomBayar) fd.append("nominal_bayar", nomBayar);
            const admFee = stripRupiah(payAdminFee);
            if (admFee) fd.append("admin_fee", admFee);
            if (payNote.trim()) fd.append("payment_note", payNote.trim());
            payFiles.forEach(f => fd.append("attachments", f));
            await fetch(`${import.meta.env.VITE_API_URL || ""}/pengajuan/${prId}/pay`, {
                method: "POST",
                body: fd,
                credentials: "include",
            }).then(async r => {
                const j = await r.json();
                if (!r.ok) throw new Error(j.message || "Gagal");
                return j;
            });
            showToast("success", "Pembayaran berhasil dicatat");
            onChanged?.();
            setTimeout(onClose, 600);
        } catch (err) {
            showToast("error", err.message);
        } finally { setActing(false); }
    };

    const doUpdatePaymentInfo = async () => {
        const nomBayar = stripRupiah(payNominalBayar);
        if (!nomBayar) return showToast("error", "Nominal bayar wajib diisi");
        if (!payMethod) return showToast("error", "Metode pembayaran wajib dipilih");
        if (!isReimburse && !(Number(paidQty) > 0)) return showToast("error", "Qty dibeli wajib diisi dan lebih dari 0");
        if (!payClassification.length) return showToast("error", "Klasifikasi wajib dipilih");
        const allocErr = allocationMismatch();
        if (allocErr) return showToast("error", allocErr);
        const itemErr = payItemsError();
        if (itemErr) return showToast("error", itemErr);

        setActing(true);
        try {
            await api(`/pengajuan/${prId}/payment-info`, {
                method: "PUT",
                body: JSON.stringify({
                    nominal_bayar: nomBayar,
                    admin_fee: stripRupiah(payAdminFee) || null,
                    payment_method: payMethod,
                    ...(isReimburse ? {} : { paid_qty: paidQty }),
                    classification_ids: payClassification.map(Number),
                    classification_splits: buildSplitPayload(),
                    allocations: payTargets.length > 1 ? buildAllocationPayload() : [],
                    allocation_qty: buildQtyPayload(),
                    ...(payItemsLocked ? {} : { items: rowsToPrItemsPayload(payItems) }),
                })
            });
            showToast("success", "Info pembayaran berhasil diperbarui");
            setEditPayOpen(false);
            onChanged?.();
            load();
        } catch (err) {
            showToast("error", err.message);
        } finally {
            setActing(false);
        }
    };

    // ── Finance: edit header (pengaju / departemen / kategori / outlet) ──────
    const openHeaderEdit = () => {
        setHeaderEditOpen(true);
        setHdrEmpSearch("");
        setHdrEmployeeId(String(data.employee_id || ""));
        // multi kategori/outlet; fallback ke kolom lama untuk data lawas
        setHdrCompanyIds(data.companies?.length
            ? data.companies.map(c => String(c.company_id))
            : (data.company_id ? [String(data.company_id)] : []));
        setHdrOutletIds(data.outlets?.length
            ? data.outlets.map(o => String(o.outlet_id))
            : (data.outlet_id ? [String(data.outlet_id)] : []));
        api("/pengajuan/employee-options").then(r => setEmployeeOptions(r.data || [])).catch(() => {});
        api("/pengajuan/companies").then(r => setCompanyOptions(r.data || [])).catch(() => {});
        api("/pengajuan/outlets").then(r => setOutletOptions(r.data || [])).catch(() => {});
    };

    const doUpdateHeader = async () => {
        if (!hdrEmployeeId) return showToast("error", "Pengaju wajib dipilih");
        if (!hdrCompanyIds.length) return showToast("error", "Kategori wajib dipilih");
        setActing(true);
        try {
            await api(`/pengajuan/${prId}/header-info`, {
                method: "PUT",
                body: JSON.stringify({
                    employee_id: hdrEmployeeId,
                    company_ids: hdrCompanyIds,
                    outlet_ids: hdrCompanyIds.includes("5") ? hdrOutletIds : [],
                }),
            });
            showToast("success", "Data pengajuan diperbarui");
            setHeaderEditOpen(false);
            onChanged?.();
            load();
        } catch (err) {
            showToast("error", err.message);
        } finally { setActing(false); }
    };

    // ── GA: edit detail barang ──────────────────────────────────────────────
    const openItemEdit = () => {
        setItemEditOpen(true);
        setItemForm({
            nama_barang: data.nama_barang || "",
            deskripsi: data.deskripsi || "",
            merk: data.merk || "",
            qty: data.qty != null ? String(Number(data.qty)) : "",
            satuan_id: data.satuan_id ? String(data.satuan_id) : "",
            estimasi_harga: data.estimasi_harga != null ? formatRupiah(data.estimasi_harga) : "",
            alasan_pembelian: data.alasan_pembelian || "",
        });
        api("/pengajuan/satuan").then(r => setSatuanOptions(r.data || [])).catch(() => {});
    };
    const setItemField = (k, v) => setItemForm(f => ({ ...f, [k]: v }));

    const doUpdateItem = async () => {
        if (!itemForm.nama_barang?.trim()) return showToast("error", "Nama barang wajib diisi");
        if (!(Number(itemForm.qty) > 0)) return showToast("error", "Jumlah harus lebih dari 0");
        if (!itemForm.alasan_pembelian?.trim()) return showToast("error", "Alasan pembelian wajib diisi");
        setActing(true);
        try {
            await api(`/pengajuan/${prId}/item-info`, {
                method: "PUT",
                body: JSON.stringify({
                    nama_barang: itemForm.nama_barang.trim(),
                    deskripsi: itemForm.deskripsi.trim(),
                    merk: itemForm.merk.trim(),
                    qty: itemForm.qty,
                    satuan_id: itemForm.satuan_id || null,
                    estimasi_harga: stripRupiah(itemForm.estimasi_harga) || null,
                    alasan_pembelian: itemForm.alasan_pembelian.trim(),
                }),
            });
            showToast("success", "Detail barang diperbarui");
            setItemEditOpen(false);
            onChanged?.();
            load();
        } catch (err) {
            showToast("error", err.message);
        } finally { setActing(false); }
    };

    // ── GA: buka panel review (approve baru, atau edit hasil review di status 4) ──
    const openGaPanel = () => {
        setGaOpen(true);
        const isEdit = status === 4;
        const q = (isEdit && data.ga_qty) || data.qty;
        setGaQty(q ? String(Number(q)) : "");
        setGaMerk((isEdit && data.ga_merk) || data.merk || "");
        setGaNote(isEdit ? (data.ga_note || "") : "");
        setGaInvoiceFile(null);
        setGaItemRows(gaItemsToRows(data.ga_items));
        setGaVendorMode(""); setGaVendor(""); setGaVendorId(""); setGaLinkUrl(""); setGaLinkTitle("");
        if (isEdit && data.vendor_mode !== "link" && data.vendor) {
            setGaVendorMode("vendor");
            setGaVendor(data.vendor);
            setGaVendorId(vendorKeyOf(data.vendor_source, data.vendor_id));
        } else if (data.link_url || data.link_title) {
            // Pre-fill link dari data pengajuan / hasil review sebelumnya
            setGaVendorMode("link");
            setGaLinkUrl(data.link_url || "");
            setGaLinkTitle(data.link_title || "");
        }
        api("/pengajuan/vendors").then(r => setVendorList(r.data || [])).catch(() => { });
    };

    // ── Finance: tambah klasifikasi custom ──────────────────────────────────
    const doAddClassification = async () => {
        const name = classCustom.trim();
        if (name.length < 2) return showToast("error", "Nama klasifikasi minimal 2 karakter");
        setClassAdding(true);
        try {
            const r = await api("/pengajuan/classifications", {
                method: "POST",
                body: JSON.stringify({ classification_name: name }),
            });
            const created = r.data;
            setClassificationList(prev => (
                prev.some(c => String(c.id) === String(created.id))
                    ? prev
                    : [...prev, created].sort((a, b) => a.classification_name.localeCompare(b.classification_name))
            ));
            setPayClass(prev => prev.includes(String(created.id)) ? prev : [...prev, String(created.id)]);
            setClassCustom("");
            showToast("success", r.message || "Klasifikasi ditambahkan");
        } catch (err) {
            showToast("error", err.message);
        } finally { setClassAdding(false); }
    };

    // ── Finance: lampiran (tambah / hapus) ──────────────────────────────────
    const doAddAttachments = async (files) => {
        if (!files.length) return;
        setAttBusy(true);
        try {
            const fd = new FormData();
            files.forEach(f => fd.append("attachments", f));
            const res = await fetch(`${BASE_URL}/pengajuan/${prId}/attachments`, {
                method: "POST", body: fd, credentials: "include",
            });
            const j = await res.json();
            if (!res.ok) throw new Error(j.message || "Gagal");
            showToast("success", j.message || "Lampiran ditambahkan");
            onChanged?.();
            load();
        } catch (err) {
            showToast("error", err.message);
        } finally { setAttBusy(false); }
    };

    const doDeleteAttachment = async (att) => {
        if (!window.confirm(`Hapus lampiran "${att.original_name || att.file_path}"? File akan dihapus permanen dari server.`)) return;
        setAttBusy(true);
        try {
            await api(`/pengajuan/attachment/${att.attachment_id}`, { method: "DELETE" });
            showToast("success", "Lampiran dihapus");
            onChanged?.();
            load();
        } catch (err) {
            showToast("error", err.message);
        } finally { setAttBusy(false); }
    };

    // Filter dropdown pengaju by nama/departemen — karyawan terpilih selalu ikut
    const empQuery = hdrEmpSearch.trim().toLowerCase();
    const filteredEmployeeOptions = !empQuery
        ? employeeOptions
        : employeeOptions.filter(e =>
            String(e.employee_id) === String(hdrEmployeeId)
            || `${e.full_name || ""} ${e.department_name || ""}`.toLowerCase().includes(empQuery)
        );

    const doComplete = async () => {
        if (!invoiceFile) return showToast("error", "Invoice wajib dilampirkan");
        setActing(true);
        try {
            const fd = new FormData();
            fd.append("attachments", invoiceFile);
            await fetch(`${import.meta.env.VITE_API_URL || ""}/pengajuan/${prId}/complete`, {
                method: "POST",
                body: fd,
                credentials: "include",
            }).then(async r => {
                const j = await r.json();
                if (!r.ok) throw new Error(j.message || "Gagal");
                return j;
            });
            showToast("success", "Pengajuan selesai — invoice dilampirkan");
            onChanged?.();
            setTimeout(onClose, 600);
        } catch (err) {
            showToast("error", err.message);
        } finally { setActing(false); }
    };

    return createPortal(
        <>
            {/* Preview modal (gambar / PDF) — z-index di atas detail modal */}
            <PreviewModal item={preview} onClose={() => setPreview(null)} />

            <div className="fixed inset-0 z-[9998] flex items-center justify-center p-4">
                <Toast toast={toast} />
                <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
                <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden border border-slate-200">

                    {/* header */}
                    <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 flex-shrink-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg shrink-0",
                                data?.type === "reimburse" ? "bg-teal-100 text-teal-700" : "bg-emerald-100 text-emerald-700")}>
                                {data?.type === "reimburse"
                                    ? <HiOutlineCreditCard className="h-4 w-4" />
                                    : <HiOutlineDocumentPlus className="h-4 w-4" />}
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-base font-bold text-slate-800 truncate">Detail Pengajuan</h2>
                                <p className="text-[11px] text-slate-400 truncate">{data?.pr_code}</p>
                            </div>
                        </div>
                        <button onClick={onClose}
                            className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 transition shrink-0">
                            <HiOutlineXMark className="h-4 w-4 text-slate-500" />
                        </button>
                    </div>

                    {loading || !data ? (
                        <div className="flex items-center justify-center py-16">
                            <div className="h-7 w-7 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
                        </div>
                    ) : (
                        <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5 bg-slate-50/40">

                            {/* status & meta */}
                            <div className="flex items-center gap-3 flex-wrap">
                                <StatusBadge status={status} isReimburse={isReimburse} />
                                <span className="text-xs text-slate-500">
                                    {data.type === "reimburse" ? "Reimburse" : "Pengajuan"} · {formatDate(data.tanggal_pengajuan)}
                                </span>
                                {data.is_routine === "rutin" && (
                                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md border bg-violet-50 text-violet-700 border-violet-200">GA Rutin</span>
                                )}
                                {data.is_routine === "tidak_rutin" && (
                                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md border bg-violet-50 text-violet-700 border-violet-200">GA Tidak Rutin</span>
                                )}
                                {Number(data.requires_ga) === 0 && !isReimburse && (
                                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md border bg-cyan-50 text-cyan-700 border-cyan-200">Tanpa Approval GA</span>
                                )}
                            </div>

                            {/* identitas */}
                            <div className="bg-white rounded-xl border border-slate-200/70 shadow-sm shadow-slate-200/50 p-4 text-sm">
                                {canEditHeader && (
                                    <div className="flex justify-end mb-2">
                                        {!headerEditOpen ? (
                                            <button onClick={openHeaderEdit}
                                                className="text-xs text-cyan-600 hover:text-cyan-700 font-semibold hover:underline">
                                                Edit Data
                                            </button>
                                        ) : (
                                            <button onClick={() => setHeaderEditOpen(false)}
                                                className="text-xs text-slate-500 hover:text-slate-700 font-semibold hover:underline">
                                                Batal
                                            </button>
                                        )}
                                    </div>
                                )}

                                {headerEditOpen ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="sm:col-span-2">
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Pengaju <span className="text-rose-500">*</span></label>
                                            <input
                                                className="w-full rounded-lg border border-cyan-200 bg-white px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-cyan-200 mb-1.5"
                                                value={hdrEmpSearch}
                                                onChange={e => setHdrEmpSearch(e.target.value)}
                                                placeholder="Cari nama karyawan..." />
                                            <select
                                                className="w-full rounded-lg border border-cyan-200 bg-white px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-cyan-200"
                                                value={hdrEmployeeId} onChange={e => setHdrEmployeeId(e.target.value)}
                                                size={hdrEmpSearch.trim() ? 6 : undefined}>
                                                <option value="">— Pilih —</option>
                                                {filteredEmployeeOptions.map(e => (
                                                    <option key={e.employee_id} value={e.employee_id}>
                                                        {toTitleCase(e.full_name)}{e.department_name ? ` · ${toTitleCase(e.department_name)}` : ""}
                                                    </option>
                                                ))}
                                            </select>
                                            <p className="text-[10px] text-slate-400 mt-0.5">
                                                {hdrEmpSearch.trim()
                                                    ? `${filteredEmployeeOptions.length} karyawan cocok. Departemen otomatis mengikuti karyawan yang dipilih.`
                                                    : "Departemen otomatis mengikuti karyawan yang dipilih."}
                                            </p>
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Kategori <span className="text-rose-500">*</span></label>
                                            <MultiSelectDropdown
                                                options={companyOptions.map(c => ({ value: String(c.company_id), label: toTitleCase(c.company_name) }))}
                                                value={hdrCompanyIds}
                                                onChange={v => { setHdrCompanyIds(v); if (!v.includes("5")) setHdrOutletIds([]); }}
                                                placeholder="— Pilih (bisa lebih dari satu) —"
                                                searchPlaceholder="Cari kategori..." />
                                        </div>
                                        {hdrCompanyIds.includes("5") && (
                                            <div>
                                                <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Outlet</label>
                                                <MultiSelectDropdown
                                                    options={outletOptions.map(o => ({ value: String(o.outlet_id), label: toTitleCase(o.full_name || o.name) }))}
                                                    value={hdrOutletIds}
                                                    onChange={setHdrOutletIds}
                                                    placeholder="Seluruh Outlet"
                                                    searchPlaceholder="Cari outlet..." />
                                            </div>
                                        )}
                                        <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-100">
                                            <button onClick={doUpdateHeader} disabled={acting || !hdrEmployeeId || !hdrCompanyIds.length}
                                                className="rounded-lg bg-cyan-600 px-3 py-1 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-50 transition">
                                                {acting ? "Menyimpan..." : "Simpan"}
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <p className="text-[11px] text-slate-400 uppercase">Pengaju</p>
                                            <p className="font-semibold text-slate-700">{toTitleCase(data.pengaju_name) || "—"}</p>
                                        </div>
                                        <div>
                                            <p className="text-[11px] text-slate-400 uppercase">Departemen</p>
                                            <p className="font-semibold text-slate-700">{toTitleCase(data.department_name) || "—"}</p>
                                        </div>
                                        <div>
                                            <p className="text-[11px] text-slate-400 uppercase">Kategori</p>
                                            {data.companies?.length > 1 ? (
                                                <div className="flex flex-wrap gap-1 mt-0.5">
                                                    {data.companies.map(c => (
                                                        <span key={c.company_id}
                                                            className="rounded-md bg-cyan-50 px-1.5 py-0.5 text-[11px] font-semibold text-cyan-700">
                                                            {toTitleCase(c.company_name)}
                                                        </span>
                                                    ))}
                                                </div>
                                            ) : (
                                                <p className="font-semibold text-slate-700">{toTitleCase(data.company_name) || "—"}</p>
                                            )}
                                        </div>
                                        {(data.outlet_name || data.companies?.some(c => Number(c.company_id) === 5) || Number(data.company_id) === 5) && (
                                            <div>
                                                <p className="text-[11px] text-slate-400 uppercase">Outlet</p>
                                                {data.outlets?.length > 1 ? (
                                                    <div className="flex flex-wrap gap-1 mt-0.5">
                                                        {data.outlets.map(o => (
                                                            <span key={o.outlet_id}
                                                                className="rounded-md bg-cyan-50 px-1.5 py-0.5 text-[11px] font-semibold text-cyan-700">
                                                                {toTitleCase(o.outlet_name)}
                                                            </span>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <p className="font-semibold text-slate-700">
                                                        {data.outlet_name ? toTitleCase(data.outlet_name) : "Seluruh Outlet"}
                                                    </p>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* barang */}
                            <div className="bg-white rounded-xl border border-slate-200/70 shadow-sm shadow-slate-200/50 p-4 space-y-3 text-sm">
                                {canEditGA && (
                                    <div className="flex justify-end -mb-1">
                                        {!itemEditOpen ? (
                                            <button onClick={openItemEdit}
                                                className="text-xs text-violet-600 hover:text-violet-700 font-semibold hover:underline">
                                                Edit Barang
                                            </button>
                                        ) : (
                                            <button onClick={() => setItemEditOpen(false)}
                                                className="text-xs text-slate-500 hover:text-slate-700 font-semibold hover:underline">
                                                Batal
                                            </button>
                                        )}
                                    </div>
                                )}
                                {itemEditOpen ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div className="sm:col-span-3">
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Nama Barang <span className="text-rose-500">*</span></label>
                                            <input className="w-full rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-violet-200"
                                                value={itemForm.nama_barang} maxLength={255}
                                                onChange={e => setItemField("nama_barang", e.target.value)}
                                                placeholder="Contoh: Vacuum Cleaner Hyla" />
                                        </div>
                                        <div className="sm:col-span-3">
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Deskripsi</label>
                                            <textarea rows={2} className="w-full rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-violet-200 resize-none"
                                                value={itemForm.deskripsi}
                                                onChange={e => setItemField("deskripsi", e.target.value)}
                                                placeholder="Spesifikasi, ukuran, warna, atau detail lain (opsional)..." />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Merk</label>
                                            <input className="w-full rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-violet-200"
                                                value={itemForm.merk}
                                                onChange={e => setItemField("merk", e.target.value)}
                                                placeholder="Contoh: Hyla (opsional)" />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Jumlah <span className="text-rose-500">*</span></label>
                                            <input type="number" min={0.01} step="0.01"
                                                className="w-full rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-violet-200"
                                                value={itemForm.qty}
                                                onChange={e => setItemField("qty", e.target.value)}
                                                placeholder="Contoh: 1" />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Satuan</label>
                                            <select className="w-full rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-violet-200"
                                                value={itemForm.satuan_id}
                                                onChange={e => setItemField("satuan_id", e.target.value)}>
                                                <option value="">— Pilih —</option>
                                                {/* satuan lama tetap tampil walau list belum termuat */}
                                                {itemForm.satuan_id && !satuanOptions.some(s => String(s.satuan_id) === itemForm.satuan_id) && (
                                                    <option value={itemForm.satuan_id}>{data.satuan_name || "Satuan saat ini"}</option>
                                                )}
                                                {satuanOptions.map(s => (
                                                    <option key={s.satuan_id} value={s.satuan_id}>{s.satuan_name}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="sm:col-span-3">
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Estimasi Harga Satuan</label>
                                            <div className="relative">
                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">Rp</span>
                                                <input inputMode="numeric"
                                                    className="w-full rounded-lg border border-violet-200 bg-white pl-9 pr-3 py-1.5 text-sm tabular-nums outline-none focus:ring-2 focus:ring-violet-200"
                                                    value={itemForm.estimasi_harga} placeholder="0"
                                                    onChange={e => setItemField("estimasi_harga", formatRupiah(e.target.value))} />
                                            </div>
                                            {Number(stripRupiah(itemForm.estimasi_harga)) > 0 && Number(itemForm.qty) > 1 && (
                                                <p className="text-[10px] text-slate-500 mt-0.5">
                                                    Total estimasi: {formatRp(Number(stripRupiah(itemForm.estimasi_harga)) * Number(itemForm.qty))}
                                                </p>
                                            )}
                                        </div>
                                        <div className="sm:col-span-3">
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Alasan Pembelian <span className="text-rose-500">*</span></label>
                                            <textarea rows={2} className="w-full rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-violet-200 resize-none"
                                                value={itemForm.alasan_pembelian}
                                                onChange={e => setItemField("alasan_pembelian", e.target.value)}
                                                placeholder="Kenapa barang ini dibutuhkan? Contoh: pertambahan alat, pengganti yang rusak..." />
                                        </div>
                                        <div className="sm:col-span-3 flex justify-end gap-2 pt-2 border-t border-slate-100">
                                            <button onClick={doUpdateItem}
                                                disabled={acting || !itemForm.nama_barang?.trim() || !(Number(itemForm.qty) > 0) || !itemForm.alasan_pembelian?.trim()}
                                                className="rounded-lg bg-violet-600 px-3 py-1 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50 transition">
                                                {acting ? "Menyimpan..." : "Simpan"}
                                            </button>
                                        </div>
                                    </div>
                                ) : (<>
                                <div>
                                    <p className="text-[11px] text-slate-400 uppercase">Nama Barang</p>
                                    <p className="font-semibold text-slate-800">{toTitleCase(data.nama_barang)}</p>
                                </div>
                                {data.deskripsi && (
                                    <div>
                                        <p className="text-[11px] text-slate-400 uppercase">Deskripsi</p>
                                        <p className="text-slate-600">{data.deskripsi}</p>
                                    </div>
                                )}
                                <div className="grid grid-cols-3 gap-3">
                                    {data.merk && (
                                        <div>
                                            <p className="text-[11px] text-slate-400 uppercase">Merk</p>
                                            <p className="font-semibold text-slate-700">{toTitleCase(data.merk)}</p>
                                        </div>
                                    )}
                                    <div>
                                        <p className="text-[11px] text-slate-400 uppercase">Jumlah</p>
                                        <p className="font-semibold text-slate-700">{Number(data.qty)} {data.satuan_name || ""}</p>
                                    </div>
                                    {data.estimasi_harga && (
                                        <div>
                                            <p className="text-[11px] text-slate-400 uppercase">Harga Satuan</p>
                                            <p className="font-semibold text-emerald-700">{formatRp(data.estimasi_harga)}</p>
                                        </div>
                                    )}
                                </div>
                                {/* Total Estimasi — tampil jika qty > 1 dan ada harga */}
                                {data.estimasi_harga && Number(data.qty) > 1 && (
                                    <div className="bg-emerald-50 rounded-lg px-3 py-2 border border-emerald-100">
                                        <p className="text-[11px] text-emerald-600 uppercase">Total Estimasi</p>
                                        <p className="font-bold text-emerald-700 text-base">
                                            {formatRp(Number(data.estimasi_harga) * Number(data.qty))}
                                            <span className="text-[11px] text-emerald-500 font-normal ml-1.5">
                                                ({Number(data.qty)} × {formatRp(data.estimasi_harga)})
                                            </span>
                                        </p>
                                    </div>
                                )}
                                <div>
                                    <p className="text-[11px] text-slate-400 uppercase">Alasan Pembelian</p>
                                    <p className="text-slate-600">{data.alasan_pembelian}</p>
                                </div>
                                </>)}
                                {/* Link referensi dari karyawan (tampil sebelum GA approve) */}
                                {status < 4 && (data.link_url || data.link_title) && (
                                    <div className="border-t border-slate-100 pt-3">
                                        <p className="text-[11px] text-slate-400 uppercase mb-1">Link Referensi (dari Pengaju)</p>
                                        <p className="font-semibold text-slate-700">{data.link_title || "—"}</p>
                                        {data.link_url && (
                                            <a href={ensureAbsoluteUrl(data.link_url)} target="_blank" rel="noopener noreferrer"
                                                className="text-xs text-emerald-600 hover:underline break-all">{data.link_url}</a>
                                        )}
                                    </div>
                                )}
                                {/* Info Pembayaran (tampil setelah pembayaran) */}
                                {status >= 6 && status !== 9 && (
                                     <div className="border-t border-slate-100 pt-3 space-y-3">
                                         <div className="flex items-center justify-between">
                                             <p className="text-[11px] text-slate-400 uppercase font-semibold">Info Pembayaran</p>
                                             {myIsFinance && !editPayOpen && (
                                                 <button onClick={() => {
                                                     setEditPayOpen(true);
                                                     setPaidQty(String(Number(data.paid_qty) || approvedQty || ""));
                                                     setPayNB(formatRupiah(String(data.nominal_bayar || 0)));
                                                     setPayAdminFee(data.admin_fee ? formatRupiah(String(data.admin_fee)) : "");
                                                     setPayClass(
                                                         (data.classifications || []).length
                                                             ? data.classifications.map(c => String(c.id))
                                                             : (data.classification_id ? [String(data.classification_id)] : [])
                                                     );
                                                     setPayClassSplits(Object.fromEntries(
                                                         (data.classifications || [])
                                                             .filter(c => c.nominal)
                                                             .map(c => [String(c.id), formatRupiah(String(c.nominal))])
                                                     ));
                                                     setPayAlloc(Object.fromEntries(
                                                         (data.allocations || [])
                                                             .filter(a => a.nominal)
                                                             .map(a => [allocKey(a.classification_id, a.company_id, a.outlet_id), formatRupiah(String(a.nominal))])
                                                     ));
                                                     setPayQty(Object.fromEntries(
                                                         (data.allocations || [])
                                                             .filter(a => a.qty != null)
                                                             .map(a => [qtyKey(a.company_id, a.outlet_id), String(Number(a.qty))])
                                                     ));
                                                     setPayMethod(data.payment_method || "");
                                                     setPayItems(prItemsToRows(data.items));
                                                     api("/pengajuan/classifications").then(r => setClassificationList(r.data || [])).catch(() => {});
                                                 }} className="text-xs text-cyan-600 hover:text-cyan-700 font-semibold hover:underline">
                                                     Edit Info
                                                 </button>
                                             )}
                                         </div>
                                         
                                         {editPayOpen ? (
                                             <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-cyan-50/20 border border-dashed border-cyan-200 rounded-xl p-3 text-sm">
                                                 <div>
                                                     <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Nominal Bayar <span className="text-rose-500">*</span></label>
                                                     <div className="relative">
                                                         <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">Rp</span>
                                                         <input
                                                             className="w-full rounded-lg border border-cyan-200 bg-white pl-9 pr-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-cyan-200 tabular-nums"
                                                             value={payNominalBayar}
                                                             inputMode="numeric"
                                                             onChange={e => setPayNB(formatRupiah(e.target.value))}
                                                             placeholder="0" />
                                                     </div>
                                                 </div>
                                                 <div>
                                                     <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Biaya Admin (Opsional)</label>
                                                     <div className="relative">
                                                         <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">Rp</span>
                                                         <input
                                                             className="w-full rounded-lg border border-cyan-200 bg-white pl-9 pr-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-cyan-200 tabular-nums"
                                                             value={payAdminFee}
                                                             inputMode="numeric"
                                                             onChange={e => setPayAdminFee(formatRupiah(e.target.value))}
                                                             placeholder="0" />
                                                     </div>
                                                 </div>
                                                 <div>
                                                     <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Metode Pembayaran <span className="text-rose-500">*</span></label>
                                                     <select
                                                         className="w-full rounded-lg border border-cyan-200 bg-white px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-cyan-200"
                                                         value={payMethod} onChange={e => setPayMethod(e.target.value)}
                                                         disabled={isReimburse}>
                                                         <option value="">— Pilih —</option>
                                                         <option value="cash">Cash</option>
                                                         {!isReimburse && <option value="kredit">Kredit</option>}
                                                     </select>
                                                 </div>
                                                 {!isReimburse && (
                                                     <PaidQtyField value={paidQty} onChange={changePaidQty} inputClassName="py-1.5 text-xs"
                                                         requested={data.qty} approved={data.ga_qty} unit={data.satuan_name || ""} />
                                                 )}
                                                 <div className="sm:col-span-2">
                                                     <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Klasifikasi <span className="text-rose-500">*</span></label>
                                                     <ClassificationPicker
                                                         options={classificationList}
                                                         value={payClassification}
                                                         onChange={setPayClass}
                                                         custom={classCustom}
                                                         onCustomChange={setClassCustom}
                                                         onAddCustom={doAddClassification}
                                                         adding={classAdding}
                                                         splits={payClassSplits}
                                                         onSplitsChange={payTargets.length > 1 ? undefined : setPayClassSplits}
                                                         totalNominal={Number(stripRupiah(payNominalBayar)) || 0} />
                                                     <AllocationSplit
                                                         classIds={payClassification}
                                                         classOptions={classificationList}
                                                         targets={payTargets}
                                                         value={payAlloc}
                                                         onChange={setPayAlloc}
                                                         qtyValue={payQty}
                                                         onQtyChange={setPayQty}
                                                         prQty={prQty}
                                                         totalNominal={Number(stripRupiah(payNominalBayar)) || 0} />
                                                     <PayItemsEditor
                                                         classIds={payClassification}
                                                         classOptions={classificationList}
                                                         value={payItems}
                                                         onChange={setPayItems}
                                                         locked={payItemsLocked} />
                                                 </div>
                                                 <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-100">
                                                     <button onClick={() => { setEditPayOpen(false); setPayNB(""); setPayAdminFee(""); setPayClass([]); setPayClassSplits({}); setPayAlloc({}); setPayQty({}); setPayItems([]); setPayMethod(""); }}
                                                         className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 transition" disabled={acting}>
                                                         Batal
                                                     </button>
                                                     <button onClick={doUpdatePaymentInfo}
                                                         className="rounded-lg bg-cyan-600 px-3 py-1 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-50 transition" disabled={acting || !payNominalBayar || !payMethod || !payClassification.length || (!isReimburse && !(Number(paidQty) > 0))}>
                                                         {acting ? "Menyimpan..." : "Simpan"}
                                                     </button>
                                                 </div>
                                             </div>
                                         ) : (
                                             <div className="grid grid-cols-2 gap-3 text-sm">
                                                 <div>
                                                     <p className="text-[11px] text-slate-400 uppercase">
                                                         {data.payment_method === "kredit" ? "Total Tagihan Kredit" : "Nominal Bayar (Aktual)"}
                                                     </p>
                                                     <p className="font-bold text-cyan-700">{formatRp(data.nominal_bayar)}</p>
                                                 </div>
                                                 {data.admin_fee !== null && data.admin_fee !== undefined && (
                                                     <div>
                                                         <p className="text-[11px] text-slate-400 uppercase">Biaya Admin</p>
                                                         <p className="font-semibold text-slate-700">{formatRp(data.admin_fee)}</p>
                                                     </div>
                                                 )}
                                                 {!isReimburse && (
                                                     <div>
                                                         <p className="text-[11px] text-slate-400 uppercase">Qty Dibeli</p>
                                                         <p className="font-semibold text-slate-700">
                                                             {data.paid_qty != null ? `${fmtQty(data.paid_qty)} ${data.satuan_name || ""}` : "—"}
                                                         </p>
                                                         {data.paid_qty != null && Number(data.paid_qty) !== approvedQty && (
                                                             <p className="text-[10px] font-semibold text-amber-600">
                                                                 {Number(data.ga_qty) ? "Disetujui" : "Diajukan"} {fmtQty(approvedQty)}
                                                             </p>
                                                         )}
                                                     </div>
                                                 )}
                                                 <div>
                                                     <p className="text-[11px] text-slate-400 uppercase">Metode Pembayaran</p>
                                                     <p className="font-semibold text-slate-700 uppercase">{data.payment_method || "—"}</p>
                                                 </div>
                                                 <div>
                                                     <p className="text-[11px] text-slate-400 uppercase">Klasifikasi</p>
                                                     {(data.classifications || []).length ? (
                                                         <div className="flex flex-wrap gap-1 mt-0.5">
                                                             {data.classifications.map(c => (
                                                                 <span key={c.id} className="rounded-md border border-cyan-200 bg-cyan-50 px-2 py-0.5 text-[11px] font-semibold text-cyan-700">
                                                                     {c.classification_name}
                                                                     {data.classifications.length > 1 && c.nominal
                                                                         ? <span className="ml-1 font-normal text-cyan-600/80">{formatRp(c.nominal)}</span>
                                                                         : null}
                                                                 </span>
                                                             ))}
                                                         </div>
                                                     ) : (
                                                         <p className="font-semibold text-slate-700">{data.classification_name || "—"}</p>
                                                     )}
                                                     {(data.allocations || []).length > 1 && (
                                                         <div className="mt-1.5 space-y-0.5">
                                                             {data.allocations.map(a => (
                                                                 <div key={allocKey(a.classification_id, a.company_id, a.outlet_id)} className="flex justify-between gap-2 text-[11px] text-slate-600">
                                                                     <span className="min-w-0 truncate">
                                                                         {a.classification_name} · {a.outlet_name || a.company_name}
                                                                         {a.qty != null && <span className="ml-1 font-semibold text-cyan-700">· Qty {fmtQty(a.qty)}</span>}
                                                                     </span>
                                                                     <span className="shrink-0 tabular-nums font-semibold">{formatRp(a.nominal)}</span>
                                                                 </div>
                                                             ))}
                                                         </div>
                                                     )}
                                                 </div>
                                                 {(data.items || []).length > 0 && (
                                                     <div className="col-span-2">
                                                         <p className="text-[11px] text-slate-400 uppercase">Item Pembelian → Gudang Sentral</p>
                                                         <div className="mt-1 divide-y divide-slate-100 rounded-lg border border-slate-200">
                                                             {data.items.map(it => {
                                                                 const tone = it.wh_status === "Diterima"
                                                                     ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                                                     : it.wh_status === "Ditolak"
                                                                         ? "border-rose-200 bg-rose-50 text-rose-700"
                                                                         : "border-amber-200 bg-amber-50 text-amber-700";
                                                                 return (
                                                                     <div key={it.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px]">
                                                                         <span className="min-w-0 truncate text-slate-700">
                                                                             <b>{it.item_name}</b> · {fmtQty(it.qty)} {it.unit || ""}
                                                                             {it.unit_price != null && <span className="text-slate-400"> × {formatRp(it.unit_price)}</span>}
                                                                             {it.wh_status === "Diterima" && Number(it.qty_received) !== Number(it.qty) && (
                                                                                 <span className="ml-1 text-amber-600">(diterima {fmtQty(it.qty_received)})</span>
                                                                             )}
                                                                         </span>
                                                                         <span className={`shrink-0 rounded-md border px-1.5 py-0.5 font-semibold ${tone}`}>
                                                                             {it.wh_status === "Menunggu" ? "Menunggu Diterima" : it.wh_status}
                                                                         </span>
                                                                     </div>
                                                                 );
                                                             })}
                                                         </div>
                                                     </div>
                                                 )}
                                             </div>
                                         )}
                                     </div>
                                 )}
                            </div>

                            {/* reimburse-only */}
                            {data.type === "reimburse" && (
                                <div className="bg-white rounded-xl border border-slate-200/70 shadow-sm shadow-slate-200/50 p-4 grid grid-cols-2 gap-3 text-sm">
                                    <div>
                                        <p className="text-[11px] text-slate-400 uppercase">Bank</p>
                                        <p className="font-semibold text-slate-700">{toTitleCase(data.bank_name) || "—"}</p>
                                    </div>
                                    <div>
                                        <p className="text-[11px] text-slate-400 uppercase">No. Rekening</p>
                                        <p className="font-semibold text-slate-700 tabular-nums">{data.nomor_rekening || "—"}</p>
                                    </div>
                                    <div className="col-span-2">
                                        <p className="text-[11px] text-slate-400 uppercase">Atas Nama</p>
                                        <p className="font-semibold text-slate-700">{toTitleCase(data.atas_nama) || "—"}</p>
                                    </div>
                                </div>
                            )}

                            {/* attachments — klik untuk preview */}
                            {(attachments.length > 0 || canAddAtt) && (
                                <div className="bg-white rounded-xl border border-slate-200/70 shadow-sm shadow-slate-200/50 p-4">
                                    <p className="text-[11px] text-slate-400 uppercase mb-2">Lampiran ({attachments.length})</p>
                                    {attachments.length === 0 && (
                                        <p className="text-xs text-slate-400 italic">Belum ada lampiran.</p>
                                    )}
                                    <div className="grid grid-cols-2 gap-2">
                                        {attachments.map(a => {
                                            const ext = getExt(a.original_name || a.file_path);
                                            const isImg = isImageExt(ext);
                                            const isPdf = isPdfExt(ext);
                                            const canPreview = isImg || isPdf;
                                            const src = assetUrl(a.file_path);
                                            return (
                                                <div key={a.attachment_id}
                                                    className="rounded-lg border border-slate-200 overflow-hidden">
                                                    {/* thumbnail untuk gambar */}
                                                    {isImg && (
                                                        <div className="relative h-24 bg-slate-100 cursor-pointer"
                                                            onClick={() => openPreview(a)}>
                                                            <img src={src}
                                                                alt={a.original_name}
                                                                className="h-full w-full object-cover" />
                                                            <div className="absolute inset-0 flex items-center justify-center bg-black/0 hover:bg-black/20 transition">
                                                                <HiOutlineEye className="h-6 w-6 text-white opacity-0 hover:opacity-100 drop-shadow" />
                                                            </div>
                                                        </div>
                                                    )}
                                                    {/* bar bawah: nama + tombol aksi */}
                                                    <div className="flex items-center gap-2 px-3 py-2">
                                                        <div className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded",
                                                            isImg ? "bg-emerald-100 text-emerald-600" :
                                                                isPdf ? "bg-rose-100 text-rose-600" :
                                                                    "bg-slate-100 text-slate-500")}>
                                                            {isImg
                                                                ? <HiOutlineEye className="h-3.5 w-3.5" />
                                                                : isPdf
                                                                    ? <HiOutlineDocumentText className="h-3.5 w-3.5" />
                                                                    : <HiOutlineDocumentPlus className="h-3.5 w-3.5" />}
                                                        </div>
                                                        <span className="min-w-0 flex-1 truncate text-[11px] text-slate-600 font-medium">
                                                            {a.original_name || a.file_path}
                                                        </span>
                                                        <div className="flex items-center gap-1 shrink-0">
                                                            {canPreview && (
                                                                <button onClick={() => openPreview(a)}
                                                                    title="Preview"
                                                                    className="rounded p-1 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition">
                                                                    <HiOutlineEye className="h-3.5 w-3.5" />
                                                                </button>
                                                            )}
                                                            <a href={src} download={a.original_name}
                                                                title="Download"
                                                                className="rounded p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition">
                                                                <HiOutlineArrowDownTray className="h-3.5 w-3.5" />
                                                            </a>
                                                            {canDeleteAtt && (
                                                                <button onClick={() => doDeleteAttachment(a)} disabled={attBusy}
                                                                    title="Hapus lampiran"
                                                                    className="rounded p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition disabled:opacity-40">
                                                                    <HiOutlineXMark className="h-3.5 w-3.5" />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {canAddAtt && (
                                        <div className="mt-3 border-t border-slate-100 pt-3">
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                                                {attachments.length ? "Tambah / Ganti Lampiran" : "Tambah Lampiran"}
                                            </label>
                                            <input type="file" multiple accept=".jpg,.jpeg,.png,.webp,.pdf" disabled={attBusy}
                                                className="w-full rounded-lg border border-cyan-200 bg-white px-3 py-1.5 text-sm outline-none file:mr-2 file:rounded file:border-0 file:bg-cyan-100 file:px-2 file:py-1 file:text-xs file:font-semibold file:text-cyan-700 disabled:opacity-50"
                                                onChange={e => {
                                                    const incoming = Array.from(e.target.files || []).filter(f => f.size <= 10 * 1024 * 1024);
                                                    e.target.value = "";
                                                    if (incoming.length) doAddAttachments(incoming);
                                                }} />
                                            <p className="text-[10px] text-slate-400 mt-0.5">JPG/PNG/WEBP/PDF, maks 10 MB per file. Hapus lampiran = file terhapus permanen dari server.</p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* spv note */}
                            {data.spv_note && (
                                <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">
                                    <p className="text-[11px] font-semibold uppercase tracking-wide mb-1">Catatan Supervisor</p>
                                    <p>{data.spv_note}</p>
                                </div>
                            )}

                            {/* rejection */}
                            {status === 9 && data.rejection_reason && (
                                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                                    <p className="text-[11px] font-semibold uppercase tracking-wide mb-1">Alasan Penolakan</p>
                                    <p>{data.rejection_reason}</p>
                                </div>
                            )}

                            {/* GA info — tampil jika sudah status 4 */}
                            {status >= 4 && status !== 9 && (
                                <div className="bg-violet-50 rounded-xl border border-violet-200 p-4 space-y-3 text-sm">
                                    <div className="flex items-center justify-between">
                                        <p className="text-[11px] font-bold text-violet-600 uppercase tracking-widest">Hasil Review GA / PO</p>
                                        {canEditVendorGA && !gaOpen && (
                                            <button onClick={openGaPanel}
                                                className="text-xs text-violet-600 hover:text-violet-700 font-semibold hover:underline">
                                                Edit
                                            </button>
                                        )}
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        {data.vendor_mode === "vendor" && data.vendor && (
                                            <div className="col-span-2">
                                                <p className="text-[11px] text-slate-400 uppercase">Vendor / Supplier</p>
                                                <p className="font-semibold text-slate-800">{toTitleCase(data.vendor)}</p>
                                            </div>
                                        )}
                                        {data.vendor_mode === "link" && (
                                            <div className="col-span-2">
                                                <p className="text-[11px] text-slate-400 uppercase">Sumber (Link)</p>
                                                <p className="font-semibold text-slate-800">{data.link_title || "—"}</p>
                                                {data.link_url && (
                                                    <a href={ensureAbsoluteUrl(data.link_url)} target="_blank" rel="noopener noreferrer"
                                                        className="text-xs text-violet-600 hover:underline break-all">{data.link_url}</a>
                                                )}
                                            </div>
                                        )}
                                        {/* Fallback for old data without vendor_mode */}
                                        {!data.vendor_mode && data.vendor && (
                                            <div className="col-span-2">
                                                <p className="text-[11px] text-slate-400 uppercase">Vendor / Supplier</p>
                                                <p className="font-semibold text-slate-800">{toTitleCase(data.vendor)}</p>
                                            </div>
                                        )}
                                        {data.ga_qty && (
                                            <div>
                                                <p className="text-[11px] text-slate-400 uppercase">Qty Disetujui</p>
                                                <p className="font-semibold text-slate-800">{Number(data.ga_qty)} {data.satuan_name || ""}</p>
                                            </div>
                                        )}
                                        {data.ga_merk && (
                                            <div>
                                                <p className="text-[11px] text-slate-400 uppercase">Merk Dikonfirmasi</p>
                                                <p className="font-semibold text-slate-800">{toTitleCase(data.ga_merk)}</p>
                                            </div>
                                        )}
                                        {data.ga_note && (
                                            <div className="col-span-2">
                                                <p className="text-[11px] text-slate-400 uppercase">Catatan GA</p>
                                                <p className="text-slate-600">{data.ga_note}</p>
                                            </div>
                                        )}
                                        {data.ga_invoice && (
                                            <div className="col-span-2">
                                                <p className="text-[11px] text-slate-400 uppercase mb-1">Invoice / Dokumen GA</p>
                                                <button
                                                    onClick={() => {
                                                        const ext = getExt(data.ga_invoice);
                                                        const src = assetUrl(data.ga_invoice);
                                                        if (isImageExt(ext)) setPreview({ kind: "image", name: "Invoice GA", src, downloadUrl: src });
                                                        else if (isPdfExt(ext)) setPreview({ kind: "pdf", name: "Invoice GA", src, downloadUrl: src });
                                                        else window.open(src, "_blank", "noopener");
                                                    }}
                                                    className="inline-flex items-center gap-1 rounded-md bg-violet-50 border border-violet-200 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 hover:bg-violet-100 transition">
                                                    <HiOutlineEye className="h-3 w-3" />
                                                    Lihat Invoice GA
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Item inventori pilihan GA — sebelum dibayar (sesudahnya tampil di Info Pembayaran) */}
                            {!gaOpen && (data.ga_items || []).length > 0 && !(data.items || []).length && (
                                <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
                                    <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-indigo-700">Item Inventori (Pilihan GA)</p>
                                    <PurchaseItemsTable items={data.ga_items} variant="plan" />
                                </div>
                            )}

                            {/* GA review panel */}
                            {gaOpen && (
                                <div className="rounded-xl border-2 border-dashed border-violet-200 bg-violet-50/40 p-4 space-y-3">
                                    <p className="text-sm font-bold text-violet-700">{status === 4 ? "Edit Hasil Review GA" : "Review & Approve GA"}</p>
                                    <p className="text-[11px] text-slate-500">Qty dan Merk sudah terisi dari pengajuan. Ubah jika diperlukan.</p>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        {/* Vendor Mode */}
                                        <div className="sm:col-span-2">
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Vendor atau Link <span className="text-rose-500">*</span></label>
                                            <div className="flex gap-3">
                                                <label className="flex items-center gap-2 cursor-pointer">
                                                    <input type="radio" name="vendor_mode" value="vendor"
                                                        checked={gaVendorMode === "vendor"}
                                                        onChange={() => { setGaVendorMode("vendor"); setGaLinkUrl(""); setGaLinkTitle(""); }}
                                                        className="accent-violet-600" />
                                                    <span className="text-sm text-slate-700 font-medium">Vendor</span>
                                                </label>
                                                <label className="flex items-center gap-2 cursor-pointer">
                                                    <input type="radio" name="vendor_mode" value="link"
                                                        checked={gaVendorMode === "link"}
                                                        onChange={() => { setGaVendorMode("link"); setGaVendor(""); setGaVendorId(""); }}
                                                        className="accent-violet-600" />
                                                    <span className="text-sm text-slate-700 font-medium">Link</span>
                                                </label>
                                            </div>
                                        </div>

                                        {/* Vendor fields */}
                                        {gaVendorMode === "vendor" && (
                                            <div className="sm:col-span-2 space-y-2">
                                                <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Pilih atau Tulis Vendor</label>
                                                <select
                                                    className="w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200"
                                                    value={gaVendorId}
                                                    onChange={e => {
                                                        const val = e.target.value;
                                                        setGaVendorId(val);
                                                        if (val) {
                                                            const found = vendorList.find(v => v.key === val);
                                                            if (found) setGaVendor(found.nama_vendor);
                                                        } else {
                                                            setGaVendor("");
                                                        }
                                                    }}>
                                                    <option value="">— Pilih dari daftar (opsional) —</option>
                                                    <VendorOptions vendors={vendorList} />
                                                </select>
                                                <input className="w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200"
                                                    value={gaVendor} onChange={e => { setGaVendor(e.target.value); if (gaVendorId) setGaVendorId(""); }}
                                                    placeholder="Atau tulis nama vendor custom..." />
                                            </div>
                                        )}

                                        {/* Link fields */}
                                        {gaVendorMode === "link" && (
                                            <>
                                                <div>
                                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Judul Link <span className="text-rose-500">*</span></label>
                                                    <input className="w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200"
                                                        value={gaLinkTitle} onChange={e => setGaLinkTitle(e.target.value)}
                                                        placeholder="Contoh: Shopee, Tokopedia, Astro" />
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">URL Link <span className="text-rose-500">*</span></label>
                                                    <input className="w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200"
                                                        value={gaLinkUrl} onChange={e => setGaLinkUrl(e.target.value)}
                                                        placeholder="https://..." />
                                                </div>
                                            </>
                                        )}

                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Qty Disetujui</label>
                                            <input type="number" min={1} step="0.01"
                                                className="w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200"
                                                value={gaQty} onChange={e => setGaQty(e.target.value)}
                                                placeholder="Jumlah yang disetujui" />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Merk Dikonfirmasi</label>
                                            <input className="w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200"
                                                value={gaMerk} onChange={e => setGaMerk(e.target.value)}
                                                placeholder="Merk final (opsional)" />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Catatan</label>
                                            <textarea rows={2} value={gaNote} onChange={e => setGaNote(e.target.value)}
                                                className="w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-violet-200 resize-none"
                                                placeholder="Catatan tambahan untuk PO..." />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                                                Dokumen / Foto Invoice (Opsional)
                                            </label>
                                            <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf"
                                                className="w-full rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-sm outline-none file:mr-2 file:rounded file:border-0 file:bg-violet-100 file:px-2 file:py-1 file:text-xs file:font-semibold file:text-violet-700"
                                                onChange={e => {
                                                    setGaInvoiceFile(e.target.files?.[0] || null);
                                                    e.target.value = "";
                                                }} />
                                            {gaInvoiceFile && (() => {
                                                const ext = getExt(gaInvoiceFile.name);
                                                const isImg = isImageExt(ext);
                                                const url = isImg ? URL.createObjectURL(gaInvoiceFile) : null;
                                                return (
                                                    <div className="mt-2 flex items-center gap-2 rounded-lg border border-violet-100 bg-violet-50/40 px-2.5 py-1.5 animate-fade-in">
                                                        {isImg && url && (
                                                            <img src={url} alt={gaInvoiceFile.name} className="h-8 w-8 rounded object-cover shrink-0 cursor-pointer"
                                                                onClick={() => setPreview({ kind: "image", name: gaInvoiceFile.name, src: url, downloadUrl: url })} />
                                                        )}
                                                        {!isImg && (
                                                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-rose-100 text-rose-600 cursor-pointer"
                                                                onClick={() => {
                                                                    const pdfUrl = URL.createObjectURL(gaInvoiceFile);
                                                                    setPreview({ kind: "pdf", name: gaInvoiceFile.name, src: pdfUrl, downloadUrl: pdfUrl });
                                                                }}>
                                                                <HiOutlineDocumentText className="h-4 w-4" />
                                                            </div>
                                                        )}
                                                        <span className="flex-1 min-w-0 text-[11px] text-slate-600 font-medium truncate">{gaInvoiceFile.name}</span>
                                                        <button type="button" onClick={() => setGaInvoiceFile(null)}
                                                            className="rounded p-0.5 text-rose-500 hover:bg-rose-50 transition shrink-0">
                                                            <HiOutlineXMark className="h-3.5 w-3.5" />
                                                        </button>
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    </div>
                                    <GaItemsEditor value={gaItemRows} onChange={setGaItemRows} />
                                    <div className="flex justify-end gap-2">
                                        <button onClick={() => setGaOpen(false)}
                                            className="rounded-lg border border-slate-200 px-4 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition">
                                            Batal
                                        </button>
                                        <button onClick={doApproveGA} disabled={acting || !gaVendorMode || (gaVendorMode === "vendor" && !gaVendor.trim()) || (gaVendorMode === "link" && (!gaLinkUrl.trim() || !gaLinkTitle.trim()))}
                                            className="rounded-lg bg-violet-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50 transition">
                                            {acting ? "Memproses..." : status === 4 ? "Simpan Hasil Review" : "Approve & Terbitkan PO"}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Finance review panel */}
                            {finOpen && (
                                <div className="rounded-xl border-2 border-dashed border-orange-200 bg-orange-50/40 p-4 space-y-3">
                                    <p className="text-sm font-bold text-orange-700">
                                        {isReimburse ? "Approve Reimburse (SPV Finance)" : "Approve SPV Finance"}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                        {isReimburse
                                            ? "Setujui reimburse ini. BoD akan auto-approve. Setelah ini masuk antrian pembayaran."
                                            : "Tambahkan catatan jika diperlukan sebelum approve."}
                                    </p>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Catatan Finance</label>
                                        <textarea rows={3} value={finNote} onChange={e => setFinNote(e.target.value)}
                                            className="w-full rounded-lg border border-orange-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-200 resize-none"
                                            placeholder="Catatan / instruksi pembayaran (opsional)..." />
                                    </div>
                                    <div className="flex justify-end gap-2">
                                        <button onClick={() => { setFinOpen(false); setFinNote(""); }}
                                            className="rounded-lg border border-slate-200 px-4 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition">
                                            Batal
                                        </button>
                                        <button onClick={doApproveFinance} disabled={acting}
                                            className="rounded-lg bg-orange-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-orange-600 disabled:opacity-50 transition">
                                            {acting ? "Memproses..." : "Approve Finance"}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Payment panel — staff finance */}
                            {payOpen && (
                                <div className="rounded-xl border-2 border-dashed border-cyan-200 bg-cyan-50/40 p-4 space-y-3">
                                    <p className="text-sm font-bold text-cyan-700">
                                        {isReimburse ? "Proses Pembayaran & Selesaikan Reimburse" : "Proses Pembayaran"}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                        {isReimburse
                                            ? "Lampirkan bukti pembayaran untuk menyelesaikan reimburse. Pembayaran hanya cash (sekali bayar)."
                                            : "Isi klasifikasi, metode pembayaran, catatan, dan lampirkan bukti pembayaran."}
                                    </p>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                                                Waktu Pembayaran <span className="text-rose-500">*</span>
                                            </label>
                                            <input
                                                type="datetime-local"
                                                className="w-full rounded-lg border border-cyan-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-cyan-200"
                                                value={payPaidAt}
                                                onChange={e => setPayPaidAt(e.target.value)}
                                                onClick={() => { if (!payPaidAt) setPayPaidAt(nowDatetimeLocal()); }}
                                            />
                                            <p className="text-[10px] text-slate-400 mt-0.5">
                                                Tanggal &amp; jam aktual pembayaran dilakukan. Default ke sekarang jika dikosongkan.
                                            </p>
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Metode Pembayaran <span className="text-rose-500">*</span></label>
                                            <select
                                                className="w-full rounded-lg border border-cyan-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-cyan-200"
                                                value={payMethod} onChange={e => setPayMethod(e.target.value)}
                                                disabled={isReimburse}>
                                                <option value="">— Pilih —</option>
                                                <option value="cash">Cash</option>
                                                {!isReimburse && <option value="kredit">Kredit</option>}
                                            </select>
                                            {isReimburse && payMethod === "" && (
                                                <p className="text-[10px] text-amber-600 mt-0.5">Reimburse hanya cash</p>
                                            )}
                                        </div>
                                        {!isReimburse && (
                                            <PaidQtyField value={paidQty} onChange={changePaidQty}
                                                requested={data.qty} approved={data.ga_qty} unit={data.satuan_name || ""} />
                                        )}
                                        <div className="sm:col-span-2">
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Klasifikasi <span className="text-rose-500">*</span></label>
                                            <ClassificationPicker
                                                options={classificationList}
                                                value={payClassification}
                                                onChange={setPayClass}
                                                custom={classCustom}
                                                onCustomChange={setClassCustom}
                                                onAddCustom={doAddClassification}
                                                adding={classAdding}
                                                splits={payClassSplits}
                                                onSplitsChange={payTargets.length > 1 ? undefined : setPayClassSplits}
                                                totalNominal={Number(stripRupiah(payNominalBayar)) || 0} />
                                            <AllocationSplit
                                                classIds={payClassification}
                                                classOptions={classificationList}
                                                targets={payTargets}
                                                value={payAlloc}
                                                onChange={setPayAlloc}
                                                qtyValue={payQty}
                                                onQtyChange={setPayQty}
                                                prQty={prQty}
                                                totalNominal={Number(stripRupiah(payNominalBayar)) || 0} />
                                            <PayItemsEditor
                                                classIds={payClassification}
                                                classOptions={classificationList}
                                                value={payItems}
                                                onChange={setPayItems} />
                                        </div>
                                        {payMethod === "kredit" && (
                                            <>
                                                <div>
                                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Termin (Nilai) <span className="text-rose-500">*</span></label>
                                                    <input type="number" min={1}
                                                        className="w-full rounded-lg border border-cyan-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-cyan-200"
                                                        value={payTerminValue} onChange={e => setPayTV(e.target.value)}
                                                        placeholder="Contoh: 30" />
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Satuan Termin <span className="text-rose-500">*</span></label>
                                                    <select
                                                        className="w-full rounded-lg border border-cyan-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-cyan-200"
                                                        value={payTerminUnit} onChange={e => setPayTU(e.target.value)}>
                                                        <option value="">— Pilih —</option>
                                                        <option value="hari">Hari</option>
                                                        <option value="bulan">Bulan</option>
                                                        <option value="tahun">Tahun</option>
                                                    </select>
                                                </div>
                                            </>
                                        )}
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                                                {payMethod === "kredit" ? "Bukti PR / Invoice Awal" : "Bukti Pembayaran"} <span className="text-rose-500">*</span>
                                            </label>
                                            <input type="file" multiple accept=".jpg,.jpeg,.png,.webp,.pdf"
                                                className="w-full rounded-lg border border-cyan-200 bg-white px-3 py-1.5 text-sm outline-none file:mr-2 file:rounded file:border-0 file:bg-cyan-100 file:px-2 file:py-1 file:text-xs file:font-semibold file:text-cyan-700"
                                                onChange={e => {
                                                    const incoming = Array.from(e.target.files || []);
                                                    setPayFiles(prev => [...prev, ...incoming.filter(f => f.size <= 10 * 1024 * 1024)]);
                                                    e.target.value = "";
                                                }} />
                                            {payMethod === "kredit" && (
                                                <p className="text-[10px] text-amber-600 mt-0.5">
                                                    Lampirkan dokumen pengakuan utang (invoice/PO supplier). Pembayaran aktual dicatat via menu Pelunasan.
                                                </p>
                                            )}
                                            {/* Preview file yang dipilih */}
                                            {payFiles.length > 0 && (
                                                <div className="mt-2 space-y-1.5">
                                                    {payFiles.map((f, idx) => {
                                                        const ext = getExt(f.name);
                                                        const isImg = isImageExt(ext);
                                                        const url = isImg ? URL.createObjectURL(f) : null;
                                                        return (
                                                            <div key={idx} className="flex items-center gap-2 rounded-lg border border-cyan-100 bg-cyan-50/40 px-2.5 py-1.5">
                                                                {isImg && url && (
                                                                    <img src={url} alt={f.name} className="h-8 w-8 rounded object-cover shrink-0 cursor-pointer"
                                                                        onClick={() => setPreview({ kind: "image", name: f.name, src: url, downloadUrl: url })} />
                                                                )}
                                                                {!isImg && (
                                                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-rose-100 text-rose-600 cursor-pointer"
                                                                        onClick={() => {
                                                                            const pdfUrl = URL.createObjectURL(f);
                                                                            setPreview({ kind: "pdf", name: f.name, src: pdfUrl, downloadUrl: pdfUrl });
                                                                        }}>
                                                                        <HiOutlineDocumentText className="h-4 w-4" />
                                                                    </div>
                                                                )}
                                                                <span className="flex-1 min-w-0 text-[11px] text-slate-600 font-medium truncate">{f.name}</span>
                                                                <button type="button" onClick={() => setPayFiles(prev => prev.filter((_, i) => i !== idx))}
                                                                    className="rounded p-0.5 text-rose-500 hover:bg-rose-50 transition shrink-0">
                                                                    <HiOutlineXMark className="h-3.5 w-3.5" />
                                                                </button>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                                                {payMethod === "kredit" ? "Total Tagihan Kredit" : "Nominal Bayar (Aktual)"}
                                            </label>
                                            <div className="relative">
                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">Rp</span>
                                                <input
                                                    className="w-full rounded-lg border border-cyan-200 bg-white pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-cyan-200 tabular-nums"
                                                    value={payNominalBayar}
                                                    inputMode="numeric"
                                                    onChange={e => setPayNB(formatRupiah(e.target.value))}
                                                    placeholder="0" />
                                            </div>
                                            <p className="text-[10px] text-slate-400 mt-0.5">
                                                {payMethod === "kredit"
                                                    ? "Total yang harus dibayar (target). Cicilan dicatat di menu Pelunasan."
                                                    : "Masukkan nominal aktual yang dibayarkan."}
                                            </p>
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                                                Biaya Admin (Opsional)
                                            </label>
                                            <div className="relative">
                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">Rp</span>
                                                <input
                                                    className="w-full rounded-lg border border-cyan-200 bg-white pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-cyan-200 tabular-nums"
                                                    value={payAdminFee}
                                                    inputMode="numeric"
                                                    onChange={e => setPayAdminFee(formatRupiah(e.target.value))}
                                                    placeholder="0" />
                                            </div>
                                            <p className="text-[10px] text-slate-400 mt-0.5">
                                                Biaya administrasi transfer/pembayaran (jika ada).
                                            </p>
                                        </div>
                                        <div className="sm:col-span-2">
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Catatan Pembayaran</label>
                                            <textarea rows={2} value={payNote} onChange={e => setPayNote(e.target.value)}
                                                className="w-full rounded-lg border border-cyan-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-cyan-200 resize-none"
                                                placeholder="Catatan tambahan (opsional)..." />
                                        </div>
                                    </div>
                                    <div className="flex justify-end gap-2">
                                        <button onClick={() => { setPayOpen(false); setPayClass([]); setPayClassSplits({}); setPayAlloc({}); setPayQty({}); setPayNote(""); setPayFiles([]); setPayMethod(""); setPayTV(""); setPayTU(""); setPayNB(""); setPayAdminFee(""); setPayPaidAt(""); setClassificationList([]); }}
                                            className="rounded-lg border border-slate-200 px-4 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition">
                                            Batal
                                        </button>
                                        <button onClick={doPayment} disabled={acting || !payClassification.length || !payMethod || !payFiles.length || (!isReimburse && !(Number(paidQty) > 0)) || (payMethod === "kredit" && (!payTerminValue || !payTerminUnit))}
                                            className="rounded-lg bg-cyan-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-50 transition">
                                            {acting ? "Memproses..." : isReimburse ? "Bayar & Selesaikan" : "Konfirmasi Pembayaran"}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Complete panel — karyawan upload invoice */}
                            {completeOpen && (
                                <div className="rounded-xl border-2 border-dashed border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
                                    <p className="text-sm font-bold text-emerald-700">Selesaikan Pengajuan</p>
                                    <p className="text-[11px] text-slate-500">Lampirkan invoice/bukti pembelian untuk menyelesaikan proses pengajuan.</p>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Invoice / Bukti Pembelian <span className="text-rose-500">*</span></label>
                                        <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf"
                                            className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-sm outline-none file:mr-2 file:rounded file:border-0 file:bg-emerald-100 file:px-2 file:py-1 file:text-xs file:font-semibold file:text-emerald-700"
                                            onChange={e => setInvoiceFile(e.target.files?.[0] || null)} />
                                    </div>
                                    <div className="flex justify-end gap-2">
                                        <button onClick={() => { setCompleteOpen(false); setInvoiceFile(null); }}
                                            className="rounded-lg border border-slate-200 px-4 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition">
                                            Batal
                                        </button>
                                        <button onClick={doComplete} disabled={acting || !invoiceFile}
                                            className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition">
                                            {acting ? "Memproses..." : "Selesaikan"}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* timeline */}
                            {logs.length > 0 && (
                                <div className="bg-white rounded-xl border border-slate-200/70 shadow-sm shadow-slate-200/50 p-4">
                                    <div className="flex items-center justify-between mb-4">
                                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Riwayat</p>
                                        <span className="text-[11px] text-slate-400">{logs.filter(l => l.action !== "skip_ga").length} langkah</span>
                                    </div>
                                    <ol className="relative">
                                        {(() => {
                                            const LOG_META = {
                                                created: { label: isReimburse ? "Reimburse diajukan" : "Pengajuan diajukan", icon: HiOutlinePaperAirplane, tone: "blue" },
                                                approved_spv: { label: "Disetujui SPV Departemen", icon: HiOutlineCheck, tone: "green" },
                                                approved_ga: { label: "Disetujui General Affair", icon: HiOutlineCheck, tone: "green" },
                                                ga_filled: { label: "Data GA dilengkapi", icon: HiOutlineClipboardDocumentCheck, tone: "slate" },
                                                approved_finance: { label: "Disetujui SPV Finance", icon: HiOutlineCheck, tone: "green" },
                                                approved_bod: { label: "Disetujui Direktur", icon: HiOutlineCheck, tone: "green" },
                                                paid: { label: isReimburse ? "Dibayar & diselesaikan" : "Dibayar", icon: HiOutlineBanknotes, tone: "cyan" },
                                                update_payment: { label: "Info pembayaran diubah", icon: HiOutlinePencilSquare, tone: "slate" },
                                                completed: { label: "Selesai", icon: HiOutlineFlag, tone: "done" },
                                                rejected: { label: "Ditolak", icon: HiOutlineXMark, tone: "red" },
                                                rejected_ga: { label: "Ditolak General Affair", icon: HiOutlineXMark, tone: "red" },
                                                rejected_finance: { label: "Ditolak Finance", icon: HiOutlineXMark, tone: "red" },
                                                rejected_payment: { label: "Pembayaran ditolak Staff Finance", icon: HiOutlineXMark, tone: "red" },
                                                updated: { label: "Diperbarui", icon: HiOutlinePencilSquare, tone: "slate" },
                                                corrected: { label: "Koreksi sistem", icon: HiOutlinePencilSquare, tone: "slate" },
                                                deleted: { label: "Dihapus", icon: HiOutlineTrash, tone: "red" },
                                            };
                                            const TONE = {
                                                blue: "bg-blue-100 text-blue-600", green: "bg-emerald-100 text-emerald-600", cyan: "bg-cyan-100 text-cyan-600",
                                                red: "bg-rose-100 text-rose-600", slate: "bg-slate-100 text-slate-500", done: "bg-emerald-500 text-white",
                                            };
                                            const titleCase = (x) => String(x || "").toLowerCase().replace(/(?:^|\s)\S/g, c => c.toUpperCase());
                                            // skip_ga digabung sebagai keterangan pada langkah sebelumnya (bukan langkah sendiri)
                                            const items = [];
                                            let afterReject = false;
                                            for (const l of logs) {
                                                if (l.action === "skip_ga" && items.length) { items[items.length - 1].skipGa = l.note; continue; }
                                                const m = LOG_META[l.action] || { label: l.action, icon: HiOutlineCheck, tone: "slate" };
                                                let label = m.label;
                                                if (l.action === "updated" && afterReject) { label = "Diperbaiki & diajukan ulang"; afterReject = false; }
                                                if (String(l.action).startsWith("rejected")) afterReject = true;
                                                items.push({ ...l, meta: { ...m, label }, auto: /otomatis/i.test(l.note || "") });
                                            }
                                            return items.map((l, i) => {
                                                const Icon = l.meta.icon;
                                                const logDate = new Date(l.logged_at);
                                                const ok = !Number.isNaN(logDate.getTime());
                                                const dateStr = ok ? logDate.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "—";
                                                const timeStr = ok ? logDate.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "";
                                                const prevDay = i > 0 ? new Date(items[i - 1].logged_at).toDateString() : null;
                                                const showDay = ok && logDate.toDateString() !== prevDay;
                                                const isReject = l.meta.tone === "red";
                                                const notes = String(l.note || "").split(" | ").map(x => x.trim()).filter(Boolean);

                                                let proofPath = null;
                                                if (l.action === "paid" && data.payment_proof_path) proofPath = data.payment_proof_path;
                                                if (l.action === "completed" && data.invoice_proof_path) proofPath = data.invoice_proof_path;

                                                return (
                                                    <li key={l.log_id} className="relative">
                                                        {showDay && (
                                                            <div className="mb-2 ml-11 text-[10px] font-bold uppercase tracking-wider text-slate-400">{dateStr}</div>
                                                        )}
                                                        <div className="relative flex gap-3 pb-4">
                                                            {i < items.length - 1 && <span className="absolute left-[15px] top-8 bottom-0 w-0.5 bg-slate-100" />}
                                                            <span className={cn("relative z-[1] grid h-8 w-8 shrink-0 place-items-center rounded-full ring-4 ring-white", TONE[l.meta.tone])}>
                                                                <Icon className="h-4 w-4" />
                                                            </span>
                                                            <div className={cn("min-w-0 flex-1 rounded-lg px-3 py-2", isReject ? "bg-rose-50/70 border border-rose-100" : "bg-slate-50/70 border border-slate-100")}>
                                                                <div className="flex items-start justify-between gap-2">
                                                                    <p className={cn("text-[13px] font-bold", isReject ? "text-rose-700" : "text-slate-800")}>{l.meta.label}</p>
                                                                    <span className="shrink-0 text-[11px] tabular-nums text-slate-400">{timeStr}</span>
                                                                </div>
                                                                <p className="text-[11.5px] text-slate-500">
                                                                    {l.auto ? "Otomatis oleh sistem" : <>oleh <span className="font-semibold text-slate-600">{titleCase(l.by_name) || "Sistem"}</span></>}
                                                                </p>
                                                                {notes.length > 0 && (
                                                                    <div className="mt-1.5 space-y-0.5">
                                                                        {notes.map((x, j) => (
                                                                            <p key={j} className={cn("text-[12px] leading-snug", isReject ? "text-rose-700" : "text-slate-600")}>
                                                                                {isReject && j === 0 ? <><span className="font-semibold">Alasan:</span> {x}</> : x}
                                                                            </p>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                                {(l.skipGa || l.auto || proofPath) && (
                                                                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                                                        {l.skipGa && (
                                                                            <span title={l.skipGa} className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-700">
                                                                                <HiOutlineForward className="h-3 w-3" /> Lewati GA
                                                                            </span>
                                                                        )}
                                                                        {l.auto && (
                                                                            <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10.5px] font-semibold text-slate-500">Otomatis</span>
                                                                        )}
                                                                        {proofPath && (
                                                                            <button
                                                                                onClick={() => {
                                                                                    const ext = getExt(proofPath);
                                                                                    const src = assetUrl(proofPath);
                                                                                    if (isImageExt(ext)) setPreview({ kind: "image", name: l.action === "paid" ? "Bukti Pembayaran" : "Invoice", src, downloadUrl: src });
                                                                                    else if (isPdfExt(ext)) setPreview({ kind: "pdf", name: l.action === "paid" ? "Bukti Pembayaran" : "Invoice", src, downloadUrl: src });
                                                                                    else window.open(src, "_blank", "noopener");
                                                                                }}
                                                                                className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 hover:bg-emerald-100 transition">
                                                                                <HiOutlineEye className="h-3 w-3" />
                                                                                {l.action === "paid" ? "Bukti bayar" : "Invoice"}
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </li>
                                                );
                                            });
                                        })()}
                                    </ol>
                                </div>
                            )}

                            {/* SPV approval note panel */}
                            {spvNoteOpen && (
                                <div className="rounded-xl border-2 border-dashed border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
                                    <p className="text-sm font-bold text-emerald-700">Approve Supervisor</p>
                                    <p className="text-[11px] text-slate-500">Tambahkan catatan jika diperlukan (opsional).</p>
                                    {canChooseGa && (
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Approval GA</label>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                <label className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-sm transition ${spvRequiresGa === "1" ? "border-emerald-400 bg-white ring-2 ring-emerald-200" : "border-slate-200 bg-white/60"}`}>
                                                    <input type="radio" name="spv_requires_ga" value="1" checked={spvRequiresGa === "1"} onChange={() => setSpvRequiresGa("1")} className="mt-0.5" />
                                                    <span><span className="font-semibold text-slate-700">Butuh approval GA</span><span className="block text-[11px] text-slate-400">Review GA → SPV Finance</span></span>
                                                </label>
                                                <label className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-sm transition ${spvRequiresGa === "0" ? "border-cyan-400 bg-white ring-2 ring-cyan-200" : "border-slate-200 bg-white/60"}`}>
                                                    <input type="radio" name="spv_requires_ga" value="0" checked={spvRequiresGa === "0"} onChange={() => setSpvRequiresGa("0")} className="mt-0.5" />
                                                    <span><span className="font-semibold text-slate-700">Tanpa approval GA</span><span className="block text-[11px] text-slate-400">Skip GA → langsung SPV Finance</span></span>
                                                </label>
                                            </div>
                                        </div>
                                    )}
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">Catatan Supervisor</label>
                                        <textarea rows={3} value={spvNote} onChange={e => setSpvNote(e.target.value)}
                                            className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-200 resize-none"
                                            placeholder="Catatan persetujuan (opsional)..." />
                                    </div>
                                    <div className="flex justify-end gap-2">
                                        <button onClick={() => { setSpvNoteOpen(false); setSpvNote(""); }}
                                            className="rounded-lg border border-slate-200 px-4 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition">
                                            Batal
                                        </button>
                                        <button onClick={() => { doApprove({ requiresGa: canChooseGa ? spvRequiresGa : undefined }); setSpvNoteOpen(false); }} disabled={acting}
                                            className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition">
                                            {acting ? "Memproses..." : "Approve"}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* reject panel (shared for SPV/BOD and GA) */}
                            {rejectOpen && (
                                <div className="rounded-xl border-2 border-dashed border-rose-200 bg-rose-50/40 p-4 space-y-3">
                                    <p className="text-sm font-semibold text-rose-700">Alasan Penolakan</p>
                                    <textarea rows={3} value={rejectReason} onChange={e => setRejectReason(e.target.value)}
                                        className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-rose-200 resize-none"
                                        placeholder="Tuliskan alasan penolakan secara jelas..." />
                                    <div className="flex justify-end gap-2">
                                        <button onClick={() => { setRejectOpen(false); setRejectReason(""); }}
                                            className="rounded-lg border border-slate-200 px-4 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition">
                                            Batal
                                        </button>
                                        <button onClick={canRejectPayment ? doRejectPayment : canRejectFinance ? doRejectFinance : canRejectGA ? doRejectGA : doReject} disabled={acting}
                                            className="rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50 transition">
                                            {acting ? "Memproses..." : "Tolak Pengajuan"}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {data && !rejectOpen && !gaOpen && !finOpen && !payOpen && !completeOpen && !spvNoteOpen && (canApproveSpv || canApproveBod || canReject || canRejectPayment || canApproveGA || canRejectGA || canApproveFinance || canRejectFinance || canPayment || canComplete || canEditVendorGA) && (
                        <div className="border-t border-slate-200 px-6 py-4 flex justify-end gap-2 bg-white flex-wrap">
                            {(canReject || canRejectGA || canRejectFinance || canRejectPayment) && (
                                <button onClick={() => setRejectOpen(true)}
                                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 transition">
                                    Tolak
                                </button>
                            )}
                            {canComplete && (
                                <button onClick={() => setCompleteOpen(true)}
                                    className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition">
                                    Upload Invoice & Selesaikan
                                </button>
                            )}
                            {canPayment && (
                                <button onClick={() => {
                                    setPayOpen(true);
                                    setPaidQty(String(approvedQty || ""));
                                    setPayNB("");
                                    setPayAdminFee("");
                                    setPayAlloc({});
                                    setPayQty({});
                                    api("/pengajuan/classifications").then(r => {
                                        const list = r.data || [];
                                        setClassificationList(list);
                                        if (isReimburse) {
                                            const exp = list.find(c => c.classification_name?.toLowerCase() === "expense");
                                            if (exp) setPayClass([String(exp.id)]);
                                        } else if ((data.ga_items || []).length && !(data.items || []).length) {
                                            // Isian awal dari item pilihan GA: klasifikasi = induk item
                                            const pre = payPrefillFromGa(data.ga_items, list);
                                            if (pre.classIds.length) setPayClass(pre.classIds);
                                            setPayItems(pre.rows);
                                        }
                                    }).catch(() => {});
                                    if (isReimburse) { setPayMethod("cash"); }
                                }}
                                    className="rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-cyan-700 transition">
                                    {isReimburse ? "Bayar & Selesaikan" : "Proses Pembayaran"}
                                </button>
                            )}
                            {canApproveFinance && (
                                <button onClick={() => setFinOpen(true)}
                                    className="rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 transition">
                                    {isReimburse ? "Approve Reimburse" : "Approve Finance"}
                                </button>
                            )}
                            {canEditVendorGA && (
                                <button onClick={openGaPanel}
                                    className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 transition">
                                    {data.vendor_mode ? "Edit Hasil Review GA" : "Lengkapi Info Vendor"}
                                </button>
                            )}
                            {canApproveGA && (
                                <button onClick={openGaPanel}
                                    className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 transition">
                                    Review & Approve GA
                                </button>
                            )}
                            {canApproveSpv && (
                                <button onClick={() => { setSpvRequiresGa("1"); setSpvNoteOpen(true); }}
                                    className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition">
                                    Approve Supervisor
                                </button>
                            )}
                            {canApproveBod && (
                                <button onClick={doApprove} disabled={acting}
                                    className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition">
                                    {acting ? "Memproses..." : "Approve Direktur"}
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </>,
        document.body
    );
}
