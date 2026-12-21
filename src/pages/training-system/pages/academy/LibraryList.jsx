import { useEffect, useState } from "react";
import { HiOutlineFilm, HiOutlinePlus } from "react-icons/hi2";
import { api } from "../../../../lib/api";
import { cardCls, cn, ghostBtnCls, inputCls, primaryBtnCls, useToast } from "./helpers";
import { PageShell, Spinner, StatusBadge } from "./ui";

const blankForm = { id: null, title: "", drive_url: "", minutes: "", seconds: "" };
const fmtDuration = (total) => `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;

export default function LibraryList() {
  const { toast, showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const [form, setForm] = useState(blankForm);

  useEffect(() => {
    api("/academy/library")
      .then((res) => setRows(res.data))
      .catch((err) => showToast(err.message, "error"))
      .finally(() => setLoading(false));
  }, [version, showToast]);

  const send = async (path, method, body, done) => {
    try {
      await api(path, { method, body: body ? JSON.stringify(body) : undefined });
      done?.();
      setVersion((v) => v + 1);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const body = {
      title: form.title,
      drive_url: form.drive_url,
      duration_seconds: Number(form.minutes || 0) * 60 + Number(form.seconds || 0),
    };
    if (form.id) send(`/academy/library/${form.id}`, "PUT", body, () => setForm(blankForm));
    else send("/academy/library", "POST", body, () => setForm(blankForm));
  };

  const edit = (row) =>
    setForm({
      id: row.id,
      title: row.title,
      drive_url: row.drive_url,
      minutes: String(Math.floor(row.duration_seconds / 60)),
      seconds: String(row.duration_seconds % 60),
    });

  const remove = (row) => {
    if (window.confirm(`Hapus video "${row.title}"?`)) send(`/academy/library/${row.id}`, "DELETE");
  };

  return (
    <PageShell
      icon={HiOutlineFilm}
      title="Library Video"
      subtitle="Video untuk karyawan Waschen dan Cleanox, juga bisa dikaitkan ke training"
      toast={toast}
    >
      <form onSubmit={submit} className={cn(cardCls, "space-y-3")}>
        <div className="grid gap-3 md:grid-cols-2">
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            maxLength={200}
            placeholder="Nama video, misalnya Cara packing satuan"
            aria-label="Nama video"
            className={inputCls}
          />
          <input
            value={form.drive_url}
            onChange={(e) => setForm({ ...form, drive_url: e.target.value })}
            placeholder="Link Google Drive (drive.google.com/file/d/...)"
            aria-label="Link Google Drive"
            className={inputCls}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-bold text-slate-500">
            Durasi
            <input
              type="number"
              min="0"
              value={form.minutes}
              onChange={(e) => setForm({ ...form, minutes: e.target.value })}
              aria-label="Menit"
              className={cn(inputCls, "w-20")}
            />
            menit
            <input
              type="number"
              min="0"
              max="59"
              value={form.seconds}
              onChange={(e) => setForm({ ...form, seconds: e.target.value })}
              aria-label="Detik"
              className={cn(inputCls, "w-20")}
            />
            detik
          </label>
          <div className="ml-auto flex gap-2">
            {form.id && (
              <button type="button" onClick={() => setForm(blankForm)} className={ghostBtnCls}>
                Batal
              </button>
            )}
            <button type="submit" disabled={!form.title.trim() || !form.drive_url.trim()} className={primaryBtnCls}>
              <HiOutlinePlus className="h-4 w-4" /> {form.id ? "Simpan" : "Tambah"}
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-400">
          Berkas Drive harus dibagikan ke &quot;siapa saja yang memiliki link&quot;, kalau tidak video tidak terputar di HP karyawan. Peserta training baru bisa
          menekan &quot;selesai&quot; setelah durasi ini lewat.
        </p>
      </form>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg shadow-slate-200/50">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm text-slate-500">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-bold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-6 py-4">Video</th>
                <th className="px-6 py-4 text-center">Durasi</th>
                <th className="px-6 py-4 text-center">Training</th>
                <th className="px-6 py-4 text-center">Status</th>
                <th className="px-6 py-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10">
                    <Spinner />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-xs text-slate-400">
                    Belum ada video
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="transition hover:bg-slate-50/50">
                    <td className="px-6 py-4">
                      <a href={row.drive_url} target="_blank" rel="noreferrer" className="font-bold text-slate-800 hover:underline">
                        {row.title}
                      </a>
                    </td>
                    <td className="px-6 py-4 text-center">{fmtDuration(row.duration_seconds)}</td>
                    <td className="px-6 py-4 text-center">{row.training_count}</td>
                    <td className="px-6 py-4 text-center">
                      <StatusBadge active={row.is_active} />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-center gap-2">
                        <button type="button" onClick={() => edit(row)} className={ghostBtnCls}>
                          Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => send(`/academy/library/${row.id}`, "PUT", { is_active: !row.is_active })}
                          className={ghostBtnCls}
                        >
                          {row.is_active ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                        <button type="button" onClick={() => remove(row)} className={cn(ghostBtnCls, "text-rose-600")}>
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </PageShell>
  );
}
