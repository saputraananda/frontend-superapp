import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  HiOutlineMagnifyingGlass, HiOutlineTruck, HiOutlinePrinter,
  HiOutlineChevronLeft, HiOutlineChevronRight, HiOutlineXMark, HiOutlineDocumentText,
  HiOutlineBuildingOffice2, HiOutlineCube, HiOutlineArrowTopRightOnSquare, HiOutlineCheckCircle, HiOutlineEye,
  HiOutlineExclamationTriangle, HiOutlineClock, HiOutlineCalendarDays, HiOutlinePencilSquare,
} from "react-icons/hi2";
import { api, BASE_URL } from "../../../lib/api";
import exportSuratJalanKurangKirim from "../utils/exportSuratJalanKurangKirimLinen";
import HospitalSearchSelect from "./HospitalSearchSelect";

function cn(...c) { return c.filter(Boolean).join(" "); }

const toDateInput = (date) => {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const todayISO = () => toDateInput(new Date());
const fmtDate = (v) => {
  if (!v) return "-";
  const d = new Date(String(v).replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return v;
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(d);
};
const fmtDateTime = (v) => {
  if (!v) return "-";
  const d = new Date(String(v).replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return v;
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);
};
const signatureUrl = (sig) => {
  if (!sig) return null;
  if (/^(data:|https?:|blob:)/.test(sig)) return sig;
  const name = sig.split("/").pop();
  return `${(BASE_URL || "").replace(/\/$/, "")}/ikm/linen-transactions/signature-proxy?name=${encodeURIComponent(name)}`;
};
const linenNameOf = (it) =>
  it.hospital_linen_name || [it.linen_name, it.size_name, it.color_name, it.material_name].filter(Boolean).join(" ") || `Linen #${it.hospital_linen_id}`;

const PERIOD_MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const yearOptions = [2025, 2026, 2027];

function generatePages(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [1];
  if (current > 3) pages.push("...");
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) pages.push(i);
  if (current < total - 2) pages.push("...");
  pages.push(total);
  return pages;
}

const smallSel = "rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition hover:border-slate-300 focus:border-slate-400 focus:ring-2 focus:ring-slate-200";

// ─── Detail Surat Jalan (modal) ─────────────────────────────────────────────
function DetailModal({ deliveryId, onClose, onOpenTransaction }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    api(`/ikm/linen-transactions/kurang-kirim/deliveries/${deliveryId}`)
      .then((res) => {
        if (!alive) return;
        if (res.success) setData(res.data);
        else setError(res.message || "Gagal memuat detail");
      })
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [deliveryId]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", onKey); };
  }, [onClose]);

  const details = data?.details || [];
  const totalPcs = details.reduce((a, it) => a + Number(it.qty_delivered || 0), 0);
  const totalWeight = details.reduce((a, it) => a + Number(it.total_weight || Number(it.grammage || 0) * Number(it.qty_delivered || 0)), 0);
  const hasRoom = details.some((it) => it.room_name);

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-indigo-100 bg-indigo-50 text-indigo-600">
              <HiOutlineTruck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-mono text-base font-bold text-slate-800">{data?.surat_jalan_number || "Surat Jalan"}</h3>
              <p className="text-xs text-slate-400">{data ? `${data.hospital_name || "-"} · ${fmtDateTime(data.delivery_date)}` : "Memuat..."}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600">
            <HiOutlineXMark className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
          {!data && !error && (
            <div className="flex items-center justify-center py-16">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
            </div>
          )}
          {data && (
            <>
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 text-xs sm:grid-cols-4">
                {[
                  ["Rumah Sakit", data.hospital_name || "-"],
                  ["Form Asal", data.original_form_number || "-"],
                  ["Tanggal Pickup Asal", fmtDate(data.original_pickup_date)],
                  ["Tanggal Kirim", fmtDateTime(data.delivery_date)],
                  ["Valet", data.valet_name || "-"],
                  ["Penerima", data.recipient_name || "-"],
                  ["Petugas RS", data.hospital_staff || "-"],
                  ["No. Kendaraan", data.vehicle_number || "-"],
                ].map(([k, v]) => (
                  <div key={k}>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{k}</p>
                    <p className="mt-0.5 font-semibold text-slate-700">{v}</p>
                  </div>
                ))}
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="w-10 px-3 py-2.5 text-center">No</th>
                      <th className="px-3 py-2.5">Nama Linen</th>
                      {hasRoom && <th className="px-3 py-2.5">Ruangan</th>}
                      <th className="w-24 px-3 py-2.5 text-center">Jumlah (Pcs)</th>
                      <th className="w-28 px-3 py-2.5 text-center">Berat (Gram)</th>
                      <th className="px-3 py-2.5">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {details.map((it, i) => {
                      const w = Number(it.total_weight || Number(it.grammage || 0) * Number(it.qty_delivered || 0));
                      return (
                        <tr key={it.id || i}>
                          <td className="px-3 py-2 text-center tabular-nums text-slate-400">{i + 1}</td>
                          <td className="px-3 py-2 font-semibold text-slate-800">{linenNameOf(it)}</td>
                          {hasRoom && <td className="px-3 py-2 text-slate-600">{it.room_name || "—"}</td>}
                          <td className="px-3 py-2 text-center font-bold tabular-nums text-emerald-600">{Number(it.qty_delivered || 0)}</td>
                          <td className="px-3 py-2 text-center tabular-nums text-slate-600">{w > 0 ? w.toLocaleString("id-ID") : "—"}</td>
                          <td className="px-3 py-2 italic text-slate-500">{it.notes || "—"}</td>
                        </tr>
                      );
                    })}
                    {details.length === 0 && (
                      <tr><td colSpan={hasRoom ? 6 : 5} className="px-3 py-6 text-center italic text-slate-400">Tidak ada item.</td></tr>
                    )}
                  </tbody>
                  {details.length > 0 && (
                    <tfoot className="bg-slate-50 font-bold text-slate-700">
                      <tr>
                        <td className="px-3 py-2" colSpan={hasRoom ? 3 : 2}>Total</td>
                        <td className="px-3 py-2 text-center tabular-nums text-emerald-700">{totalPcs}</td>
                        <td className="px-3 py-2 text-center tabular-nums">{totalWeight > 0 ? totalWeight.toLocaleString("id-ID") : "—"}</td>
                        <td />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[["Valet IKM", data.signature_valet, data.valet_name], ["Petugas RS", data.signature_hospital, data.hospital_staff]].map(([label, sig, name]) => (
                  <div key={label} className="rounded-2xl border border-slate-200 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">TTD {label}</p>
                    <div className="mt-2 flex h-24 items-center justify-center rounded-xl border border-slate-100 bg-slate-50">
                      {sig ? <img src={signatureUrl(sig)} alt={`TTD ${label}`} className="max-h-full max-w-full object-contain" /> : <span className="text-xs italic text-slate-400">Belum TTD</span>}
                    </div>
                    <p className="mt-1.5 text-center text-xs font-semibold text-slate-700">{name || "-"}</p>
                  </div>
                ))}
              </div>
              {data.notes && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">Catatan: {data.notes}</p>}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-6 py-4">
          {data && (
            <>
              <button
                type="button"
                onClick={() => onOpenTransaction(data.transaction_id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                <HiOutlineArrowTopRightOnSquare className="h-4 w-4" />
                Buka Form Asal
              </button>
              <button
                type="button"
                onClick={() => exportSuratJalanKurangKirim(data, details)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <HiOutlinePrinter className="h-4 w-4" />
                Cetak Surat Jalan
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

// ─── Detail Sisa Kurang Kirim (modal) ───────────────────────────────────────
function PendingDetailModal({ txId, onClose, onOpenTransaction }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    api(`/ikm/linen-transactions/kurang-kirim/pending/${txId}`)
      .then((res) => {
        if (!alive) return;
        if (res.success) setData(res.data);
        else setError(res.message || "Gagal memuat detail");
      })
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [txId]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", onKey); };
  }, [onClose]);

  const details = data?.details || [];
  const hasRoom = details.some((it) => it.room_name);
  const sum = (k) => details.reduce((a, it) => a + Number(it[k] || 0), 0);

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-rose-100 bg-rose-50 text-rose-600">
              <HiOutlineExclamationTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">{data?.form_number || "Sisa Kurang Kirim"}</h3>
              <p className="text-xs text-slate-400">{data ? `${data.hospital_name || "-"} · Pickup ${fmtDateTime(data.pickup_date)}` : "Memuat..."}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600">
            <HiOutlineXMark className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
          {!data && !error && (
            <div className="flex items-center justify-center py-16">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
            </div>
          )}
          {data && (
            <>
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 text-xs sm:grid-cols-4">
                {[
                  ["Rumah Sakit", data.hospital_name || "-"],
                  ["Tanggal Pickup", fmtDateTime(data.pickup_date)],
                  ["Tanggal Pengantaran", fmtDateTime(data.delivery_date)],
                  ["Valet Pickup", data.user_pickup_name || "-"],
                ].map(([k, v]) => (
                  <div key={k}>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{k}</p>
                    <p className="mt-0.5 font-semibold text-slate-700">{v}</p>
                  </div>
                ))}
              </div>
              {data.draft_saved_at && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                  <HiOutlineClock className="h-4 w-4" />
                  Draft pengiriman tersimpan {fmtDateTime(data.draft_saved_at)}{data.draft_saved_by ? ` oleh ${data.draft_saved_by}` : ""} — belum TTD
                </div>
              )}

              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="w-10 px-3 py-2.5 text-center">No</th>
                      <th className="px-3 py-2.5">Nama Linen</th>
                      {hasRoom && <th className="px-3 py-2.5">Ruangan</th>}
                      <th className="w-24 px-3 py-2.5 text-center">Kurang</th>
                      <th className="w-24 px-3 py-2.5 text-center">Sudah Dikirim</th>
                      <th className="w-24 px-3 py-2.5 text-center">Sisa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {details.map((it, i) => (
                      <tr key={it.id || i}>
                        <td className="px-3 py-2 text-center tabular-nums text-slate-400">{i + 1}</td>
                        <td className="px-3 py-2 font-semibold text-slate-800">{linenNameOf(it)}</td>
                        {hasRoom && <td className="px-3 py-2 text-slate-600">{it.room_name || "—"}</td>}
                        <td className="px-3 py-2 text-center tabular-nums text-slate-600">{it.initial_shortage}</td>
                        <td className="px-3 py-2 text-center tabular-nums text-emerald-600">{it.qty_delivered_so_far || "—"}</td>
                        <td className="px-3 py-2 text-center font-bold tabular-nums text-rose-600">{it.remaining_shortage}</td>
                      </tr>
                    ))}
                    {details.length === 0 && (
                      <tr><td colSpan={hasRoom ? 6 : 5} className="px-3 py-6 text-center italic text-slate-400">Semua linen sudah terkirim.</td></tr>
                    )}
                  </tbody>
                  {details.length > 0 && (
                    <tfoot className="bg-slate-50 font-bold text-slate-700">
                      <tr>
                        <td className="px-3 py-2" colSpan={hasRoom ? 3 : 2}>Total</td>
                        <td className="px-3 py-2 text-center tabular-nums">{sum("initial_shortage")}</td>
                        <td className="px-3 py-2 text-center tabular-nums text-emerald-700">{sum("qty_delivered_so_far")}</td>
                        <td className="px-3 py-2 text-center tabular-nums text-rose-600">{sum("remaining_shortage")}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
              <p className="text-[11px] text-slate-400">Penerbitan Surat Jalan (TTD valet &amp; petugas RS) dilakukan oleh valet dari aplikasi Linen IKM.</p>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-6 py-4">
          {data && (
            <button
              type="button"
              onClick={() => onOpenTransaction(data.id)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <HiOutlineArrowTopRightOnSquare className="h-4 w-4" />
              Buka Form Asal
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

// ─── Halaman ────────────────────────────────────────────────────────────────
// Simpan filter, halaman & posisi scroll saat pindah ke form asal, supaya saat "Kembali" posisinya sama.
let kkCache = null;
export default function KurangKirimLinen() {
  const navigate = useNavigate();
  const now = new Date();
  const [init] = useState(() => { const c = kkCache || {}; kkCache = null; return c; });
  const rootRef = useRef(null);
  const restoreScrollRef = useRef(init.scroll ?? null);
  const [tab, setTab] = useState(init.tab ?? "pending"); // pending | sj
  const [periodMode, setPeriodMode] = useState(init.periodMode ?? "all");
  const [month, setMonth] = useState(init.month ?? now.getMonth() + 1);
  const [year, setYear] = useState(init.year ?? now.getFullYear());
  const [customStart, setCustomStart] = useState(init.customStart ?? toDateInput(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [customEnd, setCustomEnd] = useState(init.customEnd ?? toDateInput(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
  const [hospitals, setHospitals] = useState([]);
  const [hospitalFilter, setHospitalFilter] = useState(init.hospitalFilter ?? "");
  const [search, setSearch] = useState(init.search ?? "");
  const [appliedSearch, setAppliedSearch] = useState((init.search ?? "").trim());
  const [page, setPage] = useState(init.page ?? 1);
  const limit = 25;

  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({ total: 0, total_pcs: 0, total_hospital: 0 });
  const [pagination, setPagination] = useState({ page: 1, totalPages: 0, total: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [detailId, setDetailId] = useState(null);
  const [pendingId, setPendingId] = useState(null);
  const [printingId, setPrintingId] = useState(null);

  useEffect(() => { document.title = "Kurang Kirim Linen | Alora Group Indonesia"; }, []);

  const period = useMemo(() => {
    if (periodMode === "all") return { startDate: "", endDate: "" };
    if (periodMode === "today") return { startDate: todayISO(), endDate: todayISO() };
    if (periodMode === "custom") return { startDate: customStart, endDate: customEnd };
    return { startDate: toDateInput(new Date(year, month - 1, 1)), endDate: toDateInput(new Date(year, month, 0)) };
  }, [periodMode, month, year, customStart, customEnd]);

  useEffect(() => {
    api("/ikm/linen-transactions/hospitals").then((res) => { if (res.success) setHospitals(res.data || []); }).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const q = new URLSearchParams();
      if (period.startDate) q.append("startDate", period.startDate);
      if (period.endDate) q.append("endDate", period.endDate);
      if (hospitalFilter) q.append("hospital_id", hospitalFilter);
      if (appliedSearch) q.append("search", appliedSearch);
      q.append("page", String(page));
      q.append("limit", String(limit));
      const res = await api(`/ikm/linen-transactions/kurang-kirim/${tab === "pending" ? "pending" : "deliveries"}?${q.toString()}`);
      if (!res.success) throw new Error(res.message || "Gagal memuat data");
      setRows(res.data || []);
      setSummary(res.summary || { total: 0, total_pcs: 0, total_hospital: 0 });
      setPagination(res.pagination || { page, totalPages: 1, total: (res.data || []).length });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      if (restoreScrollRef.current != null) {
        const y = restoreScrollRef.current;
        restoreScrollRef.current = null;
        requestAnimationFrame(() => { const box = rootRef.current?.parentElement; if (box) box.scrollTop = y; });
      }
    }
  }, [tab, period, hospitalFilter, appliedSearch, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (search.trim() === appliedSearch) return undefined;
    const t = setTimeout(() => { setAppliedSearch(search.trim()); setPage(1); }, 400);
    return () => clearTimeout(t);
  }, [search, appliedSearch]);

  const goToForm = (txId) => {
    kkCache = {
      tab, periodMode, month, year, customStart, customEnd, hospitalFilter, search, page,
      scroll: rootRef.current?.parentElement?.scrollTop || 0,
    };
    setDetailId(null);
    setPendingId(null);
    navigate(`/serah-terima-linen/${txId}/edit`, { state: { from: "/serah-terima-linen/kurang-kirim" } });
  };

  const printSj = async (row) => {
    setPrintingId(row.id);
    try {
      const res = await api(`/ikm/linen-transactions/kurang-kirim/deliveries/${row.id}`);
      if (!res.success) throw new Error(res.message || "Gagal memuat surat jalan");
      exportSuratJalanKurangKirim(res.data, res.data.details || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setPrintingId(null);
    }
  };

  const closeDetail = useCallback(() => setDetailId(null), []);
  const closePending = useCallback(() => setPendingId(null), []);
  const switchTab = (t) => { if (t === tab) return; setRows([]); setPage(1); setTab(t); };
  const totalPages = pagination.totalPages || 0;

  return (
    <main ref={rootRef} className="min-h-screen bg-indigo-50 py-6 sm:py-10">
      <div className="mx-auto max-w-screen-2xl space-y-6 px-4 sm:px-6 lg:px-8">
        {detailId && (
          <DetailModal
            deliveryId={detailId}
            onClose={closeDetail}
            onOpenTransaction={goToForm}
          />
        )}
        {pendingId && (
          <PendingDetailModal
            txId={pendingId}
            onClose={closePending}
            onOpenTransaction={goToForm}
          />
        )}

        {/* Header */}
        <section className="relative rounded-3xl border border-[#1ea59e]/30 bg-gradient-to-br from-[#126776] via-[#157f8a] to-[#1ea59e] p-5 shadow-sm sm:p-6">
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -left-20 bottom-0 h-56 w-56 rounded-full bg-[#1ea59e]/20 blur-3xl" />
          <div className="relative flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10 border border-white/15">
              <HiOutlineTruck className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white sm:text-2xl font-sans">Kurang Kirim Linen</h1>
              <p className="text-sm text-white/70">Sisa linen kurang kirim dan surat jalan pengiriman susulan</p>
            </div>
          </div>
        </section>

        {/* Tab */}
        <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-1 shadow-sm">
          {[
            ["pending", "Sisa Kurang Kirim", HiOutlineExclamationTriangle],
            ["sj", "Riwayat Surat Jalan", HiOutlineDocumentText],
          ].map(([key, label, Ic]) => (
            <button
              key={key}
              type="button"
              onClick={() => switchTab(key)}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition",
                tab === key ? "bg-gradient-to-r from-[#126776] to-[#1ea59e] text-white shadow-sm" : "text-slate-500 hover:bg-slate-50 hover:text-slate-700"
              )}
            >
              <Ic className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        {/* Filter */}
        <section className="relative z-20 rounded-3xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <HiOutlineMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tab === "pending" ? "Cari no. form atau rumah sakit..." : "Cari no. surat jalan, form, RS, penerima..."}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-9 pr-8 text-sm outline-none transition focus:border-slate-400 focus:bg-white focus:ring-2 focus:ring-slate-200"
              />
              {search && (
                <button type="button" onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" title="Hapus pencarian">
                  <HiOutlineXMark className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <HiOutlineCalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <select
                  value={periodMode}
                  onChange={(e) => { setPeriodMode(e.target.value); setPage(1); }}
                  className="rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-8 text-sm font-medium text-slate-700 outline-none transition hover:border-slate-300 focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                  title={tab === "pending" ? "Berdasarkan tanggal pickup" : "Berdasarkan tanggal kirim"}
                >
                  <option value="all">Semua Tanggal</option>
                  <option value="today">Hari Ini</option>
                  <option value="cutoff">Per Bulan</option>
                  <option value="custom">Rentang Tanggal</option>
                </select>
              </div>

              {periodMode === "cutoff" && (
                <div className="flex items-center gap-1.5">
                  <select value={month} onChange={(e) => { setMonth(Number(e.target.value)); setPage(1); }} className={smallSel}>
                    {PERIOD_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                  </select>
                  <select value={year} onChange={(e) => { setYear(Number(e.target.value)); setPage(1); }} className={smallSel}>
                    {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
              )}
              {periodMode === "custom" && (
                <div className="flex items-center gap-1.5">
                  <input type="date" value={customStart} onChange={(e) => { setCustomStart(e.target.value); setPage(1); }} className={smallSel} />
                  <span className="text-xs text-slate-400">s/d</span>
                  <input type="date" value={customEnd} onChange={(e) => { setCustomEnd(e.target.value); setPage(1); }} className={smallSel} />
                </div>
              )}

              <div className="w-full sm:w-64">
                <HospitalSearchSelect
                  value={hospitalFilter}
                  onChange={(id) => { setHospitalFilter(id); setPage(1); }}
                  hospitals={hospitals}
                  placeholder="Semua Rumah Sakit"
                />
              </div>

              {(search || periodMode !== "all" || hospitalFilter) && (
                <button
                  type="button"
                  onClick={() => { setSearch(""); setPeriodMode("all"); setHospitalFilter(""); setPage(1); }}
                  className="rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Ringkasan */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(tab === "pending" ? [
            ["Form Belum Lengkap", summary.total, HiOutlineExclamationTriangle, "text-rose-600 bg-rose-50 border-rose-100"],
            ["Sisa Linen Belum Dikirim", `${Number(summary.total_pcs).toLocaleString("id-ID")} pcs`, HiOutlineCube, "text-amber-600 bg-amber-50 border-amber-100"],
            ["Rumah Sakit", summary.total_hospital, HiOutlineBuildingOffice2, "text-sky-600 bg-sky-50 border-sky-100"],
          ] : [
            ["Surat Jalan", summary.total, HiOutlineDocumentText, "text-indigo-600 bg-indigo-50 border-indigo-100"],
            ["Total Linen Dikirim", `${Number(summary.total_pcs).toLocaleString("id-ID")} pcs`, HiOutlineCube, "text-emerald-600 bg-emerald-50 border-emerald-100"],
            ["Rumah Sakit", summary.total_hospital, HiOutlineBuildingOffice2, "text-sky-600 bg-sky-50 border-sky-100"],
          ]).map(([label, val, Ic, tone]) => (
            <div key={label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl border", tone)}><Ic className="h-5 w-5" /></div>
              <div>
                <p className="text-xs text-slate-400">{label}</p>
                <p className="text-lg font-bold text-slate-800 tabular-nums">{val}</p>
              </div>
            </div>
          ))}
        </section>

        {/* Daftar */}
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          {error && <div className="m-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-slate-50">
                {tab === "pending" ? (
                <tr>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-center w-16">No</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-left">No Form</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-left">Rumah Sakit</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-center">Pickup</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-left">Valet Pickup</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-center">Jenis Linen</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-center">Sisa Kurang Kirim</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-center">Status</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-center">Aksi</th>
                </tr>
                ) : (
                <tr>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-center w-16">No</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-left">No Surat Jalan</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-left">Form Asal</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-left">Rumah Sakit</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-center">Tanggal Kirim</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-left">Valet</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-left">Petugas RS</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-center">Linen Dikirim</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-center">TTD</th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap text-center">Aksi</th>
                </tr>
                )}
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {tab === "pending" ? (
                loading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={`skp-${idx}`} className="border-t border-slate-100 animate-pulse">
                      {Array.from({ length: 9 }).map((__, j) => (
                        <td key={j} className="px-4 py-3.5"><div className="h-3.5 w-full rounded bg-slate-200" /></td>
                      ))}
                    </tr>
                  ))
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-400">
                      Tidak ada sisa kurang kirim pada filter ini.
                    </td>
                  </tr>
                ) : (
                  rows.map((r, i) => (
                    <tr key={r.id} onClick={() => setPendingId(r.id)} className="border-t border-slate-100 hover:bg-slate-50 transition-colors cursor-pointer">
                      <td className="px-4 py-3.5 text-center text-xs font-medium text-slate-400 tabular-nums">{(page - 1) * limit + i + 1}</td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
                        {r.form_number || "—"}
                        {Number(r.is_express) === 1 && <span className="ml-1.5 rounded bg-amber-50 px-1.5 py-px text-[10px] font-bold uppercase text-amber-700">Express</span>}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-bold text-slate-800 min-w-[140px]">{r.hospital_name || "-"}</td>
                      <td className="px-4 py-3.5 text-center text-xs text-slate-500 whitespace-nowrap">{fmtDate(r.pickup_date)}</td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">{r.user_pickup_name || "-"}</td>
                      <td className="px-4 py-3.5 text-center text-xs font-medium text-slate-700 tabular-nums">{r.shortage_items_count}</td>
                      <td className="px-4 py-3.5 text-center text-xs font-bold tabular-nums text-rose-600 bg-rose-50/30">{Number(r.total_shortage_qty || 0).toLocaleString("id-ID")}</td>
                      <td className="px-4 py-3.5 text-center">
                        {r.draft_saved_at ? (
                          <span title={`Draft ${fmtDateTime(r.draft_saved_at)}${r.draft_saved_by ? ` · ${r.draft_saved_by}` : ""}`} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                            <HiOutlineClock className="h-3 w-3" /> Draft
                          </span>
                        ) : (
                          <span className="inline-flex items-center whitespace-nowrap rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600">Belum dikirim</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5 justify-center">
                          <button type="button" onClick={() => setPendingId(r.id)} title="Lihat Rincian" className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600">
                            <HiOutlineEye className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => goToForm(r.id)} title="Buka Form Asal" className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600">
                            <HiOutlinePencilSquare className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )
                ) : (
                loading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={`sks-${idx}`} className="border-t border-slate-100 animate-pulse">
                      {Array.from({ length: 10 }).map((__, j) => (
                        <td key={j} className="px-4 py-3.5"><div className="h-3.5 w-full rounded bg-slate-200" /></td>
                      ))}
                    </tr>
                  ))
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-12 text-center text-sm text-slate-400">
                      Tidak ada surat jalan kurang kirim pada filter ini.
                    </td>
                  </tr>
                ) : (
                  rows.map((r, i) => {
                    const signed = !!r.signature_valet && !!r.signature_hospital;
                    return (
                    <tr key={r.id} onClick={() => setDetailId(r.id)} className="border-t border-slate-100 hover:bg-slate-50 transition-colors cursor-pointer">
                      <td className="px-4 py-3.5 text-center text-xs font-medium text-slate-400 tabular-nums">{(page - 1) * limit + i + 1}</td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-700 whitespace-nowrap">{r.surat_jalan_number || "—"}</td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">{r.original_form_number || "-"}</td>
                      <td className="px-4 py-3.5 text-xs font-bold text-slate-800 min-w-[140px]">{r.hospital_name || "-"}</td>
                      <td className="px-4 py-3.5 text-center text-xs text-slate-500 whitespace-nowrap">{fmtDateTime(r.delivery_date)}</td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">{r.valet_name || "-"}</td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">{r.hospital_staff || "-"}</td>
                      <td className="px-4 py-3.5 text-center text-xs font-bold tabular-nums text-emerald-600 bg-emerald-50/30">{Number(r.total_pcs || 0).toLocaleString("id-ID")}</td>
                      <td className="px-4 py-3.5 text-center">
                        {signed ? (
                          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            <HiOutlineCheckCircle className="h-3 w-3" /> Lengkap
                          </span>
                        ) : (
                          <span className="inline-flex items-center whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">Belum lengkap</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5 justify-center">
                          <button type="button" onClick={() => setDetailId(r.id)} title="Lihat Detail" className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600">
                            <HiOutlineEye className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => printSj(r)} disabled={printingId === r.id} title="Cetak Surat Jalan" className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:border-rose-300 hover:text-rose-600 disabled:opacity-50">
                            {printingId === r.id
                              ? <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-rose-500 border-t-transparent" />
                              : <HiOutlinePrinter className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })
                )
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
              <p className="text-xs text-slate-500">Halaman {page} dari {totalPages} · {pagination.total} {tab === "pending" ? "form" : "surat jalan"}</p>
              <div className="flex items-center gap-1">
                <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white transition hover:bg-slate-50 disabled:opacity-50">
                  <HiOutlineChevronLeft className="h-4 w-4" />
                </button>
                {generatePages(page, totalPages).map((p, i) => (
                  <button
                    key={`${p}-${i}`}
                    onClick={() => typeof p === "number" && setPage(p)}
                    disabled={p === "..."}
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-xl border text-xs transition",
                      p === page ? "border-blue-600 bg-blue-600 font-bold text-white" : p === "..." ? "cursor-default border-transparent" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    )}
                  >
                    {p}
                  </button>
                ))}
                <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white transition hover:bg-slate-50 disabled:opacity-50">
                  <HiOutlineChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
