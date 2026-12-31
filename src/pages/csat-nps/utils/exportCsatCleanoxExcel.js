import XLSXStyle from "xlsx-js-style";
import { saveAs } from "file-saver";

const border = {
  top: { style: "thin", color: { rgb: "D1FAE5" } },
  bottom: { style: "thin", color: { rgb: "D1FAE5" } },
  left: { style: "thin", color: { rgb: "D1FAE5" } },
  right: { style: "thin", color: { rgb: "D1FAE5" } },
};
const headerStyle = {
  fill: { fgColor: { rgb: "047857" } },
  font: { bold: true, color: { rgb: "FFFFFF" } },
  alignment: { horizontal: "center", vertical: "center", wrapText: true },
  border,
};
const cellStyle = { alignment: { vertical: "top", wrapText: true }, border };
const titleStyle = { font: { bold: true, sz: 14, color: { rgb: "064E3B" } } };
const boldStyle = { font: { bold: true } };

const textCell = (value, style) => ({ t: "s", v: String(value ?? ""), s: style });
const valueCell = (value) =>
  typeof value === "number" ? { t: "n", v: value, s: cellStyle } : textCell(value, cellStyle);
const formulaCell = (formula, numberFormat) => ({
  t: "n",
  f: formula,
  s: numberFormat ? { numFmt: numberFormat } : {},
});

const trimmedNota = (value) => String(value ?? "").trim();
const amount = (value) => Number(value) || 0;

function buildSheet(rows, columnWidths) {
  const sheet = XLSXStyle.utils.aoa_to_sheet(rows);
  sheet["!cols"] = columnWidths.map((width) => ({ wch: width }));
  return sheet;
}

/** Lembar tabel: satu baris header lalu data. */
function buildTableSheet(columns, records) {
  const header = columns.map((column) => textCell(column.title, headerStyle));
  const body = records.map((record) => columns.map((column) => valueCell(column.value(record))));
  const sheet = buildSheet([header, ...body], columns.map((column) => column.width));
  sheet["!autofilter"] = { ref: sheet["!ref"] };
  return sheet;
}

function groupBy(rows, key) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row[key])) groups.set(row[key], []);
    groups.get(row[key]).push(row);
  }
  return groups;
}

function buildSummarySheet({ periodLabel, dateFrom, dateTo, responseCount, notaCount }) {
  // Baris terakhir data; minimal baris 2 supaya rentang rumus tetap sah saat data kosong.
  const lastResponse = Math.max(responseCount + 1, 2);
  const lastNota = Math.max(notaCount + 1, 2);
  const responseRange = (column) => `'Detail Respon'!${column}2:${column}${lastResponse}`;
  const notaRange = (column) => `'Detail Nota'!${column}2:${column}${lastNota}`;
  const row = (label, value, note = "") => [textCell(label), value, textCell(note)];

  return buildSheet(
    [
      [textCell(`CSAT Cleanox - ${periodLabel}`, titleStyle)],
      row("Periode", textCell(`${dateFrom} s/d ${dateTo}`), "Nota menurut tanggal dibuat, respon menurut waktu isi survei"),
      row("Diambil", textCell(new Date().toLocaleString("id-ID"))),
      [],
      row("Jumlah respon (A)", formulaCell(`COUNTA(${responseRange("A")})`)),
      row("Jumlah nota, tanpa yang batal (B)", formulaCell(`COUNTA(${notaRange("A")})-COUNTIF(${notaRange("D")},"Cancelled")`)),
      row("RESPONSE RATE = A / B", formulaCell("IFERROR(B5/B6,0)", "0.0%"), "Respon dibagi nota"),
      [],
      row("Nota berstatus Completed (C)", formulaCell(`COUNTIF(${notaRange("D")},"Completed")`)),
      row("Nota Completed yang sudah isi survei (D)", formulaCell(`COUNTIFS(${notaRange("D")},"Completed",${notaRange("R")},"Sudah")`)),
      row("Response rate dari nota selesai = D / C", formulaCell("IFERROR(B10/B9,0)", "0.0%"), "Pembanding: nota yang belum selesai belum bisa disurvei"),
      [],
      row("Rata-rata CSAT (skala 5)", formulaCell(`IFERROR(AVERAGE(${responseRange("D")}),0)`, "0.00")),
      row("Promoter", formulaCell(`COUNTIF(${responseRange("G")},"Promoter")`)),
      row("Passive", formulaCell(`COUNTIF(${responseRange("G")},"Passive")`)),
      row("Detractor", formulaCell(`COUNTIF(${responseRange("G")},"Detractor")`)),
      row("NPS = %Promoter - %Detractor", formulaCell("IFERROR(ROUND((B14-B16)/B5*100,0),0)")),
      [],
      [textCell("Distribusi CSAT", boldStyle), textCell("Jumlah", boldStyle)],
      ...[5, 4, 3, 2, 1].map((star) =>
        row(`Bintang ${star}`, formulaCell(`COUNTIF(${responseRange("D")},${star})`))),
    ],
    [42, 24, 60],
  );
}

