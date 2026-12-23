import { useCallback, useEffect, useMemo, useState } from "react";
import {
  HiOutlineArchiveBox, HiOutlineExclamationTriangle, HiOutlineTruck, HiOutlineArrowPath,
  HiOutlineClipboardDocumentCheck, HiOutlineChevronRight, HiOutlineCheckCircle,
} from "react-icons/hi2";
import { api, apiUpload } from "../../../lib/api";
import PageHero from "../../my-waschen/components/PageHero";
import useLiveRefresh from "../../my-waschen/hooks/useLiveRefresh";
import { WhModal, FieldLabel, PhotoInput, BtnPrimary, BtnSecondary } from "../components/WhModal";
import { WhTable, TableMessage, CardMessage, CardField, Toolbar, SearchBox, Segmented } from "../components/WhTable";
import useWaschenOutlets from "../hooks/useWaschenOutlets";
import { HeroSelect, LastCount, OutletItemHistoryModal } from "../components/WaschenShared";
import { cn, fmtQty, parseQty, cleanQtyInput, inputCls, TD } from "../utils/whFormat";

const HEAD = [
  { label: "No", className: "w-14" },
  { label: "Item" },
  { label: "Stok" },
  { label: "Min" },
  { label: "Set Outlet Terakhir" },
  { label: "SO Management Terakhir" },
  { label: "Aksi" },
];

const STAT_TONE = {
  slate: "bg-slate-50 text-slate-600 ring-slate-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
  sky: "bg-sky-50 text-sky-600 ring-sky-100",
};

function StatCard({ icon: Icon, label, value, tone, onClick }) {
  return (
    <button type="button" onClick={onClick}
      className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-slate-300 hover:shadow">
      <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl ring-1", STAT_TONE[tone])}>
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-2xl font-bold leading-none tabular-nums text-slate-800">{value == null ? "–" : fmtQty(value)}</span>
        <span className="mt-1 block truncate text-xs font-semibold text-slate-500">{label}</span>
      </span>
    </button>
  );
}

function SoButton({ onClick }) {
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); onClick(); }}
      className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#5f1340]/20 bg-[#5f1340]/5 px-2.5 text-xs font-semibold text-[#5f1340] transition hover:bg-[#5f1340]/10">
      <HiOutlineClipboardDocumentCheck className="h-4 w-4" /> SO
    </button>
  );
}

function StockCell({ r }) {
  return (
    <>
      <span className={cn("font-bold tabular-nums", r.is_low ? "text-amber-700" : "text-slate-800")}>{fmtQty(r.qty_current)}</span>
      <span className="text-slate-400"> {r.unit}</span>
      {r.in_transit > 0 && <span className="block text-[11px] font-semibold text-sky-700">+{fmtQty(r.in_transit)} dikirim</span>}
    </>
  );
}

/** SO Management: hitung fisik oleh management → langsung jadi stok terkini outlet. */
function SoModal({ outletId, outletName, row, onClose, onDone, onError }) {
  const [qty, setQty] = useState("");
  const [notes, setNotes] = useState("");
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const q = parseQty(qty);
  const filled = qty.trim() !== "";
  const diff = filled ? Math.round((q - row.qty_current) * 100) / 100 : 0;

  const submit = async () => {
    if (!filled || q < 0) return onError("Isi hasil hitung fisik");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("outlet_id", String(outletId));
      fd.append("lines", JSON.stringify([{ item_id: row.item_id, qty: q }]));
      if (notes.trim()) fd.append("notes", notes.trim());
      if (photo) fd.append("photo", photo);
      const r = await apiUpload("/warehouse/waschen/stock-count", fd);
      onDone(r.message || "SO Management tersimpan");
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <WhModal title="SO Management" subtitle={`${row.item_name} · ${outletName}`} icon={HiOutlineClipboardDocumentCheck} tone="violet"
      busy={busy} onClose={onClose}
      footer={<>
        <BtnSecondary onClick={onClose} disabled={busy}>Batal</BtnSecondary>
        <BtnPrimary onClick={submit} busy={busy} disabled={busy}>Simpan SO</BtnPrimary>
      </>}>
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
        <div><p className="text-slate-400">Stok sistem</p><p className="font-bold text-slate-800">{fmtQty(row.qty_current)} {row.unit}</p></div>
        <div><p className="text-slate-400">Set outlet terakhir</p><p className="font-bold text-slate-800">{row.last_outlet ? `${fmtQty(row.last_outlet.qty)} ${row.unit || ""}` : "—"}</p></div>
      </div>
      <div>
        <FieldLabel required>Hasil hitung fisik ({row.unit || "-"})</FieldLabel>
        <input value={qty} onChange={(e) => setQty(cleanQtyInput(e.target.value))} inputMode="decimal" autoFocus className={inputCls} placeholder="mis. 12" />
        {filled && diff !== 0 && (
          <p className={cn("mt-1 text-xs font-semibold", diff < 0 ? "text-rose-600" : "text-emerald-600")}>
            Selisih {diff > 0 ? "+" : ""}{fmtQty(diff)} dari stok sistem
          </p>
        )}
      </div>
      <div>
        <FieldLabel>Catatan</FieldLabel>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} className={inputCls} />
      </div>
      <PhotoInput file={photo} onChange={setPhoto} />
    </WhModal>
  );
}

/**
 * Waschen Laundry → Stok Outlet (model WMS).
 * Stok terkini = Set / SO terakhir + barang masuk sesudahnya. Outlet "Set" dari POS/Mobile,
 * management melakukan SO di sini. Data dimuat ulang otomatis tiap 10 detik.
 */
