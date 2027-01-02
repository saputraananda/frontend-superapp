import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { buildSerahTerimaExportData, signatureStages, toTitleCase } from "./serahTerimaLinenExportData";

// Struktur mengikuti LMS (Ringkasan Global + satu sheet per unit/ruangan + TTD per tahap),
// gaya (font, ukuran, warna) mengikuti export SuperApp.

const darkBlue = "FF1E3A5F";
const lightBlue = "FFEBF3FC";
const grayBorder = "FFCBD5E1";
const orangeBg = "FFFFF7ED";
const emeraldBg = "FFF0FDF4";
const amberBg = "FFFFFBEB";
const slate50 = "FFF8FAFC";

const thinBorder = {
  top: { style: "thin", color: { argb: grayBorder } },
  left: { style: "thin", color: { argb: grayBorder } },
  bottom: { style: "thin", color: { argb: grayBorder } },
  right: { style: "thin", color: { argb: grayBorder } },
};
const thickBottom = { ...thinBorder, bottom: { style: "medium", color: { argb: darkBlue } } };
const fill = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

function fmtDateTime(v) {
  if (!v) return "-";
  const d = new Date(v);
  if (isNaN(d)) return String(v);
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);
}

const num = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const fmtKg = (v) => (num(v) === null ? "-" : `${num(v).toLocaleString("id-ID", { maximumFractionDigits: 2 })} Kg`);
const fmtRp = (v) => (num(v) === null ? "-" : `Rp ${num(v).toLocaleString("id-ID", { maximumFractionDigits: 2 })}`);

function styleMetaLabel(cell) {
  cell.font = { bold: true, size: 10, color: { argb: "FF475569" } };
  cell.alignment = { vertical: "middle", horizontal: "left" };
}
function styleMetaValue(cell) {
  cell.font = { size: 10, color: { argb: "FF0F172A" } };
  cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
}

async function fetchImage(url) {
  if (!url) return null;
  try {
    const res = await fetch(url, { credentials: "include", mode: "cors" });
    if (!res.ok) return null;
    const blob = await res.blob();
    const mime = (blob.type || "").toLowerCase();
    if (!mime.startsWith("image/")) return null;
    const extension = mime.includes("gif") ? "gif" : mime.includes("jp") ? "jpeg" : "png";
    let size = { width: 300, height: 150 };
    try {
      const bmp = await createImageBitmap(blob);
      size = { width: bmp.width, height: bmp.height };
      bmp.close?.();
    } catch {
      // ukuran gambar tidak terbaca: pakai rasio umum kanvas TTD
    }
    return { buffer: await blob.arrayBuffer(), extension, ...size };
  } catch (err) {
    console.warn("Gagal fetch gambar tanda tangan:", url, err);
    return null;
  }
}

// Kolom sheet per unit: A No | B Nama Item | C Kepemilikan | D Kotor | E Bersih | F Selisih | G Catatan
const COLS = 7;

// Posisi blok judul & metadata: [label kiri, nilai kiri, label kanan, nilai kanan]
const UNIT_LAYOUT = { cols: COLS, meta: [[1, 2], [3, 4], [5, 6], [7, 7]] };

/** Ringkasan Global: judul, metadata & TTD selebar tabel; blok kanan mulai di tengah tabel */
function globalLayout(columns) {
  const last = columns.length;
  const total = columns.reduce((sum, c) => sum + c.width, 0);
  let col = 1;
  let w = 0;
  while (w + columns[col - 1].width / 2 < total / 2) w += columns[col++ - 1].width;
  const right = col;
  for (w = 0; w < 26; col++) w += columns[col - 1].width;
  return { cols: last, meta: [[1, 2], [3, right - 1], [right, col - 1], [col, last]] };
}

const colWidth = (ws, col) => ws.getColumn(col).width || 8.43; // 8.43 = lebar bawaan Excel

