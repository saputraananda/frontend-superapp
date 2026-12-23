import { useEffect, useState } from "react";
import { api } from "../../../../lib/api";
import { primaryBtnCls } from "./helpers";
import { CheckList } from "./ui";

// Karyawan satu posisi Cleanox atau IKM, dipilih admin. Posisi Waschen mengikuti Bagian dan cabang LO. Penilai ada di Manajemen LO.
export default function PositionPeople({ position, onSaved, showToast }) {
  const [data, setData] = useState(null);
  const [members, setMembers] = useState(new Set());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    setData(null);
    api(`/academy/skill/positions/${position.id}/people`)
      .then((res) => {
        if (!alive) return;
        setData(res);
        setMembers(new Set(res.member_ids));
      })
      .catch((err) => showToast(err.message, "error"));
    return () => {
      alive = false;
    };
  }, [position.id, showToast]);

  const toggle = (id) =>
    setMembers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const save = async () => {
    setSaving(true);
    try {
      const res = await api(`/academy/skill/positions/${position.id}/members`, {
        method: "PUT",
        body: JSON.stringify({ employee_ids: [...members] }),
      });
      showToast(res.message);
      onSaved();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  if (!data) return <p className="py-4 text-center text-xs text-slate-400">Memuat karyawan...</p>;

  return (
    <div className="space-y-2">
      <CheckList
        title="Karyawan posisi ini"
        hint="Karyawan aktif perusahaan posisi ini yang masuk kelompok posisi. Penilai ditugaskan di Manajemen LO."
        search
        items={data.candidates.map((e) => ({ id: e.employee_id, label: e.full_name, note: e.position_name }))}
        selected={members}
        onToggle={toggle}
      />
      <button type="button" onClick={save} disabled={saving} className={primaryBtnCls}>
        {saving ? "Menyimpan..." : "Simpan karyawan"}
      </button>
    </div>
  );
}
