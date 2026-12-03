import { fmtEmployeeName } from "../../../utils/hrisUtils";
import {
  buildSheet, cell, cellStyle, emptyRow, exportedAtText, filterText, fmtDate, fmtDateTime,
  moneyStyle, numStyle, saveWorkbook, statusStyle, totalLabelStyle, totalStyle, C,
} from "./excelShared";

/**
 * Export Daily Report Waschen — 2 jenis sheet:
 *   - "Ringkasan": satu baris per shift (semua outlet dalam satu sheet).
 *   - "Detail": seluruh nota yang dibayar di rentang tanggal, urut waktu bayar.
 *     Satu outlet → satu sheet "Detail"; banyak outlet → satu sheet "Detail <outlet>" per outlet.
 */

const num = (v) => Number(v) || 0;
const moneyTotal = { ...totalStyle, alignment: { horizontal: "right", vertical: "center" }, numFmt: '"Rp" #,##0' };

const shiftLabel = (s) => (Number(s.shiftNumber) === 2 ? "Siang" : "Pagi");
const outletOf = (s) => s.outletFullName || s.outletName || `Outlet #${s.outletId}`;
const person = (name) => (name ? fmtEmployeeName(name) : "-");
const fmtTime = (v) => {
  if (!v) return "-";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "-" : d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
};
const payLabel = (t) => `${t.paymentStatus === "DP" ? "DP " : ""}${t.paymentMethod || "-"}`;

/** Nama sheet unik (maks 31 karakter, tanpa karakter terlarang) */
function uniqueSheetName(base, used) {
  const clean = String(base).replace(/[\\/?*[\]:]/g, "-");
  let name = clean.slice(0, 31);
  let i = 2;
  while (used.has(name)) name = `${clean.slice(0, 28)}-${i++}`;
  used.add(name);
  return name;
}

function depositText(d) {
  if (!d) return "-";
  if (d.status !== "uploaded") return `Belum diupload${d.isLate ? ` (terlambat ${d.lateDays} hari)` : ""}`;
  return `Sudah diupload${d.uploadedByName ? ` oleh ${person(d.uploadedByName)}` : ""}${d.uploadedAt ? ` · ${fmtDateTime(d.uploadedAt)}` : ""}${d.isLate ? ` (terlambat ${d.lateDays} hari)` : ""}`;
}

/** Detail satu outlet: semua nota yang dibayar di shift-shift outlet itu, urut waktu bayar. */
function buildDetailSheet(outletShifts, { dateLabel, outletLabel }) {
  const items = [];
  for (const s of outletShifts) {
    for (const t of s.transactions || []) items.push({ t, s });
  }
  items.sort((a, b) => new Date(a.t.lastPaidAt || 0) - new Date(b.t.lastPaidAt || 0));

  const H = ["Tanggal", "Jam", "Shift", "Penanggung Jawab Shift", "No Nota", "Customer", "Alamat", "Pembuat Nota", "Bayar", "Nominal", "Disetujui"];
  const rows = items.map(({ t, s }, i) => {
    const alt = i % 2 === 1;
    const cc = cellStyle(alt, "center");
    const when = t.lastPaidAt;
    return [
      cell(fmtDate(when), cc),
      cell(fmtTime(when), cc),
      cell(shiftLabel(s), cc),
      cell(person(s.openerName), cellStyle(alt)),
      cell(t.orderNo, cellStyle(alt)),
      cell(t.customerName || "-", cellStyle(alt)),
      cell(t.customerAddress || "", cellStyle(alt)),
      cell(t.cashierName ? fmtEmployeeName(t.cashierName) : "", cellStyle(alt)),
      cell(payLabel(t), cc),
      cell(num(t.paidHere), moneyStyle(alt, C.textDark, true)),
      cell(t.isVerified ? "Ya" : "Belum", statusStyle(t.isVerified ? "lunas" : "pengajuan", alt)),
    ];
  });
  const total = items.reduce((sum, { t }) => sum + num(t.paidHere), 0);

  return buildSheet({
    title: `Detail Daily Report · ${outletLabel}`,
    lines: [
      `Tanggal: ${dateLabel}   |   ${outletShifts.length} shift   |   ${items.length} nota dibayar`,
      exportedAtText(),
    ],
    headers: H,
    rows: rows.length ? rows : [emptyRow(H.length, "Belum ada nota dibayar di rentang ini")],
    total: items.length ? [
      ...Array.from({ length: 8 }, () => cell("", totalStyle)),
      cell(`TOTAL (${items.length} nota)`, totalLabelStyle), cell(total, moneyTotal), cell("", totalStyle),
    ] : undefined,
    widths: [13, 8, 12, 24, 24, 26, 34, 24, 18, 16, 12],
  });
}

/** Kolom rekon di sheet Ringkasan (kosong, diisi manual). */
const REKON_HEADERS = ["Rekon Code", "Revenue", "Gap", "Rekon Revenue", "Tanggal Transfer", "Remarks", "Presentase"];