/** Blok TTD Ringkasan Global: Valet pertama tepat di kolom yang di-freeze (A:C), sisanya dibagi rata sampai tepi tabel */
function globalSignSpans(ws, count, last) {
  const spans = [[1, 3]];
  let col = 4;
  let rest = 0;
  for (let c = col; c <= last; c++) rest += colWidth(ws, c);
  for (let left = count - 1; left > 0; left--) {
    const from = col;
    const target = rest / left;
    let w = 0;
    // sisakan minimal satu kolom untuk tiap blok berikutnya
    while (col <= last - (left - 1) && (left === 1 || col === from || w + colWidth(ws, col) / 2 <= target)) w += colWidth(ws, col++);
    rest -= w;
    spans.push([from, col - 1]);
  }
  return spans;
}

/** Blok TTD sheet unit: A:B | C:D | E:F | G, lalu kolom tambahan di kanan bila ada Perawat RS */
function unitSignSpans(ws, count) {
  const spans = [[1, 2], [3, 4], [5, 6], [7, 7]].slice(0, count);
  for (let col = COLS + 1; spans.length < count; col++) {
    ws.getColumn(col).width = 28;
    spans.push([col, col]);
  }
  return spans;
}

const EMU = 9525; // per piksel
const colPx = (ws, col) => Math.round(colWidth(ws, col) * 7 + 5);

/** Gambar TTD di tengah blok, rasio asli dipertahankan */
function placeSignature(workbook, ws, img, [from, to], rowStart, boxH) {
  const PAD = 6;
  let boxW = 0;
  for (let c = from; c <= to; c++) boxW += colPx(ws, c);
  const scale = Math.min((boxW - PAD * 2) / img.width, (boxH - PAD * 2) / img.height);
  const width = Math.round(img.width * scale);
  const height = Math.round(img.height * scale);
  let x = Math.round((boxW - width) / 2);
  let y = Math.round((boxH - height) / 2);
  let col = from;
  while (x >= colPx(ws, col)) x -= colPx(ws, col++);
  let row = rowStart;
  const rowPx = (n) => Math.round((ws.getRow(n).height * 4) / 3);
  while (y >= rowPx(row)) y -= rowPx(row++);
  ws.addImage(workbook.addImage({ buffer: img.buffer, extension: img.extension }), {
    tl: { nativeCol: col - 1, nativeColOff: x * EMU, nativeRow: row - 1, nativeRowOff: y * EMU },
    ext: { width, height },
    editAs: "oneCell",
  });
}

const BUNGKUS = 5; // kolom Linen Bersih / Bungkus 1–5, diisi manual

/** Ruang operasi: OK, OT (Operating Theatre), atau IKO (Instalasi Kamar Operasi) */
const isRuangOK = (name) => /(^|[^a-z0-9])(ok|ot|iko|operasi)([^a-z0-9]|$)/i.test(String(name || ""));

/** Lebar kolom ruangan mengikuti kata terpanjang, supaya nama mendatar tidak terpenggal di tengah kata */
const roomWidth = (name) => Math.max(10, ...String(name).split(/\s+/).map((w) => w.length + 3));

/** Perkiraan jumlah baris nama ruangan setelah turun baris di kolomnya */
function roomNameLines(name) {
  const max = roomWidth(name) - 2;
  let lines = 1;
  let len = 0;
  for (const w of String(name).split(/\s+/)) {
    if (len && len + 1 + w.length > max) {
      lines++;
      len = w.length;
    } else len += (len ? 1 : 0) + w.length;
  }
  return lines;
}

const globalColumns = (rooms) => [
  { width: 6 }, { width: 32 }, { width: 10 },
  ...rooms.map((r) => ({ width: roomWidth(r.name) })),
  { width: 9 }, { width: 9 }, // Sub Total OK, Non OK
  { width: 10 }, { width: 10 }, // Perhitungan Kotor, Bersih
  { width: 9 }, { width: 10 }, // Selisih, Tahanan
  ...Array.from({ length: BUNGKUS }, () => ({ width: 7 })),
  { width: 10 }, { width: 11 }, // Total Kirim, Total Diterima RS
];

