import { HiOutlineClock } from "react-icons/hi2";

// 'YYYY-MM-DD HH:mm:ss' (WIB dari server) → '01 Des 2026 10:49'
export function fmtDraftTime(str) {
  if (!str) return "";
  const m = String(str).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  if (!m) return str;
  const bulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return `${m[3]} ${bulan[parseInt(m[2], 10) - 1]} ${m[1]} ${m[4]}:${m[5]}`;
}

/** Badge kecil "Draft" untuk daftar transaksi (draft kurang kirim dari LMS) */
export function KurangKirimDraftBadge({ draft }) {
  if (!draft) return null;
  return (
    <span
      title={`Draft pengiriman kurang kirim${draft.saved_by_name ? ` oleh ${draft.saved_by_name}` : ""} · ${fmtDraftTime(draft.saved_at)} (belum TTD)`}
      className="mt-1 block w-fit mx-auto rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-700"
    >
      Draft
    </span>
  );
}

/** Kartu draft pengiriman kurang kirim (disimpan valet di LMS, belum TTD / belum jadi Surat Jalan) */
export default function KurangKirimDraftCard({ draft }) {
  if (!draft) return null;
  const items = draft.items || [];
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-white text-amber-600">
            <HiOutlineClock className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-amber-800">Draft Pengiriman Kurang Kirim (belum TTD)</h4>
            <p className="text-[11px] text-amber-700/90">
              Disimpan{draft.saved_by_name ? ` oleh ${draft.saved_by_name}` : ""} · {fmtDraftTime(draft.saved_at)} WIB.
              Belum menjadi Surat Jalan dan belum mengubah jumlah bersih.
            </p>
          </div>
        </div>
        <span className="rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-700 tabular-nums">
          {draft.total_qty || 0} pcs
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-3">
        <div><span className="text-amber-700/70">Petugas IKM: </span><span className="font-semibold text-slate-700">{draft.valet_name || "—"}</span></div>
        <div><span className="text-amber-700/70">No. Kendaraan: </span><span className="font-semibold text-slate-700">{draft.vehicle_number || "—"}</span></div>
        <div><span className="text-amber-700/70">Penerima RS: </span><span className="font-semibold text-slate-700">{draft.hospital_staff || "—"}</span></div>
      </div>

      {items.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-amber-100 bg-white">
          <table className="w-full text-left text-[11px]">
            <thead>
              <tr className="bg-amber-50/70 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-3 py-2 w-8 text-center">No</th>
                <th className="px-3 py-2">Nama Linen</th>
                <th className="px-3 py-2">Ruangan</th>
                <th className="px-3 py-2 text-center">Jumlah Kirim</th>
                <th className="px-3 py-2">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((it, i) => (
                <tr key={i} className="text-slate-700">
                  <td className="px-3 py-2 text-center text-slate-400">{i + 1}</td>
                  <td className="px-3 py-2 font-semibold">{it.linen_display_name}</td>
                  <td className="px-3 py-2">{it.room_name || "Semua Ruangan"}</td>
                  <td className="px-3 py-2 text-center font-bold tabular-nums">{it.qty_delivered}</td>
                  <td className="px-3 py-2 text-slate-500">{it.notes || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-[11px] italic text-amber-700/80">Belum ada jumlah kirim yang diisi.</p>
      )}
    </div>
  );
}