function buildSummarySheet(shifts, { dateLabel, filters }) {
  const lines = [
    `Tanggal: ${dateLabel}`,
    filterText([
      filters.outlet && `Outlet: ${filters.outlet}`,
      filters.employee && `Karyawan: ${filters.employee}`,
      filters.shift && `Shift: ${filters.shift}`,
      filters.search && `Cari: "${filters.search}"`,
      filters.onlyPendingDeposit && "Belum setoran",
      filters.onlyAttention && "Perlu perhatian",
    ]),
    exportedAtText(),
  ];
  const H = [
    "No", "Outlet", "Shift", "Status", "Dibuka Oleh", "Buka", "Tutup", "Cash Modal Open", "Petty Open",
    "Cash Aktual Close", "Expected Cash", "Selisih", "Revenue Tunai", "Revenue Non Tunai", "Revenue Total", "Revenue Dilaporkan", "Jumlah Nota", "Total Nota Dibayar", "Setoran Tunai",
    // Kolom rekon: dikosongkan, diisi manual tim finance
    ...REKON_HEADERS,
  ];
  const rows = shifts.map((s, i) => {
    const alt = i % 2 === 1;
    const cc = cellStyle(alt, "center");
    const nota = s.transactions || [];
    const diff = num(s.difference);
    return [
      cell(i + 1, numStyle(alt)),
      cell(outletOf(s), cellStyle(alt)),
      cell(shiftLabel(s), cc),
      cell(`${s.status || "-"}${s.closeType ? ` · ${s.closeType}` : ""}`, cc),
      cell(person(s.openerName), cellStyle(alt)),
      cell(fmtDateTime(s.openedAt), cc),
      cell(s.closedAt ? fmtDateTime(s.closedAt) : "-", cc),
      cell(num(s.initialCash), moneyStyle(alt)),
      cell(num(s.initialPettyCash), moneyStyle(alt)),
      s.actualCash != null ? cell(num(s.actualCash), moneyStyle(alt)) : cell("-", cc),
      cell(num(s.expectedCash), moneyStyle(alt)),
      cell(diff, moneyStyle(alt, diff === 0 ? C.textDark : C.lateText, diff !== 0)),
      cell(num(s.revenueTunai), moneyStyle(alt)),
      cell(num(s.revenueNonTunai), moneyStyle(alt)),
      cell(num(s.revenueTotal), moneyStyle(alt, C.textDark, true)),
      s.declaredRevenue != null ? cell(num(s.declaredRevenue), moneyStyle(alt, C.okText, true)) : cell("-", cc),
      cell(nota.length, numStyle(alt)),
      cell(nota.reduce((sum, t) => sum + num(t.paidHere), 0), moneyStyle(alt, C.textDark, true)),
      cell(depositText(s.deposit), cellStyle(alt)),
      ...REKON_HEADERS.map(() => cell("", cellStyle(alt))),
    ];
  });
  const sumBy = (fn) => shifts.reduce((sum, s) => sum + fn(s), 0);
  return buildSheet({
    title: "Ringkasan Daily Report Shift Waschen",
    lines,
    headers: H,
    rows: rows.length ? rows : [emptyRow(H.length)],
    total: shifts.length ? [
      cell("", totalStyle), cell(`TOTAL (${shifts.length} shift)`, totalLabelStyle),
      ...Array.from({ length: 5 }, () => cell("", totalStyle)),
      cell(sumBy((s) => num(s.initialCash)), moneyTotal),
      cell(sumBy((s) => num(s.initialPettyCash)), moneyTotal),
      cell(sumBy((s) => num(s.actualCash)), moneyTotal),
      cell(sumBy((s) => num(s.expectedCash)), moneyTotal),
      cell(sumBy((s) => num(s.difference)), moneyTotal),
      cell(sumBy((s) => num(s.revenueTunai)), moneyTotal),
      cell(sumBy((s) => num(s.revenueNonTunai)), moneyTotal),
      cell(sumBy((s) => num(s.revenueTotal)), moneyTotal),
      cell(sumBy((s) => num(s.declaredRevenue)), moneyTotal),
      cell(sumBy((s) => (s.transactions || []).length), totalStyle),
      cell(sumBy((s) => (s.transactions || []).reduce((a, t) => a + num(t.paidHere), 0)), moneyTotal),
      cell("", totalStyle),
      ...REKON_HEADERS.map(() => cell("", totalStyle)),
    ] : undefined,
    widths: [5, 30, 14, 16, 26, 20, 20, 17, 15, 17, 16, 15, 16, 17, 17, 18, 12, 19, 40, 16, 16, 14, 16, 16, 30, 12],
  });
}

/**
 * @param {object} o
 * @param {Array}  o.shifts   Shift yang sedang tampil (sudah terfilter) beserta `transactions`
 * @param {string} o.date     YYYY-MM-DD
 * @param {object} [o.filters] { outlet, employee, shift, search, onlyPendingDeposit } untuk keterangan
 */
export function exportDailyReportWaschenExcel({ shifts = [], date, dateTo = null, filters = {} }) {
  const end = dateTo || date;
  const dateLabel = end && end !== date ? `${fmtDate(date)} – ${fmtDate(end)}` : fmtDate(date);
  const used = new Set(["Ringkasan"]);

  // Kelompokkan shift per outlet (urutan kemunculan dipertahankan)
  const byOutlet = new Map();
  for (const s of shifts) {
    const key = String(s.outletId ?? outletOf(s));
    if (!byOutlet.has(key)) byOutlet.set(key, []);
    byOutlet.get(key).push(s);
  }
  const multi = byOutlet.size > 1;
  const details = [...byOutlet.values()].map((list) => {
    const s0 = list[0];
    const name = multi ? uniqueSheetName(`Detail ${s0.outletCode || s0.outletName || s0.outletId}`, used) : uniqueSheetName("Detail", used);
    return { name, ws: buildDetailSheet(list, { dateLabel, outletLabel: outletOf(s0) }) };
  });

  const sheets = [
    { name: "Ringkasan", ws: buildSummarySheet(shifts, { dateLabel, filters }) },
    ...(details.length ? details : [{ name: "Detail", ws: buildDetailSheet([], { dateLabel, outletLabel: filters.outlet || "Semua Outlet" }) }]),
  ];
  saveWorkbook(sheets, `daily-report_waschen_${date}${end && end !== date ? `_sd_${end}` : ""}.xlsx`);
}
