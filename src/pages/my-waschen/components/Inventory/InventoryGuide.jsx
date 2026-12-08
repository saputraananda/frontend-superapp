import { createPortal } from "react-dom";
import {
  HiOutlineXMark,
  HiOutlineClock,
  HiOutlineCalendarDays,
  HiOutlineArrowsUpDown,
  HiOutlineAdjustmentsHorizontal,
  HiOutlinePencilSquare,
  HiOutlineTrash,
} from "react-icons/hi2";

const WHO = {
  mgmt: { label: "Management", cls: "bg-[#5f1340]/10 text-[#5f1340]" },
  outlet: { label: "Tim outlet", cls: "bg-sky-50 text-sky-700" },
  auto: { label: "Otomatis", cls: "bg-slate-100 text-slate-600" },
};

function Who({ k }) {
  const w = WHO[k];
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold ${w.cls}`}>
      {w.label}
    </span>
  );
}

/** Panduan singkat kolom & tombol halaman Manajemen Inventory. */
export default function InventoryGuide({ open, onClose, showBom }) {
  if (!open) return null;

  const columns = [
    {
      name: "Stok Awal",
      who: ["mgmt"],
      text: "Stok fisik saat periode dimulai (tanggal di bawah angka). Titik nol perhitungan.",
    },
    {
      name: "Min",
      who: ["mgmt"],
      text: "Batas minimum. Kalau Sisa sampai di angka ini, item ditandai Low dan perlu dipesan.",
    },
    ...(showBom
      ? [
          {
            name: "Seharusnya",
            who: ["auto"],
            text: "Perkiraan pemakaian dari BOM × item nota yang sudah selesai.",
          },
        ]
      : []),
    {
      name: "Aktual",
      who: ["outlet", "mgmt"],
      text: "Total barang yang DIPAKAI sejak Stok Awal. Hanya bertambah dari input “Pemakaian”.",
    },
    {
      name: "Sisa",
      who: ["outlet", "auto"],
      text: "Stok yang ada sekarang. Berkurang saat input Pemakaian, berganti saat “Set sisa” (hitung fisik) atau restock.",
    },
    ...(showBom
      ? [{ name: "Selisih", who: ["auto"], text: "Seharusnya − Aktual. Plus = pemakaian kurang dari perkiraan BOM." }]
      : []),
    { name: "Status", who: ["auto"], text: "Low = Sisa ≤ Min. OK = masih di atas Min." },
  ];

  const actions = [
    { icon: HiOutlineClock, text: "Riwayat stok item" },
    { icon: HiOutlineCalendarDays, text: "Set Stok Awal periode" },
    { icon: HiOutlineArrowsUpDown, text: "Restock: barang datang (+), keluar (−), atau set angka" },
    { icon: HiOutlineAdjustmentsHorizontal, text: "Atur Min / Par" },
    { icon: HiOutlinePencilSquare, text: "Edit data item" },
    { icon: HiOutlineTrash, text: "Lepas item dari outlet" },
  ];

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/50 p-3 sm:p-6" onClick={onClose}>
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-bold text-slate-800">Panduan Inventory</h3>
          <button type="button" onClick={onClose} aria-label="Tutup" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <HiOutlineXMark className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto px-5 py-4 text-sm">
          <section>
            <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">Kolom</h4>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {columns.map((c) => (
                <div key={c.name} className="grid gap-1 px-3 py-2.5 sm:grid-cols-[7rem_8.5rem_1fr] sm:items-center sm:gap-3">
                  <span className="font-bold text-slate-800">{c.name}</span>
                  <span className="flex flex-wrap gap-1">
                    {c.who.map((k) => <Who key={k} k={k} />)}
                  </span>
                  <span className="text-xs text-slate-600">{c.text}</span>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">Pemakaian vs Set sisa</h4>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                <p className="font-bold text-emerald-800">Pemakaian</p>
                <p className="mt-1 text-xs text-emerald-900/80">
                  Barang yang dipakai hari itu. Masuk <b>Aktual</b> dan mengurangi <b>Sisa</b>. Pakai ini untuk input harian.
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                <p className="font-bold text-amber-800">Set sisa</p>
                <p className="mt-1 text-xs text-amber-900/80">
                  Menyamakan <b>Sisa</b> dengan hitung fisik. <b>Tidak</b> masuk Aktual.
                </p>
              </div>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Tim outlet input lewat Waschen Mobile atau POS (menu Stok). Management bisa input dengan klik baris item atau tombol Pemakaian Harian.
            </p>
          </section>

          <section>
            <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">Tombol aksi</h4>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {actions.map(({ icon: Icon, text }) => (
                <div key={text} className="flex items-center gap-2 text-xs text-slate-600">
                  <Icon className="h-4 w-4 shrink-0 text-slate-500" />
                  {text}
                </div>
              ))}
            </div>
          </section>

          <section>
            <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">Kartu ringkasan</h4>
            <ul className="space-y-1 text-xs text-slate-600">
              <li><b>Di Bawah Min</b>: jumlah item berstatus Low.</li>
              <li><b>Total Qty</b>: jumlah Sisa semua item (beda satuan, hanya gambaran).</li>
            </ul>
          </section>

          {!showBom && (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
              Kolom Seharusnya &amp; Selisih (dari BOM) disembunyikan sementara sampai BOM layanan sesuai.
            </p>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
