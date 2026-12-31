import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  HiOutlineCheck,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineInboxArrowDown,
  HiOutlineMagnifyingGlass,
  HiOutlineXMark,
} from "react-icons/hi2";
import { api } from "../../../../lib/api";
import { formatRupiahInput, parseRupiahInput } from "../../utils/rupiah";

function cn(...c) { return c.filter(Boolean).join(" "); }

const TYPE = {
  ADD: { label: "Tambah", cls: "bg-emerald-50 text-emerald-700" },
  EDIT: { label: "Ubah", cls: "bg-blue-50 text-blue-700" },
  DEACTIVATE: { label: "Nonaktifkan", cls: "bg-rose-50 text-rose-700" },
  ACTIVATE: { label: "Aktifkan", cls: "bg-teal-50 text-teal-700" },
};
const STATUS = {
  PENDING: { label: "Menunggu", cls: "bg-amber-50 text-amber-700" },
  APPROVED: { label: "Disetujui", cls: "bg-emerald-50 text-emerald-700" },
  REJECTED: { label: "Ditolak", cls: "bg-rose-50 text-rose-700" },
  CANCELLED: { label: "Dibatalkan RS", cls: "bg-slate-100 text-slate-500" },
};
const FILTERS = [["PENDING", "Menunggu"], ["APPROVED", "Disetujui"], ["REJECTED", "Ditolak"], ["", "Semua"]];
const HEAD = ["No", "Tanggal", "Jenis", "Nama Linen", "Kepemilikan", "Rincian", "Pengaju", "Status", "Aksi"];

const inputCls = "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-300 hover:border-slate-300 focus:border-red-400 focus:ring-2 focus:ring-red-500/30";
const labelCls = "mb-1 block text-xs font-semibold text-slate-600";

