import { useCallback, useEffect, useMemo, useState } from "react";
import { HiOutlineArrowPath, HiOutlineArrowDownTray, HiOutlineInformationCircle } from "react-icons/hi2";
import { api } from "../../../lib/api";
import PageHero from "../../my-waschen/components/PageHero";
import useLiveRefresh from "../../my-waschen/hooks/useLiveRefresh";
import { WhTable, TableMessage, CardMessage, CardField, Toolbar, SearchBox } from "../components/WhTable";
import useWaschenOutlets from "../hooks/useWaschenOutlets";
import CutoffPeriodFilter from "../../my-waschen/components/CutoffPeriodFilter";
import useCutoffPeriod from "../../my-waschen/hooks/useCutoffPeriod";
import { cn, fmtQty, fmtDateTime, fmtName, TD } from "../utils/whFormat";

const HEAD = [
  { label: "No", className: "w-14" },
  { label: "Item" },
  { label: "Stok Awal" },
  { label: "Stock In" },
  { label: "SO Outlet" },
  { label: "SO Management" },
  { label: "Stok Akhir" },
  { label: "Pemakaian" },
  { label: "Selisih" },
];

function Count({ value }) {
  if (!value) return <span className="text-slate-300">—</span>;
  return (
    <span className="block leading-tight">
      <span className="font-semibold tabular-nums text-slate-800">{fmtQty(value.qty)}</span>
      <span className="mt-0.5 block text-[11px] text-slate-400">{fmtDateTime(value.at)}{value.by ? ` · ${fmtName(value.by).split(" ")[0]}` : ""}</span>
    </span>
  );
}

