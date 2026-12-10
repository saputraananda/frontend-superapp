import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  HiOutlineMagnifyingGlass,
  HiOutlineXMark,
  HiOutlineArrowPath,
  HiOutlinePlus,
  HiOutlineAdjustmentsHorizontal,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineChevronUp,
  HiOutlineChevronDown,
  HiOutlineArrowsUpDown,
  HiOutlinePhone,
} from "react-icons/hi2";
import { api } from "../../../../lib/api";
import PageHero from "../PageHero";
import { FILTER_SECTION, TABLE_SECTION } from "../../utils/hrisUtils";
import { CreateModal, RequestsPanel } from "./DepositRequests";

/** Saldo per kategori yang > 0 — dibayar di POS lewat "Potong Saldo {kategori}". */
const WALLET_ORDER = ["Deposit", "Kompensasi", "Partnership", "KOL", "Member"];
const walletEntries = (r) => WALLET_ORDER
  .map((w) => [w, Number(r?.wallet_balances?.[w]) || 0])
  .filter(([, v]) => v > 0);

const cn = (...c) => c.filter(Boolean).join(" ");
const fmtIDR = (v) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(v) || 0);
const fmtDate = (v) => {
  if (!v) return "—";
  const d = new Date(String(v).replace(" ", "T"));
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
};
const fmtDateTime = (v) => {
  if (!v) return "—";
  const d = new Date(String(v).replace(" ", "T"));
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};
const SELECT = "mt-1 block w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#5f1340]/40";
const PAGE_SIZE_OPTIONS = [25, 50, 100, "all"];
const CATEGORY_COLORS = {
  KOMPENSASI: "border-cyan-200 bg-cyan-50 text-cyan-800",
  PARTNERSHIP: "border-violet-200 bg-violet-50 text-violet-700",
};

/** Sama dengan header tabel Data Membership. */
function SortTh({ col, label, sortBy, sortDir, onSort, className = "" }) {
  const active = sortBy === col;
  return (
    <th className={cn("px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider cursor-pointer select-none whitespace-nowrap hover:bg-slate-100", active ? "text-[#5f1340] bg-[#5f1340]/10" : "text-slate-500", className)} onClick={() => onSort(col)}>
      <div className="flex items-center gap-1">{label}{active ? (sortDir === "asc" ? <HiOutlineChevronUp className="h-3.5 w-3.5" /> : <HiOutlineChevronDown className="h-3.5 w-3.5" />) : <HiOutlineArrowsUpDown className="h-3.5 w-3.5 opacity-30" />}</div>
    </th>
  );
}

function CategoryBadge({ category }) {
  if (!category) return <span className="text-slate-300">—</span>;
  const key = String(category).toUpperCase();
  const cls = CATEGORY_COLORS[key] || (key.includes("KOL") ? "border-amber-200 bg-amber-50 text-amber-800" : key === "SALDO LAMA" ? "border-slate-200 bg-slate-100 text-slate-600" : "border-slate-200 bg-slate-100 text-slate-700");
  return <span className={cn("whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-bold", cls)}>{key}</span>;
}

const TYPE_LABEL = { Topup: "Top up", Bonus: "Deposit", Refund: "Refund", Payment_Debit: "Dipakai bayar nota" };

