import { useEffect, useMemo, useState } from "react";
import { HiOutlineArrowsRightLeft, HiOutlineClock, HiOutlineMagnifyingGlass, HiOutlineUser } from "react-icons/hi2";
import { api } from "../../../../lib/api";
import { Panel, cn, fmtDateTime, fmtNum } from "./dashboardShared";
import { ModalShell, StatusChip, fmtKg } from "./OperationalDetailModal";

/**
 * Distribusi nota outlet Drop Point ke cabang produksi (Dashboard Operasional).
 * Tampil hanya bila ada outlet drop point pada filter & periode.
 * Klik kartu → rincian per item: kapan dibagi, oleh siapa, jam berapa, ke cabang mana.
 */

const qtyLabel = (r) => (String(r.unit || "").toLowerCase() === "kg" ? fmtKg(r.qty) : `${fmtNum(r.qty)} ${r.unit || ""}`.trim());
const sizeLabel = (r) => [r.kg ? fmtKg(r.kg) : null, r.non_kg_qty ? `${fmtNum(r.non_kg_qty)} pcs` : null].filter(Boolean).join(" · ") || "-";

function TargetCard({ title, row, tone, onClick, foot }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("flex min-w-0 flex-col rounded-xl border p-3 text-left transition hover:shadow-md", tone)}
    >
      <p className="line-clamp-2 text-xs font-bold">{title}</p>
      <p className="mt-1.5 text-2xl font-extrabold tabular-nums leading-none">
        {fmtNum(row.nota_count)} <span className="text-xs font-bold opacity-70">nota</span>
      </p>
      <p className="mt-1 text-[11px] opacity-80">{fmtNum(row.item_count)} item · {sizeLabel(row)}</p>
      {foot && <p className="mt-1.5 text-[10px] font-semibold opacity-70">{foot}</p>}
    </button>
  );
}

