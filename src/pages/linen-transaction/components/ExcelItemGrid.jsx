import { useCallback, useEffect, useMemo, useRef, useState } from "react";

function cn(...c) { return c.filter(Boolean).join(" "); }

const NO_COL = { key: "__no", label: "No", cls: "w-12 text-center" };

const range = (a, b) => {
  const out = [];
  for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.push(i);
  return out;
};

const CELL_INPUT = "h-7 w-full bg-transparent px-2 outline-none focus:bg-white focus:ring-2 focus:ring-inset focus:ring-emerald-500 disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

/**
 * Grid ala Excel (dipakai Serah Terima Linen & Komersil).
 *
 * columns: [{ key, label, cls, edit, kind: "int"|"dec"|"text", text(d,r), value(d), inputCls, tdCls(d), required(d), clearValue, total }]
 * onSet(row, key, value, rowIndex)
 *
 * - Pilih sel: klik / seret / Shift+klik / Shift+panah; klik judul kolom / nomor baris (Ctrl = tambah pilihan); Ctrl+A semua.
 * - Ctrl+C salin pilihan (format tab → bisa ditempel ke Excel). Ctrl+V tempel blok dari Excel.
 * - Panah pindah sel, Enter turun, Del kosongkan.
 */
export default function ExcelItemGrid({ rows, columns, onSet, rowKey, isRowEditable, emptyText, onInfo, showTotal = true }) {
  const COLS = useMemo(() => [NO_COL, ...columns], [columns]);
  const EDIT_IDX = useMemo(() => COLS.map((c, i) => (c.edit ? i : -1)).filter((i) => i >= 0), [COLS]);
  const ALL_COLS = useMemo(() => COLS.map((_, i) => i), [COLS]);
  const editable = useCallback((d) => (isRowEditable ? isRowEditable(d) : true), [isRowEditable]);

  const wrapRef = useRef(null);
  const activeRef = useRef(false);
  const dragRef = useRef(false);
  const [sel, setSel] = useState({ rows: [], cols: [], header: false });
  const [anchor, setAnchor] = useState(null);
  const [focusPt, setFocusPt] = useState(null);

  const rowSet = useMemo(() => new Set(sel.rows), [sel.rows]);
  const colSet = useMemo(() => new Set(sel.cols), [sel.cols]);
  const cellCount = sel.rows.length * sel.cols.length;
  const multi = cellCount > 1;

  const setRect = useCallback((a, b) => {
    setSel({ rows: range(a.r, b.r), cols: range(a.c, b.c), header: false });
  }, []);
  const selectSingle = useCallback((r, c) => {
    setAnchor({ r, c });
    setFocusPt({ r, c });
    setSel({ rows: [r], cols: [c], header: false });
  }, []);
  const selectAll = useCallback(() => {
    if (!rows.length) return;
    setAnchor({ r: 0, c: 0 });
    setFocusPt({ r: rows.length - 1, c: COLS.length - 1 });
    setSel({ rows: range(0, rows.length - 1), cols: ALL_COLS, header: true });
  }, [rows.length, COLS.length, ALL_COLS]);

  // Pilihan di-reset bila susunan baris berubah (filter / ruangan / pencarian / tambah-hapus baris)
  const rowsKey = rows.map((d, i) => rowKey(d, i)).join(",");
  useEffect(() => {
    setSel({ rows: [], cols: [], header: false });
    setAnchor(null);
    setFocusPt(null);
  }, [rowsKey]);

  const cellText = useCallback((r, c) => {
    const d = rows[r];
    if (!d) return "";
    if (c === 0) return String(r + 1);
    const v = COLS[c].text(d, r);
    return v === null || v === undefined ? "" : String(v);
  }, [rows, COLS]);

  // Grid aktif = interaksi terakhir di dalam grid
  useEffect(() => {
    const onDown = (e) => { activeRef.current = !!wrapRef.current?.contains(e.target); };
    const onUp = () => { dragRef.current = false; };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("mouseup", onUp);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("mouseup", onUp);
    };
  }, []);

  // Ctrl+C: salin pilihan (lebih dari 1 sel) sebagai teks tab
  useEffect(() => {
    const onCopy = (e) => {
      if (!activeRef.current || !multi) return;
      const lines = [];
      if (sel.header) lines.push(sel.cols.map((c) => COLS[c].label).join("\t"));
      sel.rows.forEach((r) => lines.push(sel.cols.map((c) => cellText(r, c).replace(/[\t\n]/g, " ")).join("\t")));
      e.preventDefault();
      e.clipboardData.setData("text/plain", lines.join("\n"));
      onInfo?.(`${sel.rows.length} baris × ${sel.cols.length} kolom disalin.`);
    };
    document.addEventListener("copy", onCopy);
    return () => document.removeEventListener("copy", onCopy);
  }, [multi, sel, cellText, onInfo, COLS]);

  // Ctrl+A saat grid aktif tapi tidak sedang di input
  useEffect(() => {
    const onKey = (e) => {
      if (!activeRef.current) return;
      const tag = document.activeElement?.tagName;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a" && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
        e.preventDefault();
        selectAll();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selectAll]);

  const focusCell = (r, c) => {
    const el = wrapRef.current?.querySelector(`[data-row="${r}"][data-col="${c}"]`);
    if (!el) return;
    el.focus();
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  const setCell = (r, c, value) => {
    const d = rows[r];
    const col = COLS[c];
    if (!d || !col?.edit || !editable(d)) return false;
    onSet(d, col.key, value, r);
    return true;
  };
  const clearValueOf = (c) => (COLS[c].clearValue !== undefined ? COLS[c].clearValue : "");

  const clearSelected = () => {
    let n = 0;
    sel.rows.forEach((r) => sel.cols.forEach((c) => { if (setCell(r, c, clearValueOf(c))) n++; }));
    if (n) onInfo?.(`${n} sel dikosongkan.`);
  };

  // ── Mouse ────────────────────────────────────────────────
  const onCellMouseDown = (e, r, c) => {
    if (e.button !== 0) return;
    if (e.shiftKey && anchor) {
      e.preventDefault();
      setFocusPt({ r, c });
      setRect(anchor, { r, c });
      return;
    }
    dragRef.current = true;
    selectSingle(r, c);
  };
  const onCellMouseEnter = (r, c) => {
    if (!dragRef.current || !anchor) return;
    setFocusPt({ r, c });
    setRect(anchor, { r, c });
  };
  const toggleIn = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v].sort((a, b) => a - b));
  const onColHeader = (e, c) => {
    e.preventDefault();
    activeRef.current = true;
    document.activeElement?.blur?.();
    if (!rows.length) return;
    if (c === 0) { selectAll(); return; }
    const allRows = range(0, rows.length - 1);
    if (e.ctrlKey || e.metaKey) {
      const base = sel.header && sel.rows.length === rows.length ? sel.cols : [];
      setSel({ rows: allRows, cols: toggleIn(base, c), header: true });
    } else if (e.shiftKey && anchor) {
      setSel({ rows: allRows, cols: range(anchor.c, c), header: true });
    } else {
      setAnchor({ r: 0, c });
      setSel({ rows: allRows, cols: [c], header: true });
    }
  };
  const onRowHeader = (e, r) => {
    e.preventDefault();
    activeRef.current = true;
    document.activeElement?.blur?.();
    if (e.ctrlKey || e.metaKey) {
      const base = sel.cols.length === COLS.length ? sel.rows : [];
      setSel({ rows: toggleIn(base, r), cols: ALL_COLS, header: false });
    } else if (e.shiftKey && anchor) {
      setSel({ rows: range(anchor.r, r), cols: ALL_COLS, header: false });
    } else {
      setAnchor({ r, c: 0 });
      setSel({ rows: [r], cols: ALL_COLS, header: false });
    }
  };

  // ── Keyboard di sel input ───────────────────────────────
  const onKey = (e, r, c) => {
    const key = e.key;
    const isText = COLS[c].kind === "text";
    const el = e.currentTarget;
    if ((e.ctrlKey || e.metaKey) && key.toLowerCase() === "a" && !isText) { e.preventDefault(); selectAll(); return; }
    if (key === "Escape") { selectSingle(r, c); return; }
    if ((key === "Delete" || (key === "Backspace" && !isText)) && multi) { e.preventDefault(); clearSelected(); return; }
    if (key === "Delete" && !isText) { e.preventDefault(); setCell(r, c, clearValueOf(c)); return; }

    const atStart = !isText || (el.selectionStart === 0 && el.selectionEnd === 0);
    const atEnd = !isText || (el.selectionStart === el.value.length && el.selectionEnd === el.value.length);
    let dr = 0, dc = 0;
    if (key === "ArrowDown" || (key === "Enter" && !e.shiftKey)) dr = 1;
    else if (key === "ArrowUp" || (key === "Enter" && e.shiftKey)) dr = -1;
    else if (key === "ArrowRight" && (atEnd || (e.shiftKey && !isText))) dc = 1;
    else if (key === "ArrowLeft" && (atStart || (e.shiftKey && !isText))) dc = -1;
    else return;

    // Shift + panah = perluas pilihan (sel aktif tetap)
    if (e.shiftKey && key.startsWith("Arrow")) {
      if (isText && dc) return;
      e.preventDefault();
      const f = focusPt || { r, c };
      const nf = {
        r: Math.min(Math.max(f.r + dr, 0), rows.length - 1),
        c: Math.min(Math.max(f.c + dc, 0), COLS.length - 1),
      };
      setFocusPt(nf);
      setRect(anchor || { r, c }, nf);
      return;
    }

    e.preventDefault();
    const nr = r + dr;
    let nc = c;
    if (dc) {
      const i = EDIT_IDX.indexOf(c) + dc;
      if (i < 0 || i >= EDIT_IDX.length) return;
      nc = EDIT_IDX[i];
    }
    if (nr < 0 || nr >= rows.length) return;
    focusCell(nr, nc);
    selectSingle(nr, nc);
  };

  // Tempel blok dari Excel: isi ke bawah & ke kanan mengikuti posisi kolom
  const onPaste = (e, r, c) => {
    const text = e.clipboardData?.getData("text") || "";
    if (!/[\t\n]/.test(text.replace(/\r?\n$/, ""))) return; // satu nilai: biarkan default
    e.preventDefault();
    const lines = text.replace(/\r/g, "").replace(/\n$/, "").split("\n");
    let filled = 0;
    let maxCols = 1;
    lines.forEach((line, ri) => {
      const cells = line.split("\t");
      maxCols = Math.max(maxCols, cells.length);
      cells.forEach((raw, cj) => {
        const cc = c + cj;
        const col = COLS[cc];
        if (!col?.edit) return;
        const v = raw.trim();
        if (col.kind === "text") { if (setCell(r + ri, cc, v)) filled++; return; }
        if (v === "") { if (setCell(r + ri, cc, clearValueOf(cc))) filled++; return; }
        const num = Number(v.replace(/\s/g, "").replace(",", ".").replace(/[^\d.-]/g, ""));
        if (!Number.isFinite(num) || num < 0) return;
        const out = col.kind === "dec" ? String(num) : String(Math.round(num));
        if (setCell(r + ri, cc, out)) filled++;
      });
    });
    setSel({
      rows: range(r, Math.min(r + lines.length - 1, rows.length - 1)),
      cols: range(c, Math.min(c + maxCols - 1, COLS.length - 1)),
      header: false,
    });
    onInfo?.(`${filled} sel ditempel.`);
  };

  // Status bar: jumlah angka di pilihan
  const selSum = useMemo(() => {
    let sum = 0, count = 0;
    sel.rows.forEach((r) => sel.cols.forEach((c) => {
      const k = COLS[c].kind;
      if (k !== "int" && k !== "dec") return;
      const t = cellText(r, c);
      if (t !== "" && Number.isFinite(Number(t))) { sum += Number(t); count++; }
    }));
    return { sum: Math.round(sum * 100) / 100, count };
  }, [sel, cellText, COLS]);

  const isSel = (r, c) => rowSet.has(r) && colSet.has(c);

  return (
    <div ref={wrapRef} className="overflow-x-auto lg:overflow-visible">
      <table className="w-full select-none border-collapse text-xs tabular-nums">
        <thead className="sticky top-0 z-10">
          <tr className="bg-slate-100 text-[11px] font-semibold text-slate-600">
            {COLS.map((col, c) => (
              <th
                key={col.key}
                onMouseDown={(e) => onColHeader(e, c)}
                title={c === 0 ? "Pilih semua" : "Klik pilih kolom · Ctrl+klik tambah kolom · Shift+klik rentang"}
                className={cn(
                  "cursor-pointer border border-slate-300 px-2 py-1.5 hover:bg-slate-200",
                  col.cls,
                  sel.header && colSet.has(c) ? "bg-emerald-200/70 text-emerald-900" : c === 0 ? "bg-slate-200/70" : ""
                )}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((d, r) => {
            const ro = !editable(d);
            return (
              <tr key={rowKey(d, r)} className={ro ? "bg-slate-50 text-slate-500" : "bg-white"}>
                <td
                  onMouseDown={(e) => onRowHeader(e, r)}
                  className={cn(
                    "cursor-pointer border border-slate-200 px-2 text-center text-[11px] hover:bg-slate-200",
                    rowSet.has(r) && sel.cols.length === COLS.length ? "bg-emerald-200/70 text-emerald-900" : "bg-slate-100/70 text-slate-500"
                  )}
                >
                  {r + 1}
                </td>
                {columns.map((col, i) => {
                  const c = i + 1;
                  const selCls = isSel(r, c) && (multi ? "bg-emerald-100/80" : "bg-emerald-50");
                  if (!col.edit) {
                    return (
                      <td
                        key={col.key}
                        onMouseDown={(e) => onCellMouseDown(e, r, c)}
                        onMouseEnter={() => onCellMouseEnter(r, c)}
                        className={cn("border border-slate-200 px-2 py-1", col.tdCls ? col.tdCls(d) : "", selCls)}
                      >
                        {col.render ? col.render(d, r) : col.text(d, r)}
                      </td>
                    );
                  }
                  const isNum = col.kind !== "text";
                  return (
                    <td
                      key={col.key}
                      onMouseDown={(e) => onCellMouseDown(e, r, c)}
                      onMouseEnter={() => onCellMouseEnter(r, c)}
                      className={cn("border border-slate-200 p-0", selCls)}
                    >
                      <input
                        data-row={r}
                        data-col={c}
                        type={isNum ? "number" : "text"}
                        min={isNum ? "0" : undefined}
                        step={col.kind === "dec" ? "any" : undefined}
                        inputMode={isNum ? (col.kind === "dec" ? "decimal" : "numeric") : undefined}
                        disabled={ro}
                        required={col.required ? col.required(d) : undefined}
                        value={col.value(d)}
                        onFocus={isNum ? (e) => e.target.select() : undefined}
                        onWheel={isNum ? (e) => e.currentTarget.blur() : undefined}
                        onKeyDown={(e) => onKey(e, r, c)}
                        onPaste={(e) => onPaste(e, r, c)}
                        onChange={(e) => onSet(d, col.key, e.target.value, r)}
                        className={cn(CELL_INPUT, isNum ? "text-center font-semibold" : "select-text", col.inputCls)}
                      />
                    </td>
                  );
                })}
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={COLS.length} className="border border-slate-200 px-4 py-8 text-center italic text-slate-400">{emptyText}</td>
            </tr>
          )}
        </tbody>
        {showTotal && rows.length > 0 && (
          <tfoot>
            <tr className="bg-slate-100 font-bold text-slate-700">
              <td className="border border-slate-300 px-2 py-1.5" />
              {columns.map((col, i) => (
                <td key={col.key} className={cn("border border-slate-300 px-2 py-1.5", col.kind && col.kind !== "text" ? "text-center" : "", col.totalCls)}>
                  {i === 0 ? "Total" : (col.total ?? "")}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>

      {/* Status bar ala Excel */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-2xl border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
        <span>
          Klik judul kolom / nomor baris untuk memilih · Ctrl/Shift+klik untuk banyak · seret untuk rentang · Ctrl+A semua · Ctrl+C salin · Ctrl+Z urungkan · Del kosongkan
        </span>
        {multi && (
          <span className="font-semibold text-slate-700">
            {cellCount} sel terpilih{selSum.count > 0 && <> · Jumlah <span className="text-emerald-700">{selSum.sum}</span></>}
          </span>
        )}
      </div>
    </div>
  );
}
