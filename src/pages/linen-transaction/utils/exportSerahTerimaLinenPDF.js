import ikmLogo from "../../../assets/images/ikm.png";
import { buildSerahTerimaExportData, signatureStages, toTitleCase } from "./serahTerimaLinenExportData";

// Mengikuti formulir kertas IKM: F4, dua kolom, satu formulir WAJIB muat satu halaman
// (tinggi baris & huruf mengecil sesuai jumlah linen). Linen Sewa dulu, pembatas, lalu Linen RS.
// Khusus SuperApp; PDF di LMS punya tampilan sendiri.

const PAGE_W = 215; // mm, F4
const PAGE_H = 330;
const MAX_ROW = 6.6; // mm, agar formulir berisi sedikit linen tidak terlalu renggang
const SINGLE_MAX = 16; // sampai sekian baris cukup satu tabel selebar halaman

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Sewa dulu lalu RS, nomor urut berlanjut, tiap kelompok diawali baris pembatas */
function buildRows(items) {
  const groups = [
    { label: "Linen Sewa", items: items.filter((i) => i.ownership === "Sewa") },
    { label: "Linen RS", items: items.filter((i) => i.ownership !== "Sewa") },
  ];
  const rows = [];
  let no = 0;
  for (const g of groups) {
    if (!g.items.length) continue;
    rows.push({ divider: `${g.label} (${g.items.length} item)` });
    for (const item of g.items) rows.push({ no: ++no, item });
  }
  return rows;
}

/** Kolom kiri diisi dulu; pembatas tidak tertinggal di dasar kolom kiri; dasar kedua kolom disamakan */
function splitColumns(rows) {
  if (rows.length <= SINGLE_MAX) return [rows];
  let cut = Math.ceil(rows.length / 2);
  if (rows[cut - 1].divider) cut -= 1;
  const cols = [rows.slice(0, cut), rows.slice(cut)];
  const max = Math.max(cols[0].length, cols[1].length);
  for (const col of cols) while (col.length < max) col.push({ blank: true });
  return cols;
}