/** Tabel Ringkasan Global: qty kotor per ruangan, sub total OK / Non OK, lalu kolom isian manual */
function writeGlobalTable(ws, items, rooms) {
  const R = rooms.length;
  const c = { no: 1, nama: 2, berat: 3, room: 4, ok: 4 + R, nonOk: 5 + R, kotor: 6 + R, bersih: 7 + R, selisih: 8 + R, tahanan: 9 + R, bungkus: 10 + R };
  c.kirim = c.bungkus + BUNGKUS;
  c.terima = c.kirim + 1;
  const last = c.terima;

  // ── Header 2 baris ──
  const h1 = ws.addRow([]);
  const h2 = ws.addRow([]);
  const top = h1.number;
  const single = (col, text) => {
    ws.mergeCells(top, col, top + 1, col);
    h1.getCell(col).value = text;
  };
  const group = (from, to, text, subs) => {
    if (to > from) ws.mergeCells(top, from, top, to);
    h1.getCell(from).value = text;
    subs.forEach((sub, i) => { h2.getCell(from + i).value = sub; });
  };
  single(c.no, "No");
  single(c.nama, "Nama Linen");
  single(c.berat, "Berat (gr)");
  group(c.room, c.room + R - 1, "Ruang", rooms.map((r) => r.name));
  group(c.ok, c.nonOk, "Sub Total", ["OK", "Non OK"]);
  group(c.kotor, c.bersih, "Perhitungan", ["Kotor", "Bersih"]);
  single(c.selisih, "Selisih");
  single(c.tahanan, "Tahanan");
  group(c.bungkus, c.kirim - 1, "Linen Bersih / Bungkus", Array.from({ length: BUNGKUS }, (_, i) => i + 1));
  single(c.kirim, "Total Kirim");
  single(c.terima, "Total Diterima RS");

  h1.height = 22;
  h2.height = Math.max(30, ...rooms.map((r) => roomNameLines(r.name) * 13 + 8));
  for (const row of [h1, h2]) {
    for (let col = 1; col <= last; col++) {
      const cell = row.getCell(col);
      const isRoomName = row === h2 && col >= c.room && col < c.ok;
      cell.font = { bold: true, size: isRoomName ? 9 : 10, color: { argb: "FFFFFFFF" } };
      cell.fill = fill(darkBlue);
      cell.border = thinBorder;
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    }
  }

  // ── Isi ──
  const keyOf = (i) => i.hospital_linen_id || i.linen_name;
  const roomQty = rooms.map((room) => {
    const map = new Map();
    for (const i of room.items) map.set(keyOf(i), (map.get(keyOf(i)) || 0) + (i.qty_kotor || 0));
    return map;
  });
  const okRooms = rooms.map((r) => isRuangOK(r.name));

  const styleRow = (row, font, bg, border) => {
    for (let col = 1; col <= last; col++) {
      const cell = row.getCell(col);
      cell.border = border;
      cell.font = font;
      if (bg) cell.fill = fill(bg);
      cell.alignment = { horizontal: col === c.nama ? "left" : "center", vertical: "middle", wrapText: true, ...(col === c.nama ? { indent: 1 } : {}) };
    }
  };

  const total = { rooms: rooms.map(() => 0), ok: 0, nonOk: 0, kotor: 0, bersih: 0, hasBersih: false };
  items.forEach((d, idx) => {
    const perRoom = roomQty.map((m) => m.get(keyOf(d)) || 0);
    const ok = perRoom.reduce((sum, q, i) => sum + (okRooms[i] ? q : 0), 0);
    const kotor = d.qty_kotor || 0;
    const bersih = d.qty_bersih;
    perRoom.forEach((q, i) => { total.rooms[i] += q; });
    total.ok += ok;
    total.nonOk += kotor - ok;
    total.kotor += kotor;
    if (bersih !== null) {
      total.bersih += bersih;
      total.hasBersih = true;
    }
    const row = ws.addRow([
      idx + 1, d.linen_name, num(d.grammage) || null,
      ...perRoom.map((q) => q || null),
      ok, kotor - ok, kotor, bersih ?? "-", bersih !== null ? kotor - bersih : "-",
    ]);
    row.height = String(d.linen_name).length > 34 ? 28 : 20; // nama panjang turun ke baris kedua
    styleRow(row, { size: 9.5, color: { argb: "FF0F172A" } }, null, thinBorder);
    row.getCell(c.ok).fill = fill(slate50);
    row.getCell(c.nonOk).fill = fill(slate50);
    row.getCell(c.kotor).fill = fill(orangeBg);
    row.getCell(c.bersih).fill = fill(emeraldBg);
  });

  const totalRow = ws.addRow([
    "TOTAL", null, null, ...total.rooms, total.ok, total.nonOk, total.kotor,
    total.hasBersih ? total.bersih : "-", total.hasBersih ? total.kotor - total.bersih : "-",
  ]);
  totalRow.height = 22;
  styleRow(totalRow, { bold: true, size: 10, color: { argb: "FF0F172A" } }, lightBlue, thickBottom);
  ws.mergeCells(totalRow.number, 1, totalRow.number, 3);
  totalRow.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
}