/** Detail customer deposit: riwayat saldo + pengajuan deposit. */
function DetailModal({ row, onClose }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    if (!row) return;
    setData(null);
    api(`/waschen/deposit-requests/customers/${row.id}/mutations`).then(setData).catch(() => setData({ data: [], requests: [] }));
  }, [row]);
  if (!row) return null;
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl sm:rounded-3xl">
        <div className="shrink-0 bg-gradient-to-br from-[#5f1340] to-[#3b0a27] px-5 py-4 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/60">Deposit customer</p>
              <h3 className="truncate text-lg font-bold">{row.name}</h3>
              <p className="text-xs text-white/75">{row.customer_code || "—"} · {row.phone || "—"} · {row.outlet_name || "—"}</p>
            </div>
            <button type="button" onClick={onClose} className="rounded-lg p-1 text-white/70 hover:bg-white/10"><HiOutlineXMark className="h-5 w-5" /></button>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {[["Saldo", row.deposit_balance], ["Total masuk", row.total_in], ["Terpakai", row.total_used]].map(([l, v]) => (
              <div key={l} className="rounded-xl bg-white/10 px-2 py-2"><p className="text-[10px] text-white/60">{l}</p><p className="text-sm font-bold tabular-nums">{fmtIDR(v)}</p></div>
            ))}
          </div>
          {walletEntries(row).length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {walletEntries(row).map(([w, v]) => (
                <span key={w} className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold">Saldo {w}: <span className="tabular-nums">{fmtIDR(v)}</span></span>
              ))}
            </div>
          )}
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {!data ? <p className="py-8 text-center text-xs text-slate-400">Memuat...</p> : (
            <>
              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Riwayat saldo</p>
                {data.data.length === 0 ? <p className="text-xs text-slate-400">Belum ada mutasi.</p> : (
                  <ul className="space-y-2">
                    {data.data.map((m) => {
                      const out = m.type === "Payment_Debit";
                      return (
                        <li key={m.id} className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-bold text-slate-800">{TYPE_LABEL[m.type] || m.type}{m.payment_method ? ` · ${m.payment_method}` : ""}{m.order_no ? ` · ${m.order_no}` : ""}</p>
                              <p className="text-[11px] text-slate-400">{fmtDateTime(m.created_at)}{m.outlet_name ? ` · ${m.outlet_name}` : ""}</p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className={cn("font-bold tabular-nums", out ? "text-rose-600" : "text-emerald-700")}>{out ? "−" : "+"}{fmtIDR(m.amount)}</p>
                              <p className="text-[10px] text-slate-400 tabular-nums">saldo {fmtIDR(m.balance_after)}</p>
                            </div>
                          </div>
                          {m.notes && <p className="mt-1 text-[11px] text-slate-500">{m.notes}</p>}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              {data.requests?.length > 0 && (
                <div>
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Pengajuan deposit</p>
                  <ul className="space-y-2">
                    {data.requests.map((r) => (
                      <li key={r.id} className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs">
                        <div className="flex justify-between gap-3">
                          <p className="font-bold text-slate-800">{r.category} · {r.status}</p>
                          <p className="font-bold tabular-nums text-emerald-700">+{fmtIDR(r.amount)}</p>
                        </div>
                        <p className="text-[11px] text-slate-500">{r.reason}</p>
                        {r.refTransactions?.length > 0 && <p className="font-mono text-[11px] font-bold text-[#5f1340]">Nota: {r.refTransactions.map((x) => x.order_no).join(", ")}</p>}
                        <p className="text-[10px] text-slate-400">{fmtDateTime(r.createdAt)} · {r.requestedByName || "—"}{r.reviewedByName ? ` · ${r.status} oleh ${r.reviewedByName}` : ""}</p>
                        {r.rejectedReason && <p className="mt-1 rounded-lg bg-rose-50 px-2 py-1 text-[11px] text-rose-700">Alasan ditolak: {r.rejectedReason}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

/**
 * Data Deposit: customer yang punya saldo deposit tapi BUKAN member (Kompensasi, Partnership, KOL,
 * saldo e-money lama), plus tab Pengajuan dari POS yang menunggu ACC.
 */
export default function DepositData() {
  const [tab, setTab] = useState("data");
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ total: 0, balance: 0, categories: [], pendingCount: 0 });
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [outletId, setOutletId] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [sortBy, setSortBy] = useState("last_at");
  const [sortDir, setSortDir] = useState("desc");
  const handleSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortBy(col); setSortDir("asc"); }
    setPage(1);
  };
  const [outlets, setOutlets] = useState([]);
  const [packages, setPackages] = useState([]);
  const [selected, setSelected] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [toast, setToast] = useState(null);

  const showToast = (type, message) => {
    setToast({ type, message });
    window.setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    api("/waschen/outlets").then((r) => setOutlets(r.data || [])).catch(() => {});
    api("/waschen/deposit-requests/packages").then((r) => setPackages(r.data || [])).catch(() => {});
  }, []);
  useEffect(() => { const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: String(page), pageSize: String(pageSize), sortBy, sortDir });
      if (search) q.set("search", search);
      if (outletId) q.set("outletId", outletId);
      if (category) q.set("category", category);
      const res = await api(`/waschen/deposit-requests/customers?${q}`);
      setRows(res.data || []);
      setMeta(res.meta || { total: 0, balance: 0, categories: [], pendingCount: 0 });
    } catch (err) {
      showToast("error", err.message || "Gagal memuat data deposit");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, outletId, category, sortBy, sortDir]);
  useEffect(() => { load(); }, [load]);

  const perPage = pageSize === "all" ? Math.max(1, Number(meta.total) || 1) : pageSize;
  const totalPages = pageSize === "all" ? 1 : Math.max(1, Math.ceil((meta.total || 0) / perPage));
  const statCards = [
    { l: "Customer Deposit", v: meta.total },
    { l: "Total Saldo", v: fmtIDR(meta.balance), c: "text-emerald-700", small: true },
    ...(meta.categories || []).map((c) => ({ l: c.category, v: fmtIDR(c.amount), sub: `${c.customers} customer`, c: "text-cyan-800", small: true })),
    { l: "Menunggu ACC", v: meta.pendingCount, c: "text-amber-700", onClick: () => setTab("pengajuan") },
  ];

  return (
    <div className="mx-auto max-w-[90rem] space-y-6 p-4 sm:p-6 lg:p-8">
      {toast && (
        <div className={cn("fixed right-4 top-4 z-[200] rounded-xl px-4 py-2.5 text-xs font-semibold shadow-lg", toast.type === "error" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700")}>{toast.message}</div>
      )}
      <PageHero>
        <div className="flex w-full flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Data Deposit</h1>
            <p className="mt-3 text-sm leading-6 text-white/75 sm:text-base">
              Customer dengan saldo deposit tanpa membership — Kompensasi, Partnership, KOL. Tidak hangus & tidak bisa dicairkan.
            </p>
          </div>
          <button type="button" onClick={() => setCreateOpen(true)} className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#5f1340] hover:bg-white/90 sm:self-auto">
            <HiOutlinePlus className="h-4 w-4" /> Tambah Deposit
          </button>
        </div>
      </PageHero>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        {statCards.map((s) => {
          const Tag = s.onClick ? "button" : "div";
          return (
            <Tag key={s.l} type={s.onClick ? "button" : undefined} onClick={s.onClick} className={cn("rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm", s.onClick && "hover:border-amber-300")}>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{s.l}</p>
              <p className={cn("mt-0.5 font-bold", s.small ? "text-lg" : "text-2xl", s.c || "text-slate-800")}>{s.v ?? 0}</p>
              {s.sub && <p className="text-[10px] text-slate-400">{s.sub}</p>}
            </Tag>
          );
        })}
      </div>

      <div className="flex gap-2">
        {[["data", "Data Deposit"], ["pengajuan", `Pengajuan${meta.pendingCount ? ` (${meta.pendingCount})` : ""}`]].map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={cn("rounded-xl px-4 py-2 text-xs font-bold", tab === k ? "bg-[#5f1340] text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50")}>{l}</button>
        ))}
      </div>

      {tab === "pengajuan" ? (
        <RequestsPanel showToast={showToast} reloadKey={reloadKey} onChanged={load} />
      ) : (
        <>
          <section className={FILTER_SECTION}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <div className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500"><HiOutlineAdjustmentsHorizontal className="h-4 w-4" /></div>
                <h2 className="text-sm font-bold text-slate-800 sm:text-base">Filter Data</h2>
              </div>
              <button type="button" aria-label="Muat ulang" onClick={load} className="shrink-0 rounded-xl border border-slate-200 p-2.5 text-slate-500 hover:bg-slate-50"><HiOutlineArrowPath className={cn("h-4 w-4", loading && "animate-spin")} /></button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Cari
                <div className="relative mt-1">
                  <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Nama / no HP / kode" className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-xs font-semibold normal-case tracking-normal text-slate-700 outline-none focus:border-[#5f1340]/40" />
                </div>
              </label>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Outlet
                <select value={outletId} onChange={(e) => { setOutletId(e.target.value); setPage(1); }} className={SELECT}>
                  <option value="">Semua outlet</option>
                  {outlets.map((o) => <option key={o.id} value={o.id}>{o.full_name || o.name}</option>)}
                </select>
              </label>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Kategori
                <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className={SELECT}>
                  <option value="">Semua kategori</option>
                  {packages.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                </select>
              </label>
            </div>
          </section>

          <div className={TABLE_SECTION}>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-500">
                  <tr>
                    <th className="w-12 px-4 py-3 text-center">No</th>
                    <SortTh col="customer_code" label="Kode" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
                    <SortTh col="name" label="Nama" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
                    <th className="px-4 py-3">Alamat</th>
                    <SortTh col="outlet" label="Outlet" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
                    <th className="px-4 py-3">Kategori</th>
                    <SortTh col="last_at" label="Deposit Terakhir" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
                    <SortTh col="total_in" label="Total Masuk" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
                    <th className="px-4 py-3 whitespace-nowrap">Terpakai</th>
                    <SortTh col="deposit_balance" label="Saldo Deposit" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}><td colSpan={10} className="px-4 py-4"><div className="h-3.5 animate-pulse rounded bg-slate-200" /></td></tr>
                  )) : rows.length === 0 ? (
                    <tr><td colSpan={10} className="px-4 py-12 text-center text-slate-400">Tidak ada data deposit</td></tr>
                  ) : rows.map((r, idx) => (
                    <tr key={r.id} onClick={() => setSelected(r)} className="cursor-pointer hover:bg-slate-50/80">
                      <td className="px-4 py-3.5 text-center text-slate-400">{(page - 1) * perPage + idx + 1}</td>
                      <td className="px-4 py-3.5 font-mono font-bold text-[#5f1340]">{r.customer_code || "—"}</td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-800">{r.name || "—"}</p>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-slate-500"><HiOutlinePhone className="h-3 w-3" />{r.phone || "—"}</p>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        <p className="max-w-[16rem] break-words text-[11px] leading-snug line-clamp-2" title={r.address || ""}>{r.address || "—"}</p>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{r.outlet_name || "—"}</td>
                      <td className="px-4 py-3.5"><CategoryBadge category={r.last_category} /></td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">{fmtDate(r.last_at)}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">{fmtIDR(r.total_in)}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-500">{fmtIDR(r.total_used)}</td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <p className="font-semibold text-emerald-700">{fmtIDR(r.deposit_balance)}</p>
                        {walletEntries(r).length > 1 && (
                          <p className="mt-0.5 text-[10px] text-slate-400">{walletEntries(r).map(([w, v]) => `${w} ${fmtIDR(v)}`).join(" · ")}</p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-[11px] text-slate-500">
                  Tampilkan
                  <select
                    aria-label="Jumlah baris per halaman"
                    value={pageSize}
                    onChange={(e) => { setPageSize(e.target.value === "all" ? "all" : Number(e.target.value)); setPage(1); }}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-[#5f1340]/40"
                  >
                    {PAGE_SIZE_OPTIONS.map((o) => <option key={o} value={o}>{o === "all" ? "Semua" : o}</option>)}
                  </select>
                </label>
                <p className="text-[11px] text-slate-400">
                  {pageSize === "all" ? (
                    <>Menampilkan semua <span className="font-semibold text-slate-600">{meta.total}</span> customer</>
                  ) : (
                    <>Hal <span className="font-semibold text-slate-600">{page}</span>/{totalPages} ({meta.total} customer)</>
                  )}
                </p>
              </div>
              {totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <button type="button" aria-label="Halaman sebelumnya" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">
                    <HiOutlineChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" aria-label="Halaman berikutnya" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">
                    <HiOutlineChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <DetailModal row={selected} onClose={() => setSelected(null)} />
      <CreateModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onDone={() => { setCreateOpen(false); load(); setReloadKey((k) => k + 1); }}
        packages={packages}
        showToast={showToast}
      />
    </div>
  );
}