export default function WaschenStock() {
  const { outlets, outletId, setOutletId } = useWaschenOutlets();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [soRow, setSoRow] = useState(null);
  const [historyRow, setHistoryRow] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const load = useCallback(async (quiet = false) => {
    if (!outletId) return;
    if (!quiet) setLoading(true);
    try {
      const r = await api(`/warehouse/waschen/stock?outlet_id=${outletId}`);
      setData(r);
    } catch (e) {
      if (!quiet) showToast(e.message, "error");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [outletId, showToast]);

  useEffect(() => { load(); }, [load]);
  useLiveRefresh(() => load(true), 10000);

  const closeHistory = useCallback(() => setHistoryRow(null), []);
  const historyError = useCallback((m) => showToast(m, "error"), [showToast]);

  const rows = useMemo(() => data?.data || [], [data]);
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) =>
      (!q || `${r.item_name} ${r.item_code || ""}`.toLowerCase().includes(q))
      && (filter === "all" || (filter === "low" && r.is_low) || (filter === "transit" && r.in_transit > 0)));
  }, [rows, search, filter]);
  const outletName = data?.outlet?.name || outlets.find((o) => String(o.id) === String(outletId))?.name || "";
  const summary = data?.summary;

  const cards = loading ? <CardMessage loading /> : visible.length === 0 ? <CardMessage text="Tidak ada item" /> : visible.map((r) => (
    <div key={r.item_id} onClick={() => setHistoryRow(r)} className="cursor-pointer space-y-3 px-4 py-4 active:bg-slate-50">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-slate-800">{r.item_name}</p>
          <p className="text-xs text-slate-400">{r.item_code} · min {fmtQty(r.min_stock)}</p>
        </div>
        <SoButton onClick={() => setSoRow(r)} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <CardField label="Stok"><StockCell r={r} /></CardField>
        <CardField label="Set Outlet"><LastCount value={r.last_outlet} unit={r.unit} /></CardField>
        <CardField label="SO Mgmt"><LastCount value={r.last_management} unit={r.unit} /></CardField>
      </div>
    </div>
  ));

  return (
    <div className="mx-auto max-w-[1600px] space-y-4 p-4 sm:p-6">
      {toast && (
        <div className={cn("fixed right-5 top-5 z-[10000] flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white shadow-xl",
          toast.type === "error" ? "bg-rose-600" : "bg-emerald-600")}>
          {toast.type === "error" ? <HiOutlineExclamationTriangle className="h-4 w-4" /> : <HiOutlineCheckCircle className="h-4 w-4" />}
          {toast.message}
        </div>
      )}

      <PageHero>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">Stok Outlet</h1>
          <p className="mt-1 text-sm text-white/75">Stok terkini · Set outlet · SO Management</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <HeroSelect value={outletId} onChange={setOutletId}>
            {outlets.map((o) => <option key={o.id} value={o.id}>{o.name || o.full_name}</option>)}
          </HeroSelect>
          <button type="button" onClick={() => load()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 text-xs font-semibold text-white hover:bg-white/15">
            <HiOutlineArrowPath className="h-4 w-4" /> Refresh
          </button>
        </div>
      </PageHero>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard icon={HiOutlineArchiveBox} tone="slate" label="Item" value={summary?.items} onClick={() => setFilter("all")} />
        <StatCard icon={HiOutlineExclamationTriangle} tone="amber" label="Di Bawah Min" value={summary?.low} onClick={() => setFilter("low")} />
        <StatCard icon={HiOutlineTruck} tone="sky" label="Dalam Pengiriman" value={summary?.in_transit} onClick={() => setFilter("transit")} />
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <Toolbar>
          <SearchBox value={search} onChange={setSearch} placeholder="Cari item..." />
          <div className="sm:ml-auto">
            <Segmented value={filter} onChange={setFilter} options={[
              { key: "all", label: "Semua" },
              { key: "low", label: "Di Bawah Min", count: summary?.low },
              { key: "transit", label: "Dikirim" },
            ]} />
          </div>
        </Toolbar>

        <WhTable head={HEAD} cards={cards}>
          {loading ? (
            <TableMessage colSpan={HEAD.length} loading />
          ) : visible.length === 0 ? (
            <TableMessage colSpan={HEAD.length} text="Tidak ada item" />
          ) : visible.map((r, i) => (
            <tr key={r.item_id} onClick={() => setHistoryRow(r)} title="Lihat riwayat Set / SO & barang masuk"
              className={cn("group cursor-pointer transition hover:bg-slate-50/70", r.is_low && "bg-amber-50/40")}>
              <td className={cn(TD, "tabular-nums text-slate-400")}>{i + 1}</td>
              <td className={TD}>
                <p className="inline-flex items-center gap-1 font-semibold text-slate-800 group-hover:text-[#5f1340]">
                  {r.item_name}
                  <HiOutlineChevronRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-[#5f1340]" />
                </p>
                <p className="text-[11px] text-slate-400">{r.item_code}</p>
              </td>
              <td className={cn(TD, "whitespace-nowrap")}><StockCell r={r} /></td>
              <td className={cn(TD, "tabular-nums text-slate-500")}>{fmtQty(r.min_stock)}</td>
              <td className={TD}><LastCount value={r.last_outlet} unit={r.unit} /></td>
              <td className={TD}><LastCount value={r.last_management} unit={r.unit} /></td>
              <td className={TD}><SoButton onClick={() => setSoRow(r)} /></td>
            </tr>
          ))}
        </WhTable>
      </section>

      {soRow && (
        <SoModal outletId={outletId} outletName={outletName} row={soRow} onClose={() => setSoRow(null)}
          onError={(m) => showToast(m, "error")}
          onDone={(m) => { setSoRow(null); showToast(m); load(true); }} />
      )}
      {historyRow && (
        <OutletItemHistoryModal outletId={outletId} row={historyRow} onClose={closeHistory} onError={historyError} />
      )}
    </div>
  );
}