function writeUnitTable(ws, items) {
  const headerRow = ws.addRow(["No", "Nama Item Linen", "Kepemilikan", "Qty Kotor (Pcs)", "Qty Bersih (Pcs)", "Selisih", "Catatan"]);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cell.fill = fill(darkBlue);
    cell.border = thinBorder;
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  });

  let totalKotor = 0;
  let totalBersih = 0;
  let hasBersih = false;
  items.forEach((d, idx) => {
    const kotor = d.qty_kotor || 0;
    const bersih = d.qty_bersih;
    totalKotor += kotor;
    if (bersih !== null) {
      totalBersih += bersih;
      hasBersih = true;
    }
    const row = ws.addRow([idx + 1, d.linen_name, d.ownership, kotor, bersih ?? "-", bersih !== null ? kotor - bersih : "-", d.notes || ""]);
    row.height = 20;
    row.eachCell({ includeEmpty: true }, (cell, col) => {
      if (col > COLS) return;
      cell.border = thinBorder;
      cell.font = { size: 9.5, color: { argb: "FF0F172A" } };
      cell.alignment = { horizontal: col === 2 || col === 7 ? "left" : "center", vertical: "middle", wrapText: true };
    });
    row.getCell(4).fill = fill(orangeBg);
    row.getCell(5).fill = fill(emeraldBg);
  });

  const totalRow = ws.addRow(["TOTAL", "", "", totalKotor, hasBersih ? totalBersih : "-", hasBersih ? totalKotor - totalBersih : "-", ""]);
  ws.mergeCells(`A${totalRow.number}:C${totalRow.number}`);
  totalRow.height = 22;
  totalRow.eachCell({ includeEmpty: true }, (cell, col) => {
    if (col > COLS) return;
    cell.font = { bold: true, size: 10, color: { argb: "FF0F172A" } };
    cell.fill = fill(lightBlue);
    cell.border = thickBottom;
    cell.alignment = { horizontal: "center", vertical: "middle" };
  });
}

