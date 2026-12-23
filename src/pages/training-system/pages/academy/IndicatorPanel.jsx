import { useState } from "react";
import { HiOutlinePlus } from "react-icons/hi2";
import { cn, ghostBtnCls, inputCls, primaryBtnCls } from "./helpers";
import { StatusBadge } from "./ui";

const LEVELS_HINT = "Baris 1 indikator, baris 2-5 uraian nilai 1 sampai 4 (1. ..., 2. ..., dst.). Shift+Enter untuk baris baru, Enter untuk menyimpan.";
const LEVELS_HINT_OPTIONAL = "Baris 1 indikator. Uraian nilai 1-4 boleh dikosongkan; bila diisi, tulis 4 baris (1. ... sampai 4. ...). Shift+Enter untuk baris baru, Enter untuk menyimpan.";
const LEVELS_PLACEHOLDER = "Antusias mengikuti pelajaran dan praktik\n1. Tidak tertarik dan tidak fokus\n2. ...\n3. ...\n4. ...";

// Satu kotak teks. multi = textarea untuk indikator beruraian nilai: Enter menyimpan, Shift+Enter baris baru.
function TextField({ multi, value, onChange, ...props }) {
  if (!multi) return <input value={value} onChange={(e) => onChange(e.target.value)} maxLength={500} className={inputCls} {...props} />;
  return (
    <textarea
      rows={5}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
        e.preventDefault();
        e.currentTarget.form.requestSubmit();
      }}
      maxLength={1800}
      className={inputCls}
      {...props}
    />
  );
}

const editText = (item, withLevels, levelsOptional) =>
  withLevels && !(levelsOptional && !item.levels) ? [item.indicator_text, ...[0, 1, 2, 3].map((i) => `${i + 1}. ${item.levels?.[i] ?? ""}`)].join("\n") : item.indicator_text;

// Daftar indikator satu topik atau satu kategori Sikap. Dipakai Master Topik dan Master Sikap.
// send(path, method, body, done) milik halaman induk; itemPath(id) = alamat satu indikator (ubah dan hapus).
// withLevels: indikator ditulis multi-baris dengan uraian nilai 1-4 dan ditampilkan bersama uraiannya.
// levelsOptional (Master Topik): uraian boleh dikosongkan, cukup 1 baris indikator.
export default function IndicatorPanel({ indicators, createPath, itemPath, send, withLevels = false, levelsOptional = false }) {
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(null);

  const add = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    send(createPath, "POST", { indicator_text: text }, () => setText(""));
  };

  const saveText = (e) => {
    e.preventDefault();
    if (!editing.text.trim()) return;
    send(itemPath(editing.id), "PUT", { indicator_text: editing.text }, () => setEditing(null));
  };

  const remove = (item) => {
    if (window.confirm(`Hapus indikator "${item.indicator_text}"?`)) send(itemPath(item.id), "DELETE");
  };

  return (
    <div className="space-y-3 bg-slate-50/60 px-6 py-4">
      {indicators.length === 0 ? (
        <p className="text-xs text-slate-400">Belum ada indikator</p>
      ) : (
        <ul className="space-y-2">
          {indicators.map((item) => (
            <li key={item.id} className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {editing?.id === item.id ? (
                <form onSubmit={saveText} className="flex flex-1 items-start gap-2">
                  <TextField
                    multi={withLevels}
                    value={editing.text}
                    onChange={(value) => setEditing({ ...editing, text: value })}
                    aria-label="Teks indikator"
                  />
                  <button type="submit" disabled={!editing.text.trim()} className={primaryBtnCls}>
                    Simpan
                  </button>
                  <button type="button" onClick={() => setEditing(null)} className={ghostBtnCls}>
                    Batal
                  </button>
                </form>
              ) : (
                <>
                  <div className={cn("flex-1 text-sm", item.is_active ? "text-slate-700" : "text-slate-400")}>
                    <span className={item.is_active ? "" : "line-through"}>{item.indicator_text}</span>
                    {withLevels && item.levels && (
                      <ol className="mt-1 space-y-0.5 text-xs text-slate-500">
                        {item.levels.map((level, i) => (
                          <li key={i}>
                            {i + 1}. {level}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                  <StatusBadge active={item.is_active} />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing({ id: item.id, text: editText(item, withLevels, levelsOptional) })}
                      className={ghostBtnCls}
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={() => send(itemPath(item.id), "PUT", { is_active: !item.is_active })}
                      className={ghostBtnCls}
                    >
                      {item.is_active ? "Nonaktifkan" : "Aktifkan"}
                    </button>
                    <button type="button" onClick={() => remove(item)} className={cn(ghostBtnCls, "text-rose-600")}>
                      Hapus
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="space-y-1">
        <div className="flex items-start gap-2">
          <TextField
            multi={withLevels}
            value={text}
            onChange={setText}
            placeholder={withLevels ? LEVELS_PLACEHOLDER : "Tulis indikator baru"}
            aria-label="Indikator baru"
          />
          <button type="submit" disabled={!text.trim()} className={primaryBtnCls}>
            <HiOutlinePlus className="h-4 w-4" /> Tambah
          </button>
        </div>
        {withLevels && <p className="text-xs text-slate-400">{levelsOptional ? LEVELS_HINT_OPTIONAL : LEVELS_HINT}</p>}
      </form>
    </div>
  );
}
