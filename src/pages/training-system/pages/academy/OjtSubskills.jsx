import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { HiOutlineBars3, HiOutlineListBullet, HiOutlinePlus, HiOutlineTrash } from "react-icons/hi2";
import { api } from "../../../../lib/api";
import { cardCls, cn, ghostBtnCls, iconBtnCls, inputCls, primaryBtnCls, useToast } from "./helpers";
import { PageShell, Spinner, StatusBadge } from "./ui";

const BASE = "/training-management-system/academy";

export default function OjtSubskills() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast, showToast } = useToast();
  // undefined = sedang dimuat, null = kriteria tidak ditemukan.
  const [criterion, setCriterion] = useState(undefined);
  const [typeName, setTypeName] = useState(null);
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState("");
  const [dragId, setDragId] = useState(null);
  const [overId, setOverId] = useState(null);
  const [trainings, setTrainings] = useState([]);
  // Topik dimuat per jenis training yang ditautkan; { trainingId, items } agar tidak setState sinkron di efek.
  const [topicsOf, setTopicsOf] = useState({ trainingId: null, items: [] });
  // Baris penilaian yang belum disimpan: [{ topic_id, indicator_id }], satu baris satu indikator. null = sama dengan data tersimpan.
  const [draft, setDraft] = useState(null);

  const load = useCallback(async () => {
    const [res, trainingList] = await Promise.all([api("/academy/ojt/criteria"), api("/academy/trainings")]);
    setTrainings(trainingList.data);
    setCriterion(res.data.find((c) => String(c.id) === id) ?? null);
  }, [id]);

  const trainingId = criterion?.training_id ?? null;

  useEffect(() => {
    if (!trainingId) return;
    api(`/academy/topics?training_id=${trainingId}`)
      .then((res) => setTopicsOf({ trainingId, items: res.data }))
      .catch((err) => showToast(err.message, "error"));
  }, [trainingId, showToast]);

  const topics = topicsOf.trainingId === trainingId ? topicsOf.items : [];
  // Topik nonaktif hanya tampil bila jenis ini sudah mencentangnya.
  const topicChoices = criterion ? topics.filter((t) => t.is_active || criterion.topic_ids.includes(t.id)) : [];

  useEffect(() => {
    load().catch((err) => {
      showToast(err.message, "error");
      setCriterion(null);
    });
  }, [load, showToast]);

  const send = async (path, method, body, done) => {
    try {
      await api(path, { method, body: JSON.stringify(body) });
      done?.();
      await load();
    } catch (err) {
      showToast(err.message, "error");
      load().catch(() => {});
    }
  };

  // Memindahkan baris yang ditarik ke posisi baris tujuan, lalu menyimpan urutan baru.
  const move = (fromId, toId) => {
    setDragId(null);
    setOverId(null);
    if (fromId === toId) return;
    const ids = criterion.subskills.map((s) => s.id);
    const to = ids.indexOf(toId);
    ids.splice(ids.indexOf(fromId), 1);
    ids.splice(to, 0, fromId);
    const byId = new Map(criterion.subskills.map((s) => [s.id, s]));
    setCriterion({ ...criterion, subskills: ids.map((sid) => byId.get(sid)) });
    send(`/academy/ojt/criteria/${id}/subskills/order`, "PUT", { subskill_ids: ids });
  };

  const saveName = (e) => {
    e.preventDefault();
    send(`/academy/ojt/subskills/${editing.id}`, "PUT", { name: editing.name }, () => setEditing(null));
  };

  const renameType = (e) => {
    e.preventDefault();
    send(`/academy/ojt/criteria/${id}`, "PUT", { name: typeName }, () => setTypeName(null));
  };

  const removeType = async () => {
    if (!window.confirm(`Hapus jenis ${criterion.name}?`)) return;
    try {
      await api(`/academy/ojt/criteria/${id}`, { method: "DELETE" });
      navigate(`${BASE}/ojt-master/master/${criterion.master_id}`);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const backButton = (
    <button
      type="button"
      onClick={() => navigate(criterion ? `${BASE}/ojt-master/master/${criterion.master_id}` : `${BASE}/ojt-master`)}
      className={ghostBtnCls}
    >
      Kembali
    </button>
  );

  if (criterion === undefined) {
    return (
      <PageShell icon={HiOutlineListBullet} title="Sub-skill" subtitle="Memuat data" action={backButton} toast={toast}>
        <Spinner />
      </PageShell>
    );
  }

  if (criterion === null) {
    return (
      <PageShell icon={HiOutlineListBullet} title="Sub-skill" subtitle="Jenis OJT" action={backButton} toast={toast}>
        <p className={`${cardCls} text-center text-sm text-slate-500`}>Jenis tidak ditemukan</p>
      </PageShell>
    );
  }

  const activeCount = criterion.subskills.filter((s) => s.is_active).length + criterion.indicators.length;
  const topicLocked = criterion.topic_ids.length > 0 || criterion.subskills.some((s) => s.topic_id);
  const shown = criterion.subskills.filter((s) => s.name.toLowerCase().includes(query.trim().toLowerCase()));
  const canDrag = query.trim() === "" && editing === null;

  const savedRows = criterion.indicators.map((i) => ({ topic_id: i.topic_id, indicator_id: i.id }));
  const rows = draft ?? savedRows;
  // Topik yang bisa dipilih: aktif dan punya indikator aktif (atau sudah dipakai jenis ini).
  const topicOptions = topicChoices.filter((t) => t.indicators.some((i) => i.is_active));
  const indicatorOptions = (index) => {
    const row = rows[index];
    const taken = new Set(rows.filter((_, i) => i !== index).map((r) => r.indicator_id));
    return (topics.find((t) => t.id === row.topic_id)?.indicators ?? []).filter((i) => i.is_active && !taken.has(i.id));
  };
  const patchRow = (index, fields) => setDraft(rows.map((r, i) => (i === index ? { ...r, ...fields } : r)));
  const saveTopics = () => {
    if (rows.some((r) => !r.topic_id || !r.indicator_id)) {
      showToast("Pilih topik dan indikator di tiap baris atau hapus barisnya", "error");
      return;
    }
    const byTopic = new Map();
    for (const r of rows) byTopic.set(r.topic_id, [...(byTopic.get(r.topic_id) ?? []), r.indicator_id]);
    send(
      `/academy/ojt/criteria/${id}/topics`,
      "PUT",
      { topics: [...byTopic].map(([topic_id, indicator_ids]) => ({ topic_id, indicator_ids })) },
      () => setDraft(null)
    );
  };

  return (
    <PageShell
      icon={HiOutlineListBullet}
      title={`${criterion.master_name} · ${criterion.name}`}
      subtitle={`Jenis OJT · ${activeCount} sub-skill aktif`}
      action={backButton}
      toast={toast}
    >
      <form onSubmit={renameType} className={`${cardCls} flex flex-col gap-3 sm:flex-row`}>
        <input
          value={typeName ?? criterion.name}
          onChange={(e) => setTypeName(e.target.value)}
          maxLength={200}
          aria-label="Nama jenis"
          className={inputCls}
        />
        <button
          type="submit"
          disabled={!(typeName ?? criterion.name).trim() || (typeName ?? criterion.name).trim() === criterion.name}
          className={`${primaryBtnCls} shrink-0`}
        >
          Simpan Nama
        </button>
        <select
          value={criterion.training_id ?? ""}
          disabled={topicLocked}
          onChange={(e) => send(`/academy/ojt/criteria/${id}`, "PUT", { training_id: Number(e.target.value) })}
          aria-label="Jenis training"
          title={topicLocked ? "Tidak bisa diganti karena topik sudah dipilih" : undefined}
          className={`${inputCls} sm:w-72 sm:shrink-0`}
        >
          <option value="" disabled>
            Pilih jenis training
          </option>
          {trainings
            .filter((t) => t.is_active || t.id === criterion.training_id)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.master_name} · {t.name}
              </option>
            ))}
        </select>
        {criterion.subskills.length === 0 && criterion.topic_ids.length === 0 && criterion.batch_count === 0 && (
          <button type="button" onClick={removeType} className={`${ghostBtnCls} shrink-0 text-rose-600`}>
            Hapus Jenis
          </button>
        )}
      </form>

      <section className={cardCls}>
        <h2 className="text-sm font-bold text-slate-800">Topik penilaian</h2>
        <p className="mb-3 text-xs text-slate-400">
          Tambah penilaian satu per satu: pilih topik jenis training ini, lalu indikatornya. Indikator terpilih menjadi sub-skill OJT
          yang dibuat sesudahnya. Tambah atau ubah indikator lewat Master Topik.
        </p>
        {!trainingId ? (
          <p className="text-xs text-slate-400">Pilih jenis training dulu</p>
        ) : (
          <div className="space-y-2">
            {rows.map((row, index) => (
              <div key={index} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <select
                  value={row.topic_id ?? ""}
                  onChange={(e) => patchRow(index, { topic_id: e.target.value ? Number(e.target.value) : null, indicator_id: null })}
                  aria-label="Topik"
                  className={cn(inputCls, "sm:w-56 sm:shrink-0")}
                >
                  <option value="">Pilih topik</option>
                  {topicOptions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <select
                  value={row.indicator_id ?? ""}
                  onChange={(e) => patchRow(index, { indicator_id: e.target.value ? Number(e.target.value) : null })}
                  disabled={!row.topic_id}
                  aria-label="Indikator"
                  className={inputCls}
                >
                  <option value="">Pilih indikator</option>
                  {indicatorOptions(index).map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.indicator_text}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setDraft(rows.filter((_, i) => i !== index))}
                  aria-label="Hapus penilaian"
                  className={cn(iconBtnCls, "self-end sm:self-auto")}
                >
                  <HiOutlineTrash className="h-4 w-4" />
                </button>
              </div>
            ))}
            {rows.length === 0 && <p className="text-xs text-slate-400">Belum ada penilaian dari topik</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setDraft([...rows, { topic_id: null, indicator_id: null }])}
                disabled={topicOptions.length === 0}
                className={ghostBtnCls}
              >
                <HiOutlinePlus className="h-4 w-4" /> Tambah Penilaian
              </button>
              <button type="button" onClick={saveTopics} disabled={draft === null} className={primaryBtnCls}>
                Simpan Topik dan Indikator
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg shadow-slate-200/50">
        <div className="space-y-1 border-b border-slate-200 p-4">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari sub-skill"
            aria-label="Cari sub-skill"
            className={inputCls}
          />
          <p className="text-xs text-slate-400">
            {query.trim() === ""
              ? "Tarik baris untuk mengatur urutan. Urutan dipakai di form penilaian OJT."
              : "Kosongkan pencarian untuk mengatur urutan."}{" "}
            Sub-skill lama dibawa ke OJT yang dibuat sesudahnya, bersama indikator topik di atas. Sub-skill baru tidak ditambah di sini lagi: tulis sebagai indikator di Master Topik.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm text-slate-500">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-bold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="w-10 px-3 py-4" aria-label="Urutan" />
                <th className="px-6 py-4">Sub-skill lama</th>
                <th className="px-6 py-4">Topik</th>
                <th className="px-6 py-4 text-center">Status</th>
                <th className="px-6 py-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shown.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-xs text-slate-400">
                    {criterion.subskills.length === 0 ? "Belum ada sub-skill" : "Tidak ada hasil"}
                  </td>
                </tr>
              ) : (
                shown.map((sub) => (
                  <tr
                    key={sub.id}
                    draggable={canDrag}
                    onDragStart={() => setDragId(sub.id)}
                    onDragOver={(e) => {
                      if (dragId === null) return;
                      e.preventDefault();
                      setOverId(sub.id);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragId !== null) move(dragId, sub.id);
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverId(null);
                    }}
                    className={`transition hover:bg-slate-50/50 ${dragId === sub.id ? "opacity-40" : ""} ${
                      overId === sub.id && dragId !== sub.id ? "bg-slate-100" : ""
                    }`}
                  >
                    <td className={`px-3 py-4 text-slate-300 ${canDrag ? "cursor-grab" : "opacity-40"}`}>
                      <HiOutlineBars3 className="h-5 w-5" aria-hidden="true" />
                    </td>
                    <td className="px-6 py-4">
                      {editing?.id === sub.id ? (
                        <form onSubmit={saveName} className="flex gap-2">
                          <input
                            value={editing.name}
                            onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                            maxLength={200}
                            aria-label="Nama sub-skill"
                            className={inputCls}
                          />
                          <button type="submit" disabled={!editing.name.trim()} className={primaryBtnCls}>
                            Simpan
                          </button>
                          <button type="button" onClick={() => setEditing(null)} className={ghostBtnCls}>
                            Batal
                          </button>
                        </form>
                      ) : (
                        <span className="font-bold text-slate-800">{sub.name}</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-slate-500">{sub.topic_name ?? "-"}</span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <StatusBadge active={sub.is_active} />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-center gap-2">
                        <button type="button" onClick={() => setEditing({ id: sub.id, name: sub.name })} className={ghostBtnCls}>
                          Ubah nama
                        </button>
                        <button
                          type="button"
                          onClick={() => send(`/academy/ojt/subskills/${sub.id}`, "PUT", { is_active: !sub.is_active })}
                          className={ghostBtnCls}
                        >
                          {sub.is_active ? "Nonaktifkan" : "Aktifkan"}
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