export default function DropPointPanel({ baseQs, periodLabel, onOpen }) {
  const [data, setData] = useState(null);
  const [modal, setModal] = useState(null); // { dp, target: 'all' | 'none' | outletId }

  useEffect(() => {
    let cancel = false;
    api(`/waschen/dashboard/operational/drop-point?${baseQs}`)
      .then((res) => { if (!cancel) setData(res.data || null); })
      .catch(() => { if (!cancel) setData(null); });
    return () => { cancel = true; };
  }, [baseQs]);

  const dropPoints = data?.dropPoints || [];
  if (!dropPoints.length) return null;

  return (
    <>
      <Panel
        title="Distribusi Drop Point"
        subtitle={`${periodLabel} · nota outlet drop point dibagi ke cabang mana · klik kartu untuk rincian (kapan, oleh siapa, jam berapa)`}
      >
        <div className="space-y-5">
          {dropPoints.map((dp) => {
            const assignedItems = dp.targets.reduce((a, t) => a + t.item_count, 0);
            const pctDone = dp.item_count ? Math.round((assignedItems / dp.item_count) * 100) : 0;
            return (
              <div key={dp.drop_point_id} className="min-w-0">
                <div className="mb-2 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#5f1340]">{dp.drop_point_name}</p>
                    <p className="text-[11px] text-slate-500">
                      {fmtNum(dp.nota_count)} nota · {fmtNum(dp.item_count)} item · {sizeLabel(dp)}
                      {" · "}
                      <b className={dp.unassigned_nota ? "text-amber-700" : "text-emerald-700"}>
                        {dp.unassigned_nota ? `${fmtNum(dp.unassigned_nota)} nota belum dibagi` : "semua sudah dibagi"}
                      </b>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModal({ dp, target: "all" })}
                    className="self-start rounded-lg border border-[#5f1340]/20 px-3 py-1.5 text-[11px] font-bold text-[#5f1340] hover:bg-[#5f1340]/5 sm:self-auto"
                  >
                    Lihat semua rincian
                  </button>
                </div>
                <div className="mb-3 h-2 overflow-hidden rounded-full bg-amber-100" title={`${pctDone}% item sudah dibagi`}>
                  <div className="h-full rounded-full bg-[#5f1340]" style={{ width: `${pctDone}%` }} />
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
                  {dp.targets.map((t) => (
                    <TargetCard
                      key={t.outlet_id}
                      title={`→ ${t.outlet_name}`}
                      row={t}
                      tone="border-[#5f1340]/20 bg-[#5f1340]/[0.04] text-[#5f1340]"
                      foot={t.last_assigned_at ? `Terakhir dibagi ${fmtDateTime(t.last_assigned_at)}` : null}
                      onClick={() => setModal({ dp, target: String(t.outlet_id) })}
                    />
                  ))}
                  {dp.unassigned && (
                    <TargetCard
                      title="Belum dibagi (dikerjakan / menunggu di drop point)"
                      row={dp.unassigned}
                      tone="border-amber-200 bg-amber-50 text-amber-800"
                      onClick={() => setModal({ dp, target: "none" })}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      {modal && (
        <DropPointModal
          dp={modal.dp}
          initialTarget={modal.target}
          baseQs={baseQs}
          periodLabel={periodLabel}
          onClose={() => setModal(null)}
          onOpen={onOpen}
        />
      )}
    </>
  );
}

function DropPointModal({ dp, initialTarget, baseQs, periodLabel, onClose, onOpen }) {
  const [rows, setRows] = useState([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [target, setTarget] = useState(initialTarget);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    const qs = new URLSearchParams(baseQs);
    qs.set("detail", "1");
    qs.set("dropPointId", String(dp.drop_point_id));
    api(`/waschen/dashboard/operational/drop-point?${qs}`)
      .then((res) => {
        if (cancel) return;
        setRows(res.data?.rows || []);
        setTruncated(Boolean(res.data?.truncated));
      })
      .catch((err) => { if (!cancel) setError(err.message || "Gagal memuat rincian"); })
      .finally(() => { if (!cancel) setLoading(false); });
    return () => { cancel = true; };
  }, [baseQs, dp.drop_point_id]);

  const tabs = useMemo(() => [
    ["all", "Semua"],
    ...dp.targets.map((t) => [String(t.outlet_id), t.outlet_name]),
    ...(dp.unassigned ? [["none", "Belum dibagi"]] : []),
  ], [dp]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (target === "none" && r.production_outlet_id != null) return false;
      if (target !== "all" && target !== "none" && String(r.production_outlet_id) !== target) return false;
      if (!q) return true;
      return [r.order_no, r.customer_name, r.customer_address, r.assigned_by_name, r.production_outlet_name, r.service_name]
        .some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [rows, target, search]);

  const totals = useMemo(() => ({
    nota: new Set(shown.map((r) => r.order_no)).size,
    items: shown.length,
    kg: shown.reduce((a, r) => a + (String(r.unit || "").toLowerCase() === "kg" ? Number(r.qty) || 0 : 0), 0),
  }), [shown]);

  // Siapa yang membagi (jumlah item) pada tampilan saat ini
  const byPerson = useMemo(() => {
    const m = new Map();
    shown.forEach((r) => {
      if (r.production_outlet_id == null) return;
      const k = r.assigned_by_name || "Tidak tercatat";
      m.set(k, (m.get(k) || 0) + 1);
    });
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [shown]);

  return (
    <ModalShell title={`Distribusi — ${dp.drop_point_name}`} subtitle={`${periodLabel} · berdasarkan tanggal nota dibuat`} onClose={onClose}>
      <div className="shrink-0 space-y-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-6">
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1">
          {tabs.map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTarget(k)}
              className={cn(
                "shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition",
                target === k ? (k === "none" ? "bg-amber-500 text-white" : "bg-[#5f1340] text-white") : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100",
              )}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="relative">
          <HiOutlineMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nota, customer, yang membagi, cabang…"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-[#5f1340]/40 focus:ring-2 focus:ring-[#5f1340]/10"
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
          <span><b className="text-slate-800">{fmtNum(totals.nota)}</b> nota · <b className="text-slate-800">{fmtNum(totals.items)}</b> item · <b className="text-slate-800">{fmtKg(totals.kg)}</b></span>
          {byPerson.length > 0 && (
            <span className="inline-flex flex-wrap items-center gap-1">
              <span className="text-slate-400">Dibagi oleh:</span>
              {byPerson.map(([name, n]) => (
                <span key={name} className="rounded-full bg-white px-2 py-0.5 font-semibold text-slate-700 ring-1 ring-slate-200">{name} · {fmtNum(n)}</span>
              ))}
            </span>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-6">
        {loading ? (
          <p className="py-10 text-center text-xs text-slate-400">Memuat rincian…</p>
        ) : error ? (
          <p className="py-10 text-center text-xs text-rose-600">{error}</p>
        ) : !shown.length ? (
          <p className="py-10 text-center text-xs text-slate-400">Tidak ada item</p>
        ) : (
          <>
            {/* Desktop: tabel */}
            <table className="hidden w-full text-xs lg:table">
              <thead className="sticky top-0 z-10 bg-white">
                <tr className="border-b border-slate-200 text-left text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="py-2 pr-3 font-semibold">Waktu Dibagi</th>
                  <th className="py-2 pr-3 font-semibold">Oleh</th>
                  <th className="py-2 pr-3 font-semibold">Ke Cabang</th>
                  <th className="py-2 pr-3 font-semibold">Nota</th>
                  <th className="py-2 pr-3 font-semibold">Customer</th>
                  <th className="py-2 pr-3 font-semibold">Item</th>
                  <th className="py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shown.map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className="whitespace-nowrap py-2.5 pr-3 font-semibold text-slate-700">{r.assigned_at ? fmtDateTime(r.assigned_at) : "—"}</td>
                    <td className="py-2.5 pr-3 text-slate-700">{r.production_outlet_id != null ? (r.assigned_by_name || <span className="italic text-slate-400">Tidak tercatat</span>) : "—"}</td>
                    <td className="py-2.5 pr-3">
                      {r.production_outlet_name
                        ? <span className="font-bold text-[#5f1340]">{r.production_outlet_name}</span>
                        : <span className="font-semibold text-amber-700">Belum dibagi</span>}
                    </td>
                    <td className="py-2.5 pr-3">
                      <button type="button" onClick={() => onOpen?.(r.order_no)} className="font-mono font-bold text-[#5f1340] hover:underline">{r.order_no}</button>
                      <p className="text-[10px] text-slate-400">Nota {fmtDateTime(r.created_at)}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-slate-800">{r.customer_name || "-"}</p>
                      {r.customer_address && <p className="text-[10px] text-slate-400">{r.customer_address}</p>}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{r.service_name} · <b>{qtyLabel(r)}</b></td>
                    <td className="py-2.5"><StatusChip status={r.item_work_status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* HP: kartu */}
            <div className="grid gap-2 lg:hidden">
              {shown.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <button type="button" onClick={() => onOpen?.(r.order_no)} className="min-w-0 break-all text-left font-mono text-sm font-bold text-[#5f1340]">{r.order_no}</button>
                    <StatusChip status={r.item_work_status} />
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-800">{r.customer_name || "-"}{r.customer_address ? <span className="font-normal text-slate-400"> · {r.customer_address}</span> : null}</p>
                  <p className="text-[11px] text-slate-500">{r.service_name} · <b>{qtyLabel(r)}</b> · Nota {fmtDateTime(r.created_at)}</p>
                  <div className={cn("mt-2 rounded-lg px-2.5 py-2 text-[11px]", r.production_outlet_id != null ? "bg-[#5f1340]/[0.05]" : "bg-amber-50")}>
                    {r.production_outlet_id != null ? (
                      <>
                        <p className="flex items-center gap-1.5 font-bold text-[#5f1340]"><HiOutlineArrowsRightLeft className="h-3.5 w-3.5" />{r.production_outlet_name}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-slate-600">
                          <span className="inline-flex items-center gap-1"><HiOutlineClock className="h-3.5 w-3.5" />{r.assigned_at ? fmtDateTime(r.assigned_at) : "—"}</span>
                          <span className="inline-flex items-center gap-1"><HiOutlineUser className="h-3.5 w-3.5" />{r.assigned_by_name || "Tidak tercatat"}</span>
                        </p>
                      </>
                    ) : (
                      <p className="font-semibold text-amber-700">Belum dibagi</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {truncated && <p className="py-3 text-center text-[11px] text-amber-700">Menampilkan 2.000 item pertama — persempit periode untuk melihat semua.</p>}
          </>
        )}
      </div>
    </ModalShell>
  );
}