const asJson = (v) => (typeof v === "string" ? JSON.parse(v) : v);
const num = (v) => Number(v || 0).toLocaleString("id-ID");
const gram = (v) => (Number(v) ? `${Number(v).toLocaleString("id-ID", { maximumFractionDigits: 4 })} g` : "—");
const fmtDate = (v) => {
  const m = String(v || "").match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (!m) return "-";
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[1]}, ${m[4]}:${m[5]}`;
};

function Badge({ cls, children }) {
  return <span className={cn("inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold", cls)}>{children}</span>;
}

const ownership = (t) => (t === "SEWA" ? <Badge cls="bg-amber-50 text-amber-700">Sewa</Badge> : <Badge cls="bg-blue-50 text-blue-700">Milik RS</Badge>);

function changesOf(r, units) {
  const before = asJson(r.before_json);
  if (r.request_type !== "EDIT" || !before) return [];
  const unit = (id) => units.find((u) => Number(u.id) === Number(id))?.name || "-";
  const out = [];
  if (before.linen_name !== r.linen_name) out.push(["Nama", before.linen_name, r.linen_name]);
  if (Number(before.unit_id) !== Number(r.unit_id)) out.push(["Satuan", unit(before.unit_id), unit(r.unit_id)]);
  if (Number(before.is_commercial) !== Number(r.is_commercial)) out.push(["Komersil", before.is_commercial ? "Ya" : "Tidak", r.is_commercial ? "Ya" : "Tidak"]);
  if ("grammage" in before && Number(before.grammage) !== Number(r.grammage)) out.push(["Gramasi", gram(before.grammage), gram(r.grammage)]);
  return out;
}

function Detail({ r, units }) {
  const changes = changesOf(r, units);
  const rooms = asJson(r.rooms_json) || [];
  const hasGram = r.request_type === "ADD" && Number(r.grammage) > 0;
  return (
    <div className="space-y-1 text-xs text-slate-600">
      {changes.map(([k, a, b]) => (
        <p key={k}><span className="font-semibold text-slate-500">{k}:</span> {a} <span className="text-slate-400">→</span> <span className="font-semibold text-slate-800">{b}</span></p>
      ))}
      {hasGram && <p>Gramasi: {gram(r.grammage)}</p>}
      {rooms.length > 0 && <p>{rooms.map((x) => `${x.room_name}: ${num(x.qty)}`).join(" · ")}</p>}
      {r.notes && <p className="text-slate-500">Catatan: {r.notes}</p>}
      {r.reject_reason && <p className="font-semibold text-rose-600">Alasan ditolak: {r.reject_reason}</p>}
      {!changes.length && !rooms.length && !hasGram && !r.notes && !r.reject_reason && <span className="text-slate-300">—</span>}
    </div>
  );
}

function ProcessModal({ request: r, linenList, units, hospitalId, onClose, onDone }) {
  const isAdd = r.request_type === "ADD";
  const isEdit = r.request_type === "EDIT";
  const sewa = r.ownership_type === "SEWA";
  const rooms = asJson(r.rooms_json) || [];
  const changes = changesOf(r, units);
  const exact = linenList.find((l) => l.linen_name.toLowerCase() === r.linen_name.toLowerCase());
  const [form, setForm] = useState({
    linen_id: r.linen_id || exact?.id || null,
    linen_name: r.linen_name,
    unit_id: r.unit_id || 2,
    is_commercial: Boolean(r.is_commercial),
    grammage: Number(r.grammage) ? String(Number(r.grammage)) : "",
    washing_price_type: "PCS",
    washing_price: "",
    rental_price: "",
  });
  const [search, setSearch] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [onClose]);

  const selected = linenList.find((l) => l.id === form.linen_id);
  // Tanpa kata kunci, tampilkan master yang mirip dengan nama yang diajukan
  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) return linenList.filter((l) => `${l.linen_name} ${l.linen_code || ""}`.toLowerCase().includes(q)).slice(0, 30);
    const words = r.linen_name.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
    return linenList
      .map((l) => ({ l, score: words.filter((w) => l.linen_name.toLowerCase().includes(w)).length }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.l.linen_name.length - b.l.linen_name.length)
      .slice(0, 8)
      .map((x) => x.l);
  }, [search, linenList, r.linen_name]);

  const run = async (path, body) => {
    setSaving(true);
    setError("");
    try {
      const res = await api(`/ikm/linen-requests/${hospitalId}/${r.id}/${path}`, { method: "POST", body: JSON.stringify(body) });
      onDone(res.message);
    } catch (e) {
      setError(e?.message || "Terjadi kesalahan");
      setSaving(false);
    }
  };
  const approve = () => {
    if ((isAdd || isEdit) && !form.linen_name.trim()) return setError("Nama linen wajib diisi");
    return run("approve", isAdd || isEdit ? form : {});
  };
  const reject = () => (reason.trim() ? run("reject", { reason }) : setError("Alasan penolakan wajib diisi"));

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex shrink-0 items-start justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Badge cls={TYPE[r.request_type].cls}>{TYPE[r.request_type].label}</Badge>
              {ownership(r.ownership_type)}
            </div>
            <h2 className="mt-1.5 text-base font-bold text-slate-800">{r.linen_name}</h2>
            <p className="text-xs text-slate-400">Diajukan {r.requested_by_name} · {fmtDate(r.created_at)}</p>
          </div>
          <button type="button" aria-label="Tutup" onClick={onClose} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"><HiOutlineXMark className="h-4 w-4" /></button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700">{error}</div>}

          {(changes.length > 0 || rooms.length > 0 || r.notes || (isAdd && Number(r.grammage) > 0)) && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><Detail r={r} units={units} /></div>
          )}
          {isAdd && sewa && <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">Linen masuk ke master dengan stok 0. Jumlah di atas hanya permintaan RS, stoknya bertambah lewat BAST.</p>}
          {r.request_type === "DEACTIVATE" && <p className="text-sm text-slate-600">Setelah disetujui, linen ini tidak bisa dipilih lagi di serah terima. Riwayatnya tetap tersimpan.</p>}
          {r.request_type === "ACTIVATE" && <p className="text-sm text-slate-600">Setelah disetujui, linen ini bisa dipilih lagi di serah terima.</p>}

          {!rejecting && (isAdd || isEdit) && (
            <>
              <div>
                <label className={labelCls} htmlFor="lr-name">Nama di RS <span className="text-rose-500">*</span></label>
                <input id="lr-name" className={inputCls} maxLength={150} value={form.linen_name} onChange={(e) => set({ linen_name: e.target.value })} />
              </div>

              {isAdd && (
                <div>
                  <span className={labelCls}>Master Linen</span>
                  {selected ? (
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm">
                      <span className="font-semibold text-emerald-800">{selected.linen_name} <span className="font-normal text-emerald-600">{selected.linen_code}</span></span>
                      <button type="button" onClick={() => set({ linen_id: null })} className="shrink-0 text-xs font-semibold text-slate-500 hover:text-slate-800">Ganti</button>
                    </div>
                  ) : (
                    <div className="overflow-hidden rounded-lg border border-slate-200">
                      <div className="relative border-b border-slate-100">
                        <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari master linen..." className="w-full py-2.5 pl-9 pr-3 text-sm outline-none" />
                      </div>
                      <div className="max-h-40 overflow-y-auto">
                        {matches.map((l) => (
                          <button key={l.id} type="button" onClick={() => set({ linen_id: l.id })} className="flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-sm text-slate-700 hover:bg-slate-50">
                            {l.linen_name}<span className="text-xs text-slate-400">{l.linen_code}</span>
                          </button>
                        ))}
                        {!matches.length && <p className="px-3.5 py-3 text-xs text-slate-400">Tidak ada master yang mirip</p>}
                      </div>
                      <p className="border-t border-slate-100 bg-slate-50 px-3.5 py-2 text-xs text-slate-500">Jika tidak dipilih, master baru dibuat dengan nama <b>{form.linen_name || "-"}</b>.</p>
                    </div>
                  )}
                </div>
              )}

              {(isAdd || !sewa) && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelCls} htmlFor="lr-unit">Satuan</label>
                    <select id="lr-unit" className={inputCls} value={form.unit_id} onChange={(e) => set({ unit_id: Number(e.target.value) })}>
                      {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </select>
                  </div>
                  {!sewa && (
                    <label className="flex cursor-pointer items-center gap-2.5 self-end rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700">
                      <input type="checkbox" checked={form.is_commercial} onChange={(e) => set({ is_commercial: e.target.checked })} className="h-4 w-4 accent-red-600" /> Linen Komersil
                    </label>
                  )}
                </div>
              )}

              {isEdit && (
                <div>
                  <label className={labelCls} htmlFor="lr-gram-edit">Gramasi (g)</label>
                  <input id="lr-gram-edit" type="number" step="any" min="0" className={inputCls} placeholder="Belum diisi" value={form.grammage} onWheel={(e) => e.currentTarget.blur()} onChange={(e) => set({ grammage: e.target.value })} />
                  {Number(form.grammage) > 0 && Number(form.grammage) !== Number(asJson(r.before_json)?.grammage) && (
                    <p className="mt-1.5 text-xs font-medium text-amber-700">Berat (kg) dihitung dari gramasi master, jadi formulir lama linen ini ikut memakai gramasi baru.</p>
                  )}
                </div>
              )}

              {isAdd && (
                <div>
                  <p className="mb-2 text-xs text-slate-400">Harga dan gramasi boleh diisi belakangan.</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className={labelCls} htmlFor="lr-type">Tipe Harga Cuci</label>
                      <select id="lr-type" className={inputCls} value={form.washing_price_type} onChange={(e) => set({ washing_price_type: e.target.value })}>
                        <option value="PCS">Per Pcs</option><option value="KG">Per Kg</option><option value="M2">Per m²</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelCls} htmlFor="lr-wash">Harga Cuci (Rp)</label>
                      <input id="lr-wash" inputMode="numeric" className={inputCls} placeholder="0" value={formatRupiahInput(form.washing_price)} onChange={(e) => set({ washing_price: parseRupiahInput(e.target.value.replace(/[^\d.]/g, "")) })} />
                    </div>
                    <div>
                      <label className={labelCls} htmlFor="lr-gram">Gramasi (g)</label>
                      <input id="lr-gram" type="number" step="any" min="0" className={inputCls} placeholder="0" value={form.grammage} onChange={(e) => set({ grammage: e.target.value })} />
                    </div>
                    {sewa && (
                      <div>
                        <label className={labelCls} htmlFor="lr-rent">Harga Sewa (Rp)</label>
                        <input id="lr-rent" inputMode="numeric" className={inputCls} placeholder="0" value={formatRupiahInput(form.rental_price)} onChange={(e) => set({ rental_price: parseRupiahInput(e.target.value.replace(/[^\d.]/g, "")) })} />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {rejecting && (
            <div>
              <label className={labelCls} htmlFor="lr-reason">Alasan Penolakan <span className="text-rose-500">*</span></label>
              <textarea id="lr-reason" autoFocus rows={3} maxLength={500} className={cn(inputCls, "resize-none")} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Alasan ini akan dibaca oleh RS" />
            </div>
          )}
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-slate-100 px-6 py-4">
          {rejecting ? (
            <>
              <button type="button" disabled={saving} onClick={() => { setRejecting(false); setError(""); }} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50">Kembali</button>
              <button type="button" disabled={saving} onClick={reject} className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50">{saving ? "Memproses..." : "Tolak Request"}</button>
            </>
          ) : (
            <>
              <button type="button" disabled={saving} onClick={() => { setRejecting(true); setError(""); }} className="rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50">Tolak</button>
              <button type="button" disabled={saving} onClick={approve} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"><HiOutlineCheck className="h-4 w-4" /> {saving ? "Memproses..." : "Setujui"}</button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function LinenRequestTab({ hospitalId, linenList, units, onToast, onPending, onApplied }) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("PENDING");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api(`/ikm/linen-requests/${hospitalId}?status=${status}&page=${page}`);
      setRows(r.data || []);
      setPagination(r.pagination);
      onPending(r.pending);
    } catch (e) { onToast("error", e?.message || "Gagal memuat request"); }
    finally { setLoading(false); }
  }, [hospitalId, status, page, onPending, onToast]);

  useEffect(() => { load(); }, [load]);

  const closeModal = useCallback(() => setTarget(null), []);
  const done = (message) => {
    setTarget(null);
    onToast("success", message);
    load();
    onApplied();
  };

  const pageBtn = "flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40";

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map(([k, l]) => (
          <button key={l} type="button" onClick={() => { setStatus(k); setPage(1); }}
            className={cn("rounded-lg border px-3.5 py-2 text-xs font-semibold transition", status === k ? "border-red-600 bg-red-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50")}>{l}</button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {!loading && !rows.length ? (
          <div className="flex flex-col items-center justify-center gap-2 py-20">
            <HiOutlineInboxArrowDown className="h-10 w-10 text-slate-300" />
            <p className="text-sm text-slate-400">{status === "PENDING" ? "Tidak ada request yang menunggu" : "Belum ada request"}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80">
                  {HEAD.map((h, i) => <th key={h} className={cn("whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500", i === 3 || i === 5 ? "text-left" : "text-center")}>{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">{HEAD.map((h) => <td key={h} className="px-4 py-4"><div className="h-3.5 rounded-md bg-slate-100" /></td>)}</tr>
                )) : rows.map((r, i) => (
                  <tr key={r.id} className="transition hover:bg-slate-50/60">
                    <td className="px-4 py-3 text-center text-xs text-slate-400">{(pagination.page - 1) * 20 + i + 1}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-center text-xs text-slate-600">{fmtDate(r.created_at)}</td>
                    <td className="px-4 py-3 text-center"><Badge cls={TYPE[r.request_type].cls}>{TYPE[r.request_type].label}</Badge></td>
                    <td className="min-w-[160px] px-4 py-3 font-semibold text-slate-800">{r.linen_name}{r.is_commercial ? <span className="ml-1.5"><Badge cls="bg-violet-50 text-violet-700">Komersil</Badge></span> : null}</td>
                    <td className="px-4 py-3 text-center">{ownership(r.ownership_type)}</td>
                    <td className="min-w-[220px] px-4 py-3"><Detail r={r} units={units} /></td>
                    <td className="px-4 py-3 text-center text-xs text-slate-600">{r.requested_by_name}</td>
                    <td className="px-4 py-3 text-center">
                      <Badge cls={STATUS[r.status].cls}>{STATUS[r.status].label}</Badge>
                      {r.processed_at && <p className="mt-1 whitespace-nowrap text-[11px] text-slate-400">{r.processed_by_name} · {fmtDate(r.processed_at)}</p>}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {r.status === "PENDING"
                        ? <button type="button" onClick={() => setTarget(r)} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700">Proses</button>
                        : <span className="text-slate-300">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs font-semibold text-slate-500">
            <span>{num(pagination.total)} request</span>
            <div className="flex items-center gap-2">
              <button type="button" aria-label="Halaman sebelumnya" disabled={pagination.page <= 1} onClick={() => setPage(pagination.page - 1)} className={pageBtn}><HiOutlineChevronLeft className="h-4 w-4" /></button>
              {pagination.page} / {pagination.totalPages}
              <button type="button" aria-label="Halaman berikutnya" disabled={pagination.page >= pagination.totalPages} onClick={() => setPage(pagination.page + 1)} className={pageBtn}><HiOutlineChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
        )}
      </div>

      {target && <ProcessModal key={target.id} request={target} hospitalId={hospitalId} linenList={linenList} units={units} onClose={closeModal} onDone={done} />}
    </>
  );
}