export function exportCsatCleanoxExcel(data, { periodLabel, dateFrom, dateTo }) {
  const { responses, notas, outsideNotas, notaResponses, items, workers } = data;

  const notaByNumber = new Map([...outsideNotas, ...notas].map((nota) => [nota.transaction_no, nota]));
  const itemsByNota = groupBy(items, "transaction_id");
  const workersByNota = groupBy(workers, "transaction_id");
  // Respon terakhir yang dipakai bila satu nota punya lebih dari satu.
  const responseByNumber = new Map(notaResponses.map((row) => [trimmedNota(row.no_nota), row]));

  const workerNames = (nota) =>
    [...new Set((workersByNota.get(nota?.id) || []).map((row) => row.employee_name))].join(", ");
  const serviceNames = (nota) =>
    (itemsByNota.get(nota.id) || []).map((item) => item.service_name).join(", ");
  const surveyOf = (nota) => responseByNumber.get(nota.transaction_no);

  const notaSheet = buildTableSheet(
    [
      { title: "No. Nota", width: 22, value: (n) => n.transaction_no },
      { title: "Tgl Nota", width: 12, value: (n) => n.tanggal_nota },
      { title: "Jadwal Servis", width: 17, value: (n) => n.jadwal_servis },
      { title: "Status", width: 13, value: (n) => n.status },
      { title: "Pelanggan", width: 28, value: (n) => n.customer_name },
      { title: "No. HP", width: 16, value: (n) => n.customer_phone },
      { title: "Alamat", width: 40, value: (n) => n.customer_address },
      { title: "Mode", width: 13, value: (n) => n.service_mode },
      { title: "Layanan", width: 40, value: serviceNames },
      { title: "Worker", width: 24, value: workerNames },
      { title: "Subtotal", width: 12, value: (n) => amount(n.subtotal_amount) },
      { title: "Diskon", width: 11, value: (n) => amount(n.discount_amount) },
      { title: "Transport", width: 11, value: (n) => amount(n.transport_fee) },
      { title: "Total", width: 12, value: (n) => amount(n.final_amount) },
      { title: "Dibayar", width: 12, value: (n) => amount(n.paid_amount) },
      { title: "Status Bayar", width: 13, value: (n) => n.payment_status },
      { title: "Catatan", width: 30, value: (n) => n.notes },
      { title: "Isi Survei?", width: 11, value: (n) => (surveyOf(n) ? "Sudah" : "Belum") },
      { title: "CSAT", width: 7, value: (n) => surveyOf(n)?.csat_score ?? "" },
      { title: "NPS", width: 7, value: (n) => surveyOf(n)?.nps_score ?? "" },
      { title: "Komentar", width: 40, value: (n) => surveyOf(n)?.feedback_text },
    ],
    notas,
  );

  const respondedNota = (response) => notaByNumber.get(trimmedNota(response.no_nota));
  const responseSheet = buildTableSheet(
    [
      { title: "No. Nota", width: 22, value: (r) => r.no_nota || "-" },
      { title: "Waktu Isi", width: 17, value: (r) => r.created_at },
      { title: "Nama", width: 28, value: (r) => r.nama },
      { title: "CSAT", width: 7, value: (r) => r.csat_score },
      { title: "Label CSAT", width: 16, value: (r) => r.csat_label },
      { title: "NPS", width: 7, value: (r) => r.nps_score },
      { title: "Kategori NPS", width: 13, value: (r) => r.nps_category },
      { title: "Layanan (survei)", width: 34, value: (r) => r.layanan },
      { title: "Topik Feedback", width: 30, value: (r) => r.feedback_tags },
      { title: "Komentar", width: 45, value: (r) => r.feedback_text },
      { title: "Tgl Nota", width: 12, value: (r) => respondedNota(r)?.tanggal_nota },
      { title: "Total Nota", width: 12, value: (r) => (respondedNota(r) ? amount(respondedNota(r).final_amount) : "") },
      { title: "Worker", width: 24, value: (r) => workerNames(respondedNota(r)) },
    ],
    responses,
  );

  const notaNumberById = new Map(notas.map((nota) => [nota.id, nota.transaction_no]));
  const itemSheet = buildTableSheet(
    [
      { title: "No. Nota", width: 22, value: (i) => notaNumberById.get(i.transaction_id) },
      { title: "Layanan", width: 45, value: (i) => i.service_name },
      { title: "Qty", width: 8, value: (i) => amount(i.qty) },
      { title: "Harga Satuan", width: 14, value: (i) => amount(i.final_price_snapshot) },
      { title: "Subtotal", width: 14, value: (i) => amount(i.line_total) },
    ],
    items.filter((item) => notaNumberById.has(item.transaction_id)),
  );

  const workbook = XLSXStyle.utils.book_new();
  const summarySheet = buildSummarySheet({
    periodLabel,
    dateFrom,
    dateTo,
    responseCount: responses.length,
    notaCount: notas.length,
  });
  XLSXStyle.utils.book_append_sheet(workbook, summarySheet, "Ringkasan");
  XLSXStyle.utils.book_append_sheet(workbook, notaSheet, "Detail Nota");
  XLSXStyle.utils.book_append_sheet(workbook, responseSheet, "Detail Respon");
  XLSXStyle.utils.book_append_sheet(workbook, itemSheet, "Item Layanan");

  const buffer = XLSXStyle.write(workbook, { bookType: "xlsx", type: "array" });
  saveAs(
    new Blob([buffer], { type: "application/octet-stream" }),
    `CSAT-Cleanox-${periodLabel.replace(/[^\w-]+/g, "-")}.xlsx`,
  );
}
