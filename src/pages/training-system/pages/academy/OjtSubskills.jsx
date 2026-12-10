import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { HiOutlineBars3, HiOutlineListBullet, HiOutlinePlus } from "react-icons/hi2";
import { api } from "../../../../lib/api";
import { cardCls, ghostBtnCls, inputCls, primaryBtnCls, useToast } from "./helpers";
import { PageShell, Spinner, StatusBadge } from "./ui";

const BASE = "/training-management-system/academy";

export default function OjtSubskills() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast, showToast } = useToast();
  // undefined = sedang dimuat, null = kriteria tidak ditemukan.
  const [criterion, setCriterion] = useState(undefined);
  const [name, setName] = useState("");
  const [typeName, setTypeName] = useState(null);
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState("");
  const [dragId, setDragId] = useState(null);
  const [overId, setOverId] = useState(null);
  const [trainings, setTrainings] = useState([]);
  const [newTopic, setNewTopic] = useState("");
  // Topik dimuat per jenis training yang ditautkan; { trainingId, items } agar tidak setState sinkron di efek.
  const [topicsOf, setTopicsOf] = useState({ trainingId: null, items: [] });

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
  // Topik nonaktif hanya tampil bila sub-skill itu sudah memakainya.
  const topicOptions = (current) => topics.filter((t) => t.is_active || t.id === current);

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

  const add = (e) => {
    e.preventDefault();
    send(`/academy/ojt/criteria/${id}/subskills`, "POST", { name, topic_id: Number(newTopic) }, () => {
      setName("");
      setNewTopic("");
    });
  };

  const changeTopic = (sub, value) => send(`/academy/ojt/subskills/${sub.id}`, "PUT", { topic_id: value === "" ? null : Number(value) });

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

  const activeCount = criterion.subskills.filter((s) => s.is_active).length;
  const shown = criterion.subskills.filter((s) => s.name.toLowerCase().includes(query.trim().toLowerCase()));
  const canDrag = query.trim() === "" && editing === null;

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
          disabled={criterion.subskills.some((s) => s.topic_id)}
          onChange={(e) => send(`/academy/ojt/criteria/${id}`, "PUT", { training_id: Number(e.target.value) })}
          aria-label="Jenis training"
          title={criterion.subskills.some((s) => s.topic_id) ? "Tidak bisa diganti karena sub-skill sudah punya topik" : undefined}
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
        {criterion.subskills.length === 0 && criterion.batch_count === 0 && (
          <button type="button" onClick={removeType} className={`${ghostBtnCls} shrink-0 text-rose-600`}>
            Hapus Jenis
          </button>
        )}
      </form>

      <form onSubmit={add} className={`${cardCls} grid gap-3 md:grid-cols-[1fr_18rem_auto]`}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={200}
          placeholder="Nama sub-skill, misalnya Melipat"
          aria-label="Nama sub-skill"
          className={inputCls}
        />
        <select
          value={newTopic}
          onChange={(e) => setNewTopic(e.target.value)}
          disabled={!trainingId}
          aria-label="Topik sub-skill"
          className={inputCls}
        >
          <option value="">{trainingId ? "Pilih topik" : "Pilih jenis training dulu"}</option>
          {topicOptions(null).map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button type="submit" disabled={!name.trim() || !newTopic} className={primaryBtnCls}>
          <HiOutlinePlus className="h-4 w-4" /> Tambah sub-skill
        </button>
      </form>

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
            Sub-skill yang ditambah, diganti, atau diurutkan ulang di sini hanya berlaku untuk OJT yang dibuat sesudahnya. Topik dari jenis training yang
            dipilih, hanya sebagai penanda dan pengelompokan.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm text-slate-500">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-bold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="w-10 px-3 py-4" aria-label="Urutan" />
                <th className="px-6 py-4">Sub-skill</th>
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
                      <select
                        value={sub.topic_id ?? ""}
                        disabled={!trainingId}
                        onChange={(e) => changeTopic(sub, e.target.value)}
                        aria-label={`Topik ${sub.name}`}
                        className={inputCls}
                      >
                        <option value="" disabled>
                          Belum ada topik
                        </option>
                        {topicOptions(sub.topic_id).map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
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
