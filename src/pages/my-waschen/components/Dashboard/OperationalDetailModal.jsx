import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { HiOutlineChevronLeft, HiOutlineChevronRight, HiOutlineMagnifyingGlass, HiOutlineXMark } from "react-icons/hi2";
import { useNavigate } from "react-router-dom";
import { api } from "../../../../lib/api";
import { fmtEmployeeName } from "../../utils/hrisUtils";
import { cn, fmtDateTime, fmtDay, fmtIDR, fmtNum } from "./dashboardShared";

/**
 * Modal rincian kartu Dashboard Operasional (standar modal SuperApp: portal ke body, z-[100]).
 *   kind "items"  → daftar item (/operational/items) dengan filter unit/group/status/backlog
 *   kind "detail" → nota / revenue / komplain / petty cash (/operational/detail)
 */

export const fmtKg = (v) => `${(Number(v) || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 })} Kg`;
/** Total Kg dibulatkan (ringkasan, tabel outlet, karyawan) — berat per item tetap desimal. */
export const fmtKgRound = (v) => `${Math.round(Number(v) || 0).toLocaleString("id-ID")} Kg`;

export const STATUS_TONE = {
  Antrean: "border-slate-200 bg-slate-50 text-slate-700",
  Pencucian: "border-sky-200 bg-sky-50 text-sky-800",
  Penyetrikaan: "border-amber-200 bg-amber-50 text-amber-800",
  Pengemasan: "border-violet-200 bg-violet-50 text-violet-800",
  "Siap Diambil": "border-emerald-200 bg-emerald-50 text-emerald-800",
  "Siap Diantar": "border-emerald-200 bg-emerald-50 text-emerald-800",
  "Sedang Diantar": "border-teal-200 bg-teal-50 text-teal-800",
  Selesai: "border-slate-200 bg-white text-slate-500",
};

function Tag({ tone, children, title }) {
  return (
    <span title={title} className={cn("inline-flex items-center whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10px] font-bold leading-none", tone)}>
      {children}
    </span>
  );
}

export function StatusChip({ status }) {
  return <Tag tone={STATUS_TONE[status] || STATUS_TONE.Antrean}>{status}</Tag>;
}

const TAG_RED = "border-rose-200 bg-rose-50 text-rose-700";
const TAG_AMBER = "border-amber-200 bg-amber-50 text-amber-800";
const TAG_TEAL = "border-teal-200 bg-teal-50 text-teal-700";

function ItemFlags({ it }) {
  return (
    <>
      {it.is_on_hold && <Tag tone={TAG_RED}>Ditahan{it.hold_stage ? ` · ${it.hold_stage}` : ""}</Tag>}
      {it.is_late && <Tag tone={TAG_RED}>Terlambat</Tag>}
      {it.has_finding && <Tag tone={TAG_AMBER} title={it.finding_note || ""}>Temuan</Tag>}
    </>
  );
}

function LastWork({ it, align = "left" }) {
  if (!it.last_stage) return <p className="text-[11px] italic text-slate-400">Belum dikerjakan</p>;
  return (
    <div className={cn("min-w-0", align === "right" && "text-right")}>
      <p className="truncate text-xs text-slate-700">
        <span className="font-semibold">{it.last_stage}</span>
        <span className="text-slate-400"> · </span>
        {it.last_employee ? fmtEmployeeName(it.last_employee) : "-"}
      </p>
      <p className="text-[11px] text-slate-400">{fmtDateTime(it.last_at)}</p>
    </div>
  );
}

function Estimate({ it }) {
  if (!it.estimated_finished_at) return <span className="text-slate-300">—</span>;
  return <span className={cn("text-xs tabular-nums", it.is_late ? "font-semibold text-rose-600" : "text-slate-500")}>{fmtDateTime(it.estimated_finished_at)}</span>;
}

/**
 * Daftar item: tabel rapi (kolom sejajar) di layar lebar, kartu di HP.
 * Dipakai di modal & daftar "Lacak Nota & Item".
 */