export default function exportSerahTerimaLinenPDF(transactionData) {
  const { tx, global, rooms } = buildSerahTerimaExportData(transactionData);

  const printWindow = window.open("", "_blank", "width=950,height=1200");
  if (!printWindow) return false;

  const logoSrc = new URL(ikmLogo, window.location.origin).href;
  const toDate = (v) => {
    const d = v ? new Date(v) : null;
    return d && !isNaN(d) ? d : null;
  };
  const fmtDate = (d) => d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const fmtTime = (d) => d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }).replace(":", ".") + " WIB";
  const fmtKg = (v) => Number(v).toLocaleString("id-ID", { maximumFractionDigits: 2 });
  const pickup = toDate(tx.pickup_date);
  const delivery = toDate(tx.delivery_date);

  const infoHtml = (() => {
    const hasKg = tx.total_kg_valet != null && tx.total_kg_valet !== "";
    const hasExpress = Number(tx.is_express) === 1;
    const hasAgreement = Number(tx.billing_by_kg) === 1 && tx.kg_agreement != null;
    const left = [
      ["No Nota", tx.form_number || "—"],
      ["Hari/Tanggal", pickup ? fmtDate(pickup) : "—"],
    ];
    const right = [["Pengiriman", delivery ? `${fmtDate(delivery)}, ${fmtTime(delivery)}` : "Belum dikirim"]];
    if (hasKg || hasExpress || hasAgreement) {
      right.push(["Total Kg / Express", `${hasKg ? fmtKg(tx.total_kg_valet) : "—"} / ${hasExpress ? "Ya" : "Tidak"}`]);
    }
    if (hasAgreement) {
      left.push(["Kg Minimum", fmtKg(tx.kg_agreement)]);
      right.push(["Kg Ditagihkan", tx.kg_total != null ? fmtKg(tx.kg_total) : "—"]);
    }
    const block = (list) =>
      `<div>${list.map(([k, v]) => `<div class="line"><span>${k}</span><i>:</i><b>${esc(v)}</b></div>`).join("")}</div>`;
    return `<div class="cols info">${block(left)}${block(right)}</div>`;
  })();

  const rowHtml = (row) => {
    if (row.divider) return `<tr class="divider"><td colspan="5">${esc(row.divider)}</td></tr>`;
    if (row.blank) return `<tr>${"<td></td>".repeat(5)}</tr>`;
    const { item, no } = row;
    const kotor = item.qty_kotor || 0;
    const bersih = item.qty_bersih || 0;
    const ket = [
      tx.delivered && kotor > bersih ? `Kurang ${kotor - bersih}` : "",
      item.notes && item.notes !== "—" ? item.notes : "",
    ].filter(Boolean).join("; ");
    return `<tr>
      <td class="c">${no}</td>
      <td><div class="fit">${esc(item.linen_name)}</div></td>
      <td class="c q">${kotor}</td>
      <td class="c q">${tx.delivered ? bersih : ""}</td>
      <td><div class="fit">${esc(ket)}</div></td>
    </tr>`;
  };

  const tableHtml = (rows, widths) => `
    <table class="items">
      <colgroup>${widths.map((w) => (w ? `<col style="width:${w}mm">` : "<col>")).join("")}</colgroup>
      <thead>
        <tr><th rowspan="2">NO</th><th rowspan="2">JENIS LINEN</th><th colspan="2">JUMLAH</th><th rowspan="2">KET</th></tr>
        <tr><th>KOTOR</th><th>BERSIH</th></tr>
      </thead>
      <tbody>${rows.map(rowHtml).join("")}</tbody>
    </table>`;

  const signTable = (title, cols) => `
    <table class="sign">
      <colgroup><col style="width:13mm">${cols.map(() => "<col>").join("")}</colgroup>
      <tr><th colspan="${cols.length + 1}">${title}</th></tr>
      <tr class="sub"><td></td>${cols.map((c) => `<td>${esc(c.caption)}</td>`).join("")}</tr>
      <tr class="name"><td class="lbl">NAMA</td>${cols.map((c) => `<td><div class="fit">${esc(toTitleCase(c.name))}</div></td>`).join("")}</tr>
      <tr class="paraf"><td class="lbl">PARAF</td>${cols
        .map((c) => `<td>${c.pending ? `<i>${esc(c.pending)}</i>` : c.sig ? `<img src="${esc(c.sig)}" />` : ""}</td>`)
        .join("")}</tr>
    </table>`;

  const signaturesHtml = (unit) => {
    // cols[0] selalu Valet IKM, sisanya pihak RS (Petugas / Perawat)
    const cols = signatureStages(tx, unit).flatMap((s) =>
      s.cols.map((c, i) => {
        const kind = s.kind === "pickup" ? "Kotor" : "Bersih";
        return { ...c, ikm: i === 0, pending: s.pending, caption: i === 0 ? `Linen ${kind}` : `${kind} · ${c.label}` };
      })
    );
    return `<div class="cols signs">
      ${signTable("PETUGAS IKM LAUNDRY", cols.filter((c) => c.ikm))}
      ${signTable("PETUGAS RS", cols.filter((c) => !c.ikm))}
    </div>`;
  };

  const pageHtml = ({ roomName, items, unit }) => {
    const columns = splitColumns(buildRows(items));
    const tables =
      columns.length === 1
        ? tableHtml(columns[0], [12, 0, 24, 24, 52])
        : `<div class="cols">${columns.map((c) => tableHtml(c, [7.5, 0, 12, 12, 17])).join("")}</div>`;
    return `
      <section class="page">
        <div class="content">
          <header>
            <img class="logo" src="${logoSrc}" />
            <h1>Formulir Serah Terima Linen</h1>
            <h2>${esc(tx.hospital_name || "Rumah Sakit")}${roomName ? ` &mdash; Unit ${esc(roomName)}` : ""}</h2>
          </header>
          ${infoHtml}
          ${tables}
          ${signaturesHtml(unit)}
        </div>
      </section>`;
  };

  // RS tanpa ruangan: rincian per unit hanya mengulang ringkasan, jadi cukup satu halaman
  const hasRooms = rooms.some((r) => r.items.some((i) => i.room_id));
  const pages = [
    pageHtml({ items: global, unit: null }),
    ...(hasRooms ? rooms.map((room) => pageHtml({ roomName: room.name, items: room.items, unit: room.unit })) : []),
  ].join("");

  const htmlContent = `<!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <title>Form Serah Terima - ${esc(tx.form_number || "Linen")}</title>
      <link rel="preconnect" href="https://fonts.googleapis.com">
      <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
      <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
      <style>
        @page { size: ${PAGE_W}mm ${PAGE_H}mm; margin: 0; }
        * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        html, body { margin: 0; padding: 0; background: #fff; }
        body { font-family: 'Plus Jakarta Sans', 'Segoe UI', Roboto, sans-serif; color: #0f172a; line-height: 1.15; }
        .page { --row: 1mm; --fs: 0.7mm; position: relative; width: ${PAGE_W}mm; height: ${PAGE_H - 0.5}mm; margin: 0 auto; overflow: hidden; break-inside: avoid; }
        .page + .page { break-before: page; }
        header { position: relative; height: 16mm; display: flex; flex-direction: column; justify-content: center; }
        .logo { position: absolute; left: 0; top: 0; height: 16mm; }
        .content { position: relative; padding: 9mm 10mm 0; }
        h1, h2 { margin: 0; text-align: center; text-transform: uppercase; font-weight: 800; }
        h1 { font-size: 5.4mm; letter-spacing: 0.02em; }
        h2 { font-size: 3.7mm; color: #126776; margin-top: 1mm; }
        .cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 5mm; align-items: start; }
        .info { margin: 4mm 0 2.5mm; font-size: 2.9mm; }
        .info .line { display: flex; padding: 0.35mm 0; white-space: nowrap; }
        .info span { width: 27mm; color: #64748b; font-weight: 600; }
        .info i { width: 3mm; font-style: normal; color: #64748b; }
        /* Garis per sel (bukan collapse) supaya tepi tabel rata saat dicetak */
        table { width: 100%; border-collapse: separate; border-spacing: 0; table-layout: fixed; }
        th, td { border: 0 solid #0f172a; border-width: 0 0.3mm 0.3mm 0; padding: 0 1.2mm; vertical-align: middle; }
        thead tr:first-child th, .sign tr:first-child th { border-top-width: 0.3mm; }
        thead tr:first-child th:first-child, .items tbody td:first-child, .sign tr > :first-child { border-left-width: 0.3mm; }
        .items { font-size: var(--fs); }
        .items th { font-size: 2.4mm; font-weight: 800; height: 4.2mm; text-align: center; background: #eef2f7; padding: 0; }
        .items tbody td { height: var(--row); font-weight: 500; }
        .items td.c { text-align: center; padding: 0; }
        .items td.q { font-weight: 800; }
        .items .fit { max-height: calc(var(--row) * 0.83); }
        .items tr.divider td { background: #126776; color: #fff; font-weight: 800; text-align: center; text-transform: uppercase; letter-spacing: 0.06em; }
        .signs { margin-top: 3mm; }
        .sign { font-size: 2.6mm; text-align: center; }
        .sign th { font-weight: 800; height: 4.6mm; background: #eef2f7; }
        .sign .lbl { font-weight: 800; padding: 0; }
        .sign .sub td { height: 3.8mm; font-size: 2.1mm; color: #475569; font-weight: 600; padding: 0; }
        .sign .name td { height: 5.4mm; font-weight: 700; }
        .sign .name .fit { max-height: 4.8mm; }
        .sign .paraf td { height: 14mm; padding: 0; }
        .sign .paraf img { max-height: 12.5mm; max-width: 92%; object-fit: contain; display: block; margin: 0 auto; }
        .sign .paraf i { font-size: 2.1mm; color: #94a3b8; }
      </style>
    </head>
    <body>
      ${pages}
      <script>
        var MM = 96 / 25.4, BOTTOM = 8 * MM;
        // Tinggi baris = sisa ruang halaman dibagi jumlah baris, jadi berapa pun linennya tetap satu halaman
        function fitRows() {
          document.querySelectorAll('.page').forEach(function (page) {
            var bodies = page.querySelectorAll('.items tbody'), n = 1;
            bodies.forEach(function (b) { n = Math.max(n, b.rows.length); });
            page.querySelectorAll('.items tbody').forEach(function (b) { b.style.display = 'none'; });
            var rest = page.clientHeight - page.querySelector('.content').offsetHeight - BOTTOM;
            bodies.forEach(function (b) { b.style.display = ''; });
            var row = Math.min(${MAX_ROW} * MM, rest / n);
            page.style.setProperty('--row', row + 'px');
            page.style.setProperty('--fs', Math.min(3.1 * MM, row * 0.72) + 'px');
          });
        }
        // Teks panjang dikecilkan sampai muat di selnya, tidak dipotong dan tidak menambah tinggi baris
        function fitText() {
          document.querySelectorAll('.fit').forEach(function (el) {
            var size = parseFloat(getComputedStyle(el).fontSize);
            while (size > 3 && (el.scrollWidth > el.clientWidth + 0.5 || el.scrollHeight > el.clientHeight)) {
              size -= 0.25;
              el.style.fontSize = size + 'px';
            }
          });
        }
        // Tunggu font, logo & TTD selesai dimuat sebelum dialog cetak
        window.addEventListener('load', function () {
          document.fonts.ready.then(function () {
            fitRows();
            fitText();
            setTimeout(function () { window.print(); window.close(); }, 350);
          });
        });
      </script>
    </body>
    </html>`;

  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
  return true;
}
