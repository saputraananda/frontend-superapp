// Format & helper bersama halaman Warehouse Management System.

export const cn = (...c) => c.filter(Boolean).join(" ");

export const fmtQty = (n) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(Number(n) || 0);

export const fmtRp = (n) =>
  n == null ? "—" : `Rp ${new Intl.NumberFormat("id-ID").format(Math.round(Number(n) || 0))}`;

/** "2026-12-22 17:05:00" → "22 Des 2026 17.05" (nilai DB sudah WIB). */
export const fmtDateTime = (v) => {
  if (!v) return "—";
  const s = String(v).replace("T", " ").slice(0, 16);
  const [d, t] = s.split(" ");
  const [y, m, day] = (d || "").split("-");
  const bulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"][Number(m) - 1];
  return bulan ? `${Number(day)} ${bulan} ${y}${t ? ` ${t.replace(":", ".")}` : ""}` : s;
};

/** Input qty boleh koma: "9,5" → 9.5. Titik ribuan juga dibaca: "1.300" → 1300 (qty maks. 2 desimal). */
export const parseQty = (v) => {
  const s = String(v ?? "").trim();
  if (/^[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/.test(s)) return Number(s.replace(/\./g, "").replace(",", ".")) || 0;
  return Number(s.replace(",", ".")) || 0;
};
export const cleanQtyInput = (v) => String(v ?? "").replace(/[^\d.,]/g, "");

export const MOVEMENT_LABEL = {
  IN: "Masuk",
  OUT: "Keluar",
  SO: "SO Gudang",
  SELISIH_KIRIM: "Selisih Kirim",
};

export const MOVEMENT_TONE = {
  IN: "border-emerald-200 bg-emerald-50 text-emerald-700",
  OUT: "border-sky-200 bg-sky-50 text-sky-700",
  SO: "border-violet-200 bg-violet-50 text-violet-700",
  SELISIH_KIRIM: "border-amber-200 bg-amber-50 text-amber-700",
};

export const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#5f1340] focus:ring-2 focus:ring-[#5f1340]/20";

/** "GHEFIRA SHOFA TSURAYA" → "Ghefira Shofa Tsuraya" */
export const fmtName = (v) =>
  v ? String(v).toLowerCase().replace(/(^|[\s.'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : "—";

/** Kelas sel tabel WMS — rata tengah, jarak kolom mengikuti lebar area tabel (lihat WhTable). */
export const TH = "px-2 py-3 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-500 whitespace-nowrap [@container(min-width:1200px)]:px-4";
export const TD = "px-2 py-3 text-center align-middle [@container(min-width:1200px)]:px-4";

/** Sumber barang masuk Warehouse di luar pengajuan (tr_wh_receipt.source). */
export const RECEIPT_SOURCES = [
  { key: "saldo_awal", label: "Saldo Awal", hint: "Stok lama sebelum sistem" },
  { key: "pembelian", label: "Pembelian Langsung", hint: "Dibeli tanpa pengajuan" },
  { key: "hibah", label: "Hibah / Sampel", hint: "Dari supplier / pihak lain" },
  { key: "lainnya", label: "Lainnya", hint: "Wajib isi keterangan" },
];