export function ItemList({ items = [], loading = false, onOpen, stickyTop = 0 }) {
  if (loading && !items.length) return <ListSkeleton />;
  if (!items.length) return <EmptyState text="Tidak ada item" />;
  return (
    <>
      <table className="hidden w-full table-fixed text-left md:table">
        <colgroup>
          <col className="w-[24%]" />
          <col className="w-[22%]" />
          <col className="w-[18%]" />
          <col className="w-[22%]" />
          <col className="w-[14%]" />
        </colgroup>
        <thead className="sticky z-10 bg-white" style={{ top: stickyTop }}>
          <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <th className="px-4 py-2.5 sm:pl-6">Nota · Customer</th>
            <th className="px-3 py-2.5">Layanan</th>
            <th className="px-3 py-2.5">Status</th>
            <th className="px-3 py-2.5">Terakhir Dikerjakan</th>
            <th className="px-4 py-2.5 text-right sm:pr-6">Estimasi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((it) => (
            <tr key={it.id} onClick={() => onOpen(it.order_no)} className="cursor-pointer align-middle transition hover:bg-[#5f1340]/[0.03]">
              <td className="px-4 py-3 sm:pl-6">
                <p className="truncate text-xs font-bold text-slate-800">{it.order_no}</p>
                <p className="truncate text-[11px] text-slate-500">{it.customer_name || "-"} <span className="text-slate-300">·</span> {it.outlet_code}</p>
              </td>
              <td className="px-3 py-3">
                <p className="truncate text-xs font-semibold text-slate-700">{it.service_name}</p>
                <p className="flex items-center gap-1.5 text-[11px]">
                  <span className={cn("font-bold tabular-nums", String(it.unit).toLowerCase() === "kg" ? "text-sky-700" : "text-slate-600")}>
                    {(Number(it.qty) || 0).toLocaleString("id-ID")} {it.unit}
                  </span>
                  {it.is_express && <Tag tone={TAG_RED}>Express</Tag>}
                  {it.is_delivery && <Tag tone={TAG_TEAL}>Antar</Tag>}
                </p>
              </td>
              <td className="px-3 py-3">
                <div className="flex flex-wrap items-center gap-1">
                  <StatusChip status={it.status} />
                  <ItemFlags it={it} />
                </div>
              </td>
              <td className="px-3 py-3"><LastWork it={it} /></td>
              <td className="px-4 py-3 text-right sm:pr-6"><Estimate it={it} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="divide-y divide-slate-100 md:hidden">
        {items.map((it) => (
          <li key={it.id}>
            <button type="button" onClick={() => onOpen(it.order_no)} className="w-full space-y-2 px-4 py-3 text-left active:bg-slate-50">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-800">{it.order_no}</p>
                  <p className="truncate text-[11px] text-slate-500">{it.customer_name || "-"} · {it.outlet_code}</p>
                </div>
                <StatusChip status={it.status} />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-semibold text-slate-700">{it.service_name}</span>
                <span className={cn("font-bold tabular-nums", String(it.unit).toLowerCase() === "kg" ? "text-sky-700" : "text-slate-600")}>
                  {(Number(it.qty) || 0).toLocaleString("id-ID")} {it.unit}
                </span>
                {it.is_express && <Tag tone={TAG_RED}>Express</Tag>}
                {it.is_delivery && <Tag tone={TAG_TEAL}>Antar</Tag>}
                <ItemFlags it={it} />
              </div>
              <div className="flex items-end justify-between gap-3 rounded-lg bg-slate-50 px-2.5 py-1.5">
                <LastWork it={it} />
                {it.estimated_finished_at && (
                  <div className="shrink-0 text-right">
                    <p className="text-[10px] text-slate-400">Estimasi</p>
                    <Estimate it={it} />
                  </div>
                )}
              </div>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function ListSkeleton() {
  return (
    <div className="divide-y divide-slate-100">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div key={i} className="flex animate-pulse items-center gap-4 px-4 py-4 sm:px-6">
          <div className="h-3 w-1/4 rounded bg-slate-200" />
          <div className="h-3 w-1/5 rounded bg-slate-100" />
          <div className="h-3 w-16 rounded bg-slate-100" />
          <div className="ml-auto h-3 w-1/5 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

function EmptyState({ text }) {
  return <p className="px-4 py-14 text-center text-sm text-slate-400">{text}</p>;
}

/* ───────────── Kerangka modal ───────────── */

function ModalShell({ title, subtitle, onClose, children, footer }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  // Standar modal SuperApp: portal ke body, data-modal-root, z-[100]
  return createPortal(
    <div
      data-modal-root
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden overscroll-none bg-slate-900/50 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border bg-white shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-slate-800">{title}</h3>
            {subtitle && <p className="mt-0.5 truncate text-xs text-slate-400">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100" aria-label="Tutup">
            <HiOutlineXMark className="h-5 w-5" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        {footer && <div className="shrink-0 border-t border-slate-100 px-4 py-3 sm:px-6">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** Bagian atas tetap (tab, cari, ringkasan) — tidak ikut tergulir. */
function Toolbar({ tabs, tab, onTab, search, onSearch, placeholder, children }) {
  return (
    <div className="shrink-0 space-y-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-6">
      {tabs?.length > 0 && (
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1">
          {tabs.map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => onTab(k)}
              className={cn(
                "shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                tab === k ? "bg-[#5f1340] text-white shadow-sm" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100",
              )}
            >
              {l}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <HiOutlineMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={placeholder}
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#5f1340]/40 focus:ring-2 focus:ring-[#5f1340]/10"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">{children}</div>
      </div>
    </div>
  );
}

function Pill({ label, value, tone = "text-slate-800" }) {
  return (
    <span className="inline-flex items-baseline gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-500">
      {label}
      <b className={cn("text-xs tabular-nums", tone)}>{value}</b>
    </span>
  );
}

function Pager({ page, totalPages, setPage, total, pageSize }) {
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
      <span className="tabular-nums">{fmtNum(from)}–{fmtNum(to)} dari {fmtNum(total)}</span>
      <div className="flex items-center gap-1.5">
        <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40" aria-label="Sebelumnya">
          <HiOutlineChevronLeft className="h-4 w-4" />
        </button>
        <span className="min-w-[4.5rem] text-center font-semibold tabular-nums text-slate-700">{fmtNum(page)} / {fmtNum(totalPages)}</span>
        <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40" aria-label="Berikutnya">
          <HiOutlineChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/* ───────────── Item modal ───────────── */

const PAGE_SIZE = 50;

function ItemsBody({ cfg, baseQs, onOpen, setFooter }) {
  const [tab, setTab] = useState(cfg.tabs?.[0]?.key || null);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, total_kg: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(search.trim()), 400);
    return () => window.clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(1), [tab, debounced]);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    const qs = new URLSearchParams(baseQs);
    const params = { ...cfg.params, ...(cfg.tabs?.find((t) => t.key === tab)?.params || {}) };
    Object.entries(params).forEach(([k, v]) => v && qs.set(k, v));
    if (debounced) qs.set("search", debounced);
    qs.set("page", String(page));
    qs.set("pageSize", String(PAGE_SIZE));
    api(`/waschen/dashboard/operational/items?${qs}`)
      .then((res) => { if (!cancel) setData(res.data || { items: [], total: 0 }); })
      .catch(() => { if (!cancel) setData({ items: [], total: 0, total_kg: 0 }); })
      .finally(() => { if (!cancel) setLoading(false); });
    return () => { cancel = true; };
  }, [cfg, baseQs, tab, debounced, page]);

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / PAGE_SIZE));
  useEffect(() => {
    setFooter(totalPages > 1
      ? <Pager page={page} totalPages={totalPages} setPage={setPage} total={data.total} pageSize={PAGE_SIZE} />
      : null);
  }, [page, totalPages, data.total, setFooter]);

  const nonKg = (data.items || []).length;
  return (
    <>
      <Toolbar
        tabs={cfg.tabs?.map((t) => [t.key, t.label])}
        tab={tab}
        onTab={setTab}
        search={search}
        onSearch={setSearch}
        placeholder="Cari no nota, customer, atau layanan…"
      >
        <Pill label="Item" value={fmtNum(data.total)} />
        {(data.total_kg > 0 || cfg.params?.unit === "kg") && <Pill label="Berat" value={fmtKgRound(data.total_kg)} tone="text-sky-700" />}
        {loading && nonKg > 0 && <span className="self-center text-[11px] text-slate-400">Memuat…</span>}
      </Toolbar>
      <div className={cn("min-h-0 flex-1 overflow-y-auto transition-opacity", loading && nonKg > 0 && "opacity-60")}>
        <ItemList items={data.items || []} loading={loading} onOpen={onOpen} />
      </div>
    </>
  );
}

/* ───────────── Detail modal (nota / revenue / komplain / petty) ───────────── */

const PROGRESS_TONE = {
  Resolved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  Closed: "border-slate-200 bg-slate-50 text-slate-600",
};

const SUB_TABS = {
  nota: [["all", "Semua"], ["express", "Express"], ["reguler", "Reguler"], ["antar", "Antar"]],
  petty: [["all", "Semua"], ["keluar", "Kas Keluar"], ["masuk", "Kas Masuk"], ["pengajuan", "Belum ACC"]],
  complaint: [["all", "Semua"], ["open", "Belum selesai"]],
};

/** Baris rincian: kiri judul + keterangan, kanan nominal. */
function Row({ onClick, title, badges, meta, note, right, rightSub }) {
  const Tag2 = onClick ? "button" : "div";
  return (
    <Tag2
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn("flex w-full items-start justify-between gap-4 px-4 py-3 text-left sm:px-6", onClick && "transition hover:bg-[#5f1340]/[0.03]")}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="truncate text-xs font-bold text-slate-800">{title}</p>
          {badges}
        </div>
        {note && <p className="mt-0.5 break-words text-xs text-slate-600">{note}</p>}
        {meta && <p className="mt-0.5 truncate text-[11px] text-slate-400">{meta}</p>}
      </div>
      <div className="shrink-0 text-right">
        {right}
        {rightSub && <div className="mt-0.5 text-[11px] text-slate-500">{rightSub}</div>}
      </div>
    </Tag2>
  );
}

function DetailBody({ cfg, baseQs, onOpen }) {
  const [rows, setRows] = useState([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sub, setSub] = useState("all");

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    setError("");
    const qs = new URLSearchParams(baseQs);
    qs.set("type", cfg.type);
    api(`/waschen/dashboard/operational/detail?${qs}`)
      .then((res) => { if (!cancel) { setRows(res.data?.rows || []); setTruncated(Boolean(res.data?.truncated)); } })
      .catch((err) => { if (!cancel) { setRows([]); setError(err.message || "Gagal memuat rincian"); } })
      .finally(() => { if (!cancel) setLoading(false); });
    return () => { cancel = true; };
  }, [cfg, baseQs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (cfg.type === "nota") {
        if (sub === "express" && !r.is_express) return false;
        if (sub === "reguler" && r.is_express) return false;
        if (sub === "antar" && !r.is_delivery) return false;
      }
      if (cfg.type === "petty") {
        if (sub === "keluar" && r.type !== "Keluar") return false;
        if (sub === "masuk" && r.type !== "Masuk") return false;
        if (sub === "pengajuan" && r.status !== "Pengajuan") return false;
      }
      if (cfg.type === "complaint" && sub === "open" && ["Resolved", "Closed"].includes(r.progress)) return false;
      if (!q) return true;
      return Object.values(r).some((v) => typeof v === "string" && v.toLowerCase().includes(q));
    });
  }, [rows, search, sub, cfg.type]);

  const sum = (key, pred = () => true) => filtered.filter(pred).reduce((a, r) => a + (Number(r[key]) || 0), 0);
  const count = `${fmtNum(filtered.length)}${truncated ? "+" : ""}`;

  let pills = null;
  if (!loading) {
    if (cfg.type === "nota") {
      pills = (
        <>
          <Pill label="Nota" value={count} />
          <Pill label="Berat" value={fmtKgRound(sum("kg"))} tone="text-sky-700" />
          <Pill label="Satuan" value={fmtNum(sum("non_kg_qty"))} />
          <Pill label="Nilai" value={fmtIDR(sum("grand_total"))} />
        </>
      );
    } else if (cfg.type === "revenue") {
      pills = (
        <>
          <Pill label="Pembayaran" value={count} />
          <Pill label="Total" value={fmtIDR(sum("amount"))} tone="text-emerald-700" />
        </>
      );
    } else if (cfg.type === "petty") {
      pills = (
        <>
          <Pill label="Keluar" value={fmtIDR(sum("amount", (r) => r.type === "Keluar"))} tone="text-rose-700" />
          <Pill label="Masuk" value={fmtIDR(sum("amount", (r) => r.type === "Masuk"))} tone="text-emerald-700" />
        </>
      );
    } else {
      pills = (
        <>
          <Pill label="Komplain" value={count} />
          <Pill label="Qty" value={fmtNum(sum("qty"))} />
        </>
      );
    }
  }

  const renderRow = (r, i) => {
    if (cfg.type === "nota") {
      return (
        <Row
          key={r.id}
          onClick={() => onOpen(r.order_no)}
          title={r.order_no}
          badges={<>
            {r.is_express && <Tag tone={TAG_RED}>Express</Tag>}
            {r.is_delivery && <Tag tone={TAG_TEAL}>Antar</Tag>}
          </>}
          meta={`${r.customer_name || "-"} · ${r.outlet_code} · ${fmtDateTime(r.created_at)}`}
          right={<p className="text-sm font-bold tabular-nums text-slate-800">{fmtIDR(r.grand_total)}</p>}
          rightSub={
            <span className="tabular-nums">
              {r.kg ? <b className="text-sky-700">{fmtKg(r.kg)}</b> : null}
              {r.kg && r.non_kg_qty ? " · " : ""}
              {r.non_kg_qty ? `${fmtNum(r.non_kg_qty)} satuan` : ""}
              {" · "}{r.payment_status === "Outstanding" ? "Belum bayar" : r.payment_status}
            </span>
          }
        />
      );
    }
    if (cfg.type === "revenue") {
      return (
        <Row
          key={i}
          onClick={() => onOpen(r.order_no)}
          title={r.order_no}
          meta={`${r.customer_name || "-"} · ${r.outlet_code} · ${fmtDateTime(r.paid_at)}`}
          right={<p className="text-sm font-bold tabular-nums text-emerald-700">{fmtIDR(r.amount)}</p>}
          rightSub={r.method || "-"}
        />
      );
    }
    if (cfg.type === "petty") {
      return (
        <Row
          key={r.id}
          title={r.category || "-"}
          badges={r.status === "Pengajuan" ? <Tag tone={TAG_AMBER}>Belum ACC</Tag> : null}
          note={r.description}
          meta={`${r.outlet_code} · ${fmtDateTime(r.transaction_date)}${r.cashier_name ? ` · ${fmtEmployeeName(r.cashier_name)}` : ""}`}
          right={
            <p className={cn("text-sm font-bold tabular-nums", r.type === "Keluar" ? "text-rose-700" : "text-emerald-700")}>
              {r.type === "Keluar" ? "−" : "+"}{fmtIDR(r.amount)}
            </p>
          }
          rightSub={r.type === "Keluar" ? "Kas keluar" : "Kas masuk"}
        />
      );
    }
    return (
      <Row
        key={r.complaint_id}
        title={`${r.complaint_name} · ${r.nota_number}`}
        badges={<Tag tone={PROGRESS_TONE[r.progress] || TAG_AMBER}>{r.progress}</Tag>}
        note={r.description}
        meta={`${[r.type_name, r.category_name, r.topic_name].filter(Boolean).join(" · ")} · ${r.outlet_code} · ${fmtDay(r.submitted_at)}${r.pic_name ? ` · PIC ${r.pic_name}` : ""}`}
        right={<p className="text-sm font-bold tabular-nums text-slate-800">{fmtNum(r.qty)}</p>}
        rightSub="qty"
      />
    );
  };

  return (
    <>
      <Toolbar tabs={SUB_TABS[cfg.type]} tab={sub} onTab={setSub} search={search} onSearch={setSearch} placeholder="Cari…">
        {pills}
      </Toolbar>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {error && <p className="m-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
        {loading ? <ListSkeleton /> : filtered.length ? (
          <div className="divide-y divide-slate-100">{filtered.map(renderRow)}</div>
        ) : <EmptyState text="Tidak ada data" />}
        {truncated && !loading && (
          <p className="border-t border-slate-100 px-4 py-3 text-center text-[11px] text-slate-400">Menampilkan 1.000 data terbaru · persempit tanggal / outlet untuk melihat semua</p>
        )}
      </div>
    </>
  );
}

export default function OperationalDetailModal({ cfg, baseQs, periodLabel, onClose }) {
  const navigate = useNavigate();
  const [footer, setFooter] = useState(null);
  if (!cfg) return null;
  const onOpen = (orderNo) => orderNo && navigate(`/my-waschen/transactions/${encodeURIComponent(orderNo)}`);
  return (
    <ModalShell title={cfg.title} subtitle={cfg.subtitle || periodLabel} onClose={onClose} footer={cfg.kind === "items" ? footer : null}>
      {cfg.kind === "items"
        ? <ItemsBody cfg={cfg} baseQs={baseQs} onOpen={onOpen} setFooter={setFooter} />
        : <DetailBody cfg={cfg} baseQs={baseQs} onOpen={onOpen} />}
    </ModalShell>
  );
}