function Selisih({ value }) {
  if (value == null) return <span className="text-slate-300">—</span>;
  if (value === 0) return <span className="tabular-nums text-slate-500">0</span>;
  // positif = stok sistem lebih besar dari fisik (barang kurang)
  return (
    <span className={cn("rounded-md px-2 py-0.5 font-bold tabular-nums", value > 0 ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-700")}>
      {value > 0 ? "−" : "+"}{fmtQty(Math.abs(value))}
    </span>
  );
}

function downloadCsv(rows, outletName, periodLabel) {
  const head = ["Item", "Satuan", "Stok Awal", "Stock In", "SO Outlet", "SO Management", "Stok Akhir", "Pemakaian", "Selisih"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = rows.map((r) => [
    r.item_name, r.unit, r.stok_awal, r.stock_in, r.so_outlet?.qty ?? "", r.so_management?.qty ?? "",
    r.stok_akhir, r.pemakaian, r.selisih ?? "",
  ].map(esc).join(","));
  const blob = new Blob(["\ufeff" + [head.map(esc).join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `Laporan Stok ${outletName} ${periodLabel}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/**
 * Waschen Laundry → Laporan Periode (cutoff 26–25), agent/WarehouseWaschen.md bagian B.
 * Pemakaian = Stok Awal + Stock In − Stok Akhir. Stok Akhir = SO resmi (SO Management, kalau tidak ada
 * Set outlet terakhir) + barang masuk sesudahnya, dan menjadi Stok Awal periode berikutnya.
 */
export default function WaschenReport() {
  const { outlets, outletId, setOutletId } = useWaschenOutlets();
  const cutoff = useCutoffPeriod();
  const { dateFrom, dateTo, isCustomDate, selectedYear, selectedMonth } = cutoff;
  // Cutoff bulanan → period=YYYY-MM (Stok Awal = Stok Akhir resmi periode lalu); Custom → rentang tanggal
  const query = isCustomDate
    ? (dateFrom && dateTo ? `date_from=${dateFrom}&date_to=${dateTo}` : "")
    : (selectedYear && selectedMonth ? `period=${selectedYear}-${String(selectedMonth).padStart(2, "0")}` : "");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [onlyMoving, setOnlyMoving] = useState(false);

  const load = useCallback(async (quiet = false) => {
    if (!outletId || !query) return;
    if (!quiet) setLoading(true);
    try {
      const r = await api(`/warehouse/waschen/report?outlet_id=${outletId}&${query}`);
      setData(r);
      setError("");
    } catch (e) {
      if (!quiet) setError(e.message);
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [outletId, query]);

  useEffect(() => { load(); }, [load]);
  // Periode berjalan berubah terus (Set / SO / barang masuk) → muat ulang otomatis
  useLiveRefresh(() => { if (data?.period?.is_current) load(true); }, 15000);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.data || []).filter((r) =>
      (!q || `${r.item_name} ${r.item_code || ""}`.toLowerCase().includes(q))
      && (!onlyMoving || r.stock_in || r.pemakaian || r.so_outlet || r.so_management));
  }, [data, search, onlyMoving]);
  const noBase = (data?.data || []).length > 0 && (data?.data || []).every((r) => !r.has_data);
  const periodLabel = `${dateFrom} sd ${dateTo}`;
  const outletName = data?.outlet?.name || "";

  const cards = loading ? <CardMessage loading /> : rows.length === 0 ? <CardMessage text="Tidak ada item" /> : rows.map((r) => (
    <div key={r.item_id} className="space-y-3 px-4 py-4">
      <p className="font-semibold text-slate-800">{r.item_name} <span className="text-xs font-normal text-slate-400">{r.unit}</span></p>
      <div className="grid grid-cols-3 gap-2">
        <CardField label="Stok Awal"><span className="tabular-nums">{fmtQty(r.stok_awal)}</span></CardField>
        <CardField label="Stock In"><span className="tabular-nums">{r.stock_in ? `+${fmtQty(r.stock_in)}` : "—"}</span></CardField>
        <CardField label="Stok Akhir"><b className="tabular-nums">{fmtQty(r.stok_akhir)}</b></CardField>
        <CardField label="SO Outlet"><Count value={r.so_outlet} /></CardField>
        <CardField label="SO Mgmt"><Count value={r.so_management} /></CardField>
        <CardField label="Pemakaian"><b className="tabular-nums text-[#5f1340]">{fmtQty(r.pemakaian)}</b></CardField>
      </div>
      {r.selisih != null && <CardField label="Selisih"><Selisih value={r.selisih} /></CardField>}
    </div>
  ));

  return (
    <div className="mx-auto max-w-[1600px] space-y-4 p-4 sm:p-6">
      <PageHero>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">Laporan Periode</h1>
          <p className="mt-1 text-sm text-white/75">Stok awal · masuk · SO · pemakaian</p>
        </div>
      </PageHero>

      <section className="min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4 lg:p-5">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-3">
          <select value={outletId || ""} onChange={(e) => setOutletId(Number(e.target.value))}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm outline-none focus:border-[#5f1340]">
            {outlets.map((o) => <option key={o.id} value={o.id}>{o.name || o.full_name}</option>)}
          </select>
          <button type="button" onClick={() => load()} disabled={loading}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#5f1340] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#4d0f34] disabled:opacity-60 sm:w-auto">
            <HiOutlineArrowPath className={cn("h-4 w-4", loading && "animate-spin")} /> Refresh
          </button>
        </div>
        <CutoffPeriodFilter cutoff={cutoff} />
      </section>

      {noBase && (
        <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <HiOutlineInformationCircle className="mt-0.5 h-4 w-4 shrink-0" />
          Belum ada Set / SO / saldo awal untuk outlet ini sampai akhir periode, jadi angka masih 0.
        </div>
      )}
      {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">{error}</div>}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <Toolbar>
          <SearchBox value={search} onChange={setSearch} placeholder="Cari item..." />
          <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-slate-600">
            <input type="checkbox" checked={onlyMoving} onChange={(e) => setOnlyMoving(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-[#5f1340]" />
            Hanya yang ada pergerakan
          </label>
          <button type="button" disabled={!rows.length} onClick={() => downloadCsv(rows, outletName, periodLabel)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 sm:ml-auto">
            <HiOutlineArrowDownTray className="h-4 w-4" /> CSV
          </button>
        </Toolbar>

        <WhTable head={HEAD} cards={cards}>
          {loading ? (
            <TableMessage colSpan={HEAD.length} loading />
          ) : rows.length === 0 ? (
            <TableMessage colSpan={HEAD.length} text="Tidak ada item" />
          ) : rows.map((r, i) => (
            <tr key={r.item_id} className="transition hover:bg-slate-50/70">
              <td className={cn(TD, "tabular-nums text-slate-400")}>{i + 1}</td>
              <td className={TD}>
                <p className="font-semibold text-slate-800">{r.item_name}</p>
                <p className="text-[11px] text-slate-400">{r.unit}</p>
              </td>
              <td className={cn(TD, "tabular-nums")}>{fmtQty(r.stok_awal)}</td>
              <td className={cn(TD, "tabular-nums", r.stock_in ? "font-semibold text-sky-700" : "text-slate-300")}>
                {r.stock_in ? `+${fmtQty(r.stock_in)}` : "—"}
              </td>
              <td className={TD}><Count value={r.so_outlet} /></td>
              <td className={TD}><Count value={r.so_management} /></td>
              <td className={cn(TD, "font-bold tabular-nums text-slate-800")}>{fmtQty(r.stok_akhir)}</td>
              <td className={cn(TD, "font-bold tabular-nums", r.pemakaian < 0 ? "text-rose-600" : "text-[#5f1340]")}>{fmtQty(r.pemakaian)}</td>
              <td className={TD}><Selisih value={r.selisih} /></td>
            </tr>
          ))}
        </WhTable>
        <p className="border-t border-slate-100 px-4 py-3 text-[11px] text-slate-400 sm:px-5">
          Pemakaian = Stok Awal + Stock In − Stok Akhir. Stok Akhir = SO Management terakhir (bila tidak ada, Set outlet terakhir)
          + barang masuk sesudahnya, dan menjadi Stok Awal periode berikutnya. Selisih = stok sistem − SO Management (merah = barang kurang).
          {data?.period?.is_current && " Periode berjalan: angka masih bisa berubah."}
        </p>
      </section>
    </div>
  );
}