/** rooms diisi = sheet Ringkasan Global (kolom per ruangan) */
function writeSheet(workbook, ws, { tx, title, unitName, items, rooms, stages, images, showKg }) {
  const columns = rooms ? globalColumns(rooms) : null;
  const layout = rooms ? globalLayout(columns) : UNIT_LAYOUT;
  const mergeRow = (rowNum, [from, to], rowEnd = rowNum) => {
    if (to > from || rowEnd > rowNum) ws.mergeCells(rowNum, from, rowEnd, to);
  };
  const fullRow = [1, layout.cols];

  if (rooms) {
    ws.views = [{ showGridLines: false, state: "frozen", xSplit: 3, ySplit: 0 }]; // No, Nama Linen & Berat tetap terlihat saat digeser
    ws.columns = columns;
    ws.pageSetup = { orientation: "landscape", paperSize: 14, fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.3, right: 0.3, top: 0.3, bottom: 0.3, header: 0, footer: 0 } };
  } else {
    ws.views = [{ showGridLines: false }];
    ws.columns = [{ width: 7 }, { width: 34 }, { width: 15 }, { width: 14 }, { width: 14 }, { width: 12 }, { width: 30 }];
  }

  // ── Judul ──
  const titleRow = ws.addRow([title]);
  mergeRow(titleRow.number, fullRow);
  titleRow.getCell(1).font = { bold: true, size: 14, color: { argb: darkBlue } };
  titleRow.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
  titleRow.height = 26;

  const subTitleRow = ws.addRow([`Nomor Surat: ${tx.form_number || "-"}`]);
  mergeRow(subTitleRow.number, fullRow);
  subTitleRow.getCell(1).font = { size: 10, bold: true, color: { argb: "FF334155" } };
  subTitleRow.getCell(1).alignment = { horizontal: "center" };

  ws.addRow([]);

  // ── Metadata: label kiri, nilai kiri, label kanan, nilai kanan ──
  const [lLabel, lValue, rLabel, rValue] = layout.meta;
  const metaLeft = lValue[0];
  const metaRight = rValue[0];
  const addMetaPair = (leftLabel, leftValue, rightLabel, rightValue) => {
    const row = ws.addRow([leftLabel]);
    row.getCell(metaLeft).value = leftValue;
    mergeRow(row.number, lLabel);
    if (rightLabel) {
      row.getCell(rLabel[0]).value = rightLabel;
      row.getCell(metaRight).value = rightValue || "";
      mergeRow(row.number, lValue);
      mergeRow(row.number, rLabel);
      mergeRow(row.number, rValue);
      styleMetaLabel(row.getCell(rLabel[0]));
      styleMetaValue(row.getCell(metaRight));
    } else {
      mergeRow(row.number, [lValue[0], rValue[1]]);
    }
    row.height = 20;
    styleMetaLabel(row.getCell(1));
    styleMetaValue(row.getCell(metaLeft));
    if (rooms) {
      // Ringkasan Global: metadata berbentuk tabel, rata dengan tabel linen di bawahnya
      for (let c = 1; c <= layout.cols; c++) {
        const cell = row.getCell(c);
        cell.border = thinBorder;
        cell.alignment = { vertical: "middle", horizontal: "left", indent: 1, wrapText: true };
      }
      row.getCell(1).fill = fill(slate50);
      if (rightLabel) row.getCell(rLabel[0]).fill = fill(slate50);
    }
    return row;
  };

  addMetaPair("Rumah Sakit", tx.hospital_name || "-", "Unit / Ruangan", unitName || "Semua Unit");
  addMetaPair("Tanggal Pickup", fmtDateTime(tx.pickup_date), "Tanggal Pengantaran", fmtDateTime(tx.delivery_date));
  addMetaPair("Petugas IKM (Pickup)", toTitleCase(tx.pickup_name) || "-", "Petugas IKM (Delivery)", toTitleCase(tx.delivery_name) || "-");
  const isExpress = Number(tx.is_express) === 1;
  const kgSection = showKg && Number(tx.billing_by_kg) === 1;
  // Tanpa section kilogram, keterangan Express tetap dicantumkan bila formulirnya memang express
  if (showKg && !kgSection && isExpress) addMetaPair("Status", tx.status || "PROSES", "Layanan Express", "Ya (Express)");
  else addMetaPair("Status", tx.status || "PROSES");
  const notesStr = [tx.notes_pickup ? `Pickup: ${tx.notes_pickup}` : "", tx.notes_delivery ? `Delivery: ${tx.notes_delivery}` : ""]
    .filter(Boolean)
    .join(" | ");
  addMetaPair("Catatan", notesStr || "-");

  ws.addRow([]);

  // ── Kilogram & Express (hanya ringkasan global, untuk RS yang ditagih per kg) ──
  if (kgSection) {
    const sec = ws.addRow(["KETERANGAN KILOGRAM & EXPRESS"]);
    mergeRow(sec.number, fullRow);
    sec.getCell(1).font = { bold: true, size: 10, color: { argb: darkBlue } };
    sec.getCell(1).alignment = { vertical: "middle", horizontal: rooms ? "center" : "left" };
    sec.height = 22;
    for (let c = 1; c <= layout.cols; c++) {
      sec.getCell(c).fill = fill(amberBg);
      sec.getCell(c).border = thinBorder;
    }

    const r1 = addMetaPair("Perhitungan Valet bersama RS", fmtKg(tx.total_kg_valet), "Layanan Express", isExpress ? "Ya (Express)" : "Tidak");
    r1.getCell(metaRight).font = { bold: true, size: 10, color: { argb: isExpress ? "FFB45309" : "FF0F172A" } };
    addMetaPair("Perhitungan Admin IKM", fmtKg(tx.total_kg_admin), "Kg Minimum", fmtKg(tx.kg_agreement));
    const regular = num(tx.price_per_kg);
    const custom = num(tx.express_price_per_kg);
    const expressPrice = custom != null ? custom : regular != null ? regular * 2 : null;
    const unitPrice = isExpress ? expressPrice : regular;
    const billedKg = num(tx.kg_total);
    const r3 = addMetaPair("Total Kg Ditagihkan", fmtKg(tx.kg_total), "Estimasi Biaya",
      unitPrice != null && billedKg != null ? fmtRp(unitPrice * billedKg) : "-");
    r3.getCell(metaLeft).font = { bold: true, size: 10, color: { argb: "FF0F172A" } };
    r3.getCell(metaRight).font = { bold: true, size: 10, color: { argb: "FF0F172A" } };
    addMetaPair(isExpress ? "Tarif Express per Kg" : "Tarif Reguler per Kg", fmtRp(unitPrice));
    const kgValet = num(tx.total_kg_valet);
    const kgAdmin = num(tx.total_kg_admin);
    if (kgValet !== null && kgAdmin !== null) {
      const diff = kgAdmin - kgValet;
      const r = addMetaPair("Selisih Kg (Admin − Valet)", `${diff.toLocaleString("id-ID", { maximumFractionDigits: 2 })} Kg`);
      if (diff !== 0) r.getCell(metaLeft).font = { bold: true, size: 10, color: { argb: "FFBE123C" } };
    }
    ws.addRow([]);
  }

  // ── Tabel item ──
  if (rooms) writeGlobalTable(ws, items, rooms);
  else writeUnitTable(ws, items);

  ws.addRow([]);

  // ── Tanda tangan: Tahap 1 dan Tahap 2 berdampingan dalam satu baris ──
  const cols = stages.flatMap((stage) => stage.cols.map((col) => ({ ...col, pending: stage.pending })));
  const spans = rooms ? globalSignSpans(ws, cols.length, layout.cols) : unitSignSpans(ws, cols.length);
  const signEnd = spans[spans.length - 1][1];
  const borderRows = (from, to) => {
    for (let r = from; r <= to; r++) for (let c = 1; c <= signEnd; c++) ws.getCell(r, c).border = thinBorder;
  };
  const mergeSpans = (rowNum, rowEnd = rowNum) => spans.forEach((span) => mergeRow(rowNum, span, rowEnd));

  const sigTitleRow = ws.addRow(["TANDA TANGAN SERAH TERIMA"]);
  mergeRow(sigTitleRow.number, [1, signEnd]);
  sigTitleRow.getCell(1).font = { bold: true, size: 11, color: { argb: "FF0F172A" } };
  sigTitleRow.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
  sigTitleRow.height = 24;
  borderRows(sigTitleRow.number, sigTitleRow.number);

  const stageRow = ws.addRow([]);
  stageRow.height = 22;
  let block = 0;
  for (const stage of stages) {
    const from = spans[block][0];
    block += stage.cols.length;
    mergeRow(stageRow.number, [from, spans[block - 1][1]]);
    const cell = stageRow.getCell(from);
    cell.value = stage.title;
    cell.font = { bold: true, size: 10, color: { argb: "FF0F172A" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  }
  borderRows(stageRow.number, stageRow.number);

  const labels = ws.addRow([]);
  labels.height = 20;
  mergeSpans(labels.number);
  cols.forEach((col, i) => {
    const cell = labels.getCell(spans[i][0]);
    cell.value = col.label;
    cell.font = { bold: true, size: 9, color: { argb: "FF475569" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
  });
  borderRows(labels.number, labels.number);

  const IMG_ROWS = 5;
  const ROW_PT = 16.5; // 22 piksel
  const imgStart = labels.number + 1;
  const imgEnd = imgStart + IMG_ROWS - 1;
  for (let r = imgStart; r <= imgEnd; r++) ws.getRow(r).height = ROW_PT;
  mergeSpans(imgStart, imgEnd);
  borderRows(imgStart, imgEnd);
  cols.forEach((col, i) => {
    const img = col.pending ? null : images.get(col.sig);
    if (img) {
      placeSignature(workbook, ws, img, spans[i], imgStart, (IMG_ROWS * ROW_PT * 4) / 3);
    } else {
      const cell = ws.getCell(imgStart, spans[i][0]);
      cell.value = col.pending || "Belum Tanda Tangan";
      cell.font = { italic: true, size: 9, color: { argb: "FF94A3B8" } };
      cell.alignment = { horizontal: "center", vertical: "middle" };
    }
  });

  const names = ws.getRow(imgEnd + 1);
  names.height = 22;
  mergeSpans(names.number);
  cols.forEach((col, i) => {
    const cell = names.getCell(spans[i][0]);
    cell.value = toTitleCase(col.name) || "—";
    cell.font = { bold: true, size: 10, color: { argb: "FF0F172A" } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  });
  borderRows(names.number, names.number);
}

export async function exportSerahTerimaLinenExcel(transactionData) {
  const { tx, global, rooms } = buildSerahTerimaExportData(transactionData);

  const sheets = [
    { name: "Ringkasan Global", unitName: null, items: global, rooms, stages: signatureStages(tx, null), showKg: true },
    ...rooms.map((room) => ({ name: room.name, unitName: room.name, items: room.items, stages: signatureStages(tx, room.unit), showKg: false })),
  ];

  // Ambil semua gambar TTD sekali (bisa dipakai ulang antar sheet)
  const urls = [...new Set(sheets.flatMap((s) => s.stages.flatMap((st) => st.cols.map((c) => c.sig))).filter(Boolean))];
  const fetched = await Promise.all(urls.map(fetchImage));
  const images = new Map(urls.map((u, i) => [u, fetched[i]]));

  const workbook = new ExcelJS.Workbook();
  const usedNames = new Set();
  for (const sheet of sheets) {
    // Nama sheet Excel maks 31 karakter, tanpa : \ / ? * [ ] dan harus unik
    const base = sheet.name.replace(/[:\\/?*[\]]/g, "-").replace(/\s+/g, " ").trim().substring(0, 28) || "Tanpa Ruangan";
    let name = base;
    for (let n = 2; usedNames.has(name.toLowerCase()); n++) name = `${base} ${n}`;
    usedNames.add(name.toLowerCase());
    writeSheet(workbook, workbook.addWorksheet(name), {
      tx,
      title: "FORMULIR SERAH TERIMA LINEN RUMAH SAKIT",
      unitName: sheet.unitName,
      items: sheet.items,
      rooms: sheet.rooms,
      stages: sheet.stages,
      images,
      showKg: sheet.showKg,
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  saveAs(blob, `Serah_Terima_Linen_${tx.form_number || tx.id}.xlsx`);
}
