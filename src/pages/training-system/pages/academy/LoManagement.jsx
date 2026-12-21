import { useCallback, useEffect, useState } from "react";
import { HiOutlinePlus, HiOutlineUserGroup } from "react-icons/hi2";
import { api } from "../../../../lib/api";
import { cardCls, ghostBtnCls, inputCls, primaryBtnCls, useToast } from "./helpers";
import { PageShell, Spinner, StatusBadge } from "./ui";

const targetKey = (row) => (row.company_id ? `unit-${row.company_id}` : `outlet-${row.outlet_id}`);
const matches = (name, query) => name.toLowerCase().includes(query.trim().toLowerCase());

export default function LoManagement() {
  const { toast, showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [targets, setTargets] = useState([]);
  const [employeeId, setEmployeeId] = useState("");
  const [employeeQuery, setEmployeeQuery] = useState("");
  const [targetQuery, setTargetQuery] = useState("");
  const [selectedTargets, setSelectedTargets] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadRows = useCallback(async () => {
    const res = await api("/academy/lo");
    setRows(res.data);
  }, []);

  useEffect(() => {
    Promise.all([api("/academy/lo/options"), api("/academy/lo")])
      .then(([options, assignments]) => {
        setEmployees(options.employees);
        // Cleanox dan IKM tanpa cabang, ditaruh di atas daftar cabang.
        setTargets([
          ...options.units.map((u) => ({ key: `unit-${u.id}`, name: u.name })),
          ...options.outlets.map((o) => ({ key: `outlet-${o.id}`, name: o.name })),
        ]);
        setRows(assignments.data);
      })
      .catch((err) => showToast(err.message, "error"))
      .finally(() => setLoading(false));
  }, [showToast]);

  // Penugasan karyawan terpilih: yang aktif terkunci, yang nonaktif bisa dihidupkan kembali dengan mencentangnya.
  const own = rows.filter((row) => String(row.employee_id) === employeeId);
  const activeTargets = new Set(own.filter((row) => row.is_active).map(targetKey));
  const inactiveTargets = new Set(own.filter((row) => !row.is_active).map(targetKey));

  const shownEmployees = employees.filter((e) => String(e.employee_id) === employeeId || matches(e.full_name, employeeQuery));
  const shownTargets = targets.filter((t) => matches(t.name, targetQuery));
  const selectable = shownTargets.filter((t) => !activeTargets.has(t.key));

  const chooseEmployee = (value) => {
    setEmployeeId(value);
    setSelectedTargets([]);
  };

  const toggleTarget = (key) => setSelectedTargets((prev) => (prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]));

  const selectAllShown = () => setSelectedTargets((prev) => [...new Set([...prev, ...selectable.map((t) => t.key)])]);

  const assign = async (e) => {
    e.preventDefault();
    try {
      const res = await api("/academy/lo", {
        method: "POST",
        body: JSON.stringify({
          employee_id: Number(employeeId),
          outlet_ids: selectedTargets.filter((k) => k.startsWith("outlet-")).map((k) => Number(k.slice(7))),
          company_ids: selectedTargets.filter((k) => k.startsWith("unit-")).map((k) => Number(k.slice(5))),
        }),
      });
      showToast(res.message);
      setSelectedTargets([]);
      setTargetQuery("");
      await loadRows();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const toggle = async (row) => {
    try {
      await api(`/academy/lo/${row.id}`, { method: "PUT", body: JSON.stringify({ is_active: !row.is_active }) });
      await loadRows();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  return (
    <PageShell
      icon={HiOutlineUserGroup}
      title="Manajemen LO"
      subtitle="Leader Officer yang menilai skill matrix di tiap cabang, Cleanox, dan IKM"
      toast={toast}
    >
      <form onSubmit={assign} className={`${cardCls} grid gap-4 md:grid-cols-2`}>
        <div className="space-y-2">
          <input
            value={employeeQuery}
            onChange={(e) => setEmployeeQuery(e.target.value)}
            placeholder="Cari karyawan"
            aria-label="Cari karyawan"
            className={inputCls}
          />
          <select value={employeeId} onChange={(e) => chooseEmployee(e.target.value)} aria-label="Karyawan" className={inputCls}>
            <option value="">Pilih karyawan</option>
            {shownEmployees.map((employee) => (
              <option key={employee.employee_id} value={employee.employee_id}>
                {employee.full_name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              value={targetQuery}
              onChange={(e) => setTargetQuery(e.target.value)}
              placeholder="Cari cabang / unit"
              aria-label="Cari cabang atau unit"
              className={inputCls}
            />
            <button type="button" onClick={selectAllShown} disabled={!employeeId || selectable.length === 0} className={`${ghostBtnCls} shrink-0`}>
              Pilih semua hasil
            </button>
          </div>
          <div className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2" role="group" aria-label="Cabang dan unit">
            {!employeeId ? (
              <p className="px-2 py-3 text-xs text-slate-400">Pilih karyawan dulu</p>
            ) : shownTargets.length === 0 ? (
              <p className="px-2 py-3 text-xs text-slate-400">Tidak ada cabang atau unit yang cocok</p>
            ) : (
              shownTargets.map((target) => {
                const locked = activeTargets.has(target.key);
                return (
                  <label
                    key={target.key}
                    className={`flex items-center gap-3 rounded-lg px-2 py-2 text-sm ${locked ? "text-slate-400" : "cursor-pointer text-slate-700 hover:bg-slate-50"}`}
                  >
                    <input
                      type="checkbox"
                      checked={locked || selectedTargets.includes(target.key)}
                      disabled={locked}
                      onChange={() => toggleTarget(target.key)}
                      className="h-4 w-4"
                    />
                    <span className="min-w-0 flex-1 truncate">{target.name}</span>
                    {locked && <span className="text-xs font-semibold text-emerald-600">Sudah ditugaskan</span>}
                    {!locked && inactiveTargets.has(target.key) && <span className="text-xs font-semibold text-amber-600">Nonaktif</span>}
                  </label>
                );
              })
            )}
          </div>
        </div>

        <div className="md:col-span-2 md:flex md:justify-end">
          <button type="submit" disabled={!employeeId || selectedTargets.length === 0} className={primaryBtnCls}>
            <HiOutlinePlus className="h-4 w-4" /> Tugaskan{selectedTargets.length > 0 ? ` (${selectedTargets.length} cabang/unit)` : ""}
          </button>
        </div>
      </form>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg shadow-slate-200/50">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm text-slate-500">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-bold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-6 py-4">Nama</th>
                <th className="px-6 py-4">Cabang / Unit</th>
                <th className="px-6 py-4 text-center">Status</th>
                <th className="px-6 py-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-10">
                    <Spinner />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-xs text-slate-400">
                    Belum ada LO yang ditugaskan
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="transition hover:bg-slate-50/50">
                    <td className="px-6 py-4">
                      <span className="block font-bold text-slate-800">{row.full_name}</span>
                      {row.employee_inactive && <span className="text-xs text-rose-600">Sudah tidak aktif sebagai karyawan</span>}
                    </td>
                    <td className="px-6 py-4">{row.outlet_name}</td>
                    <td className="px-6 py-4 text-center">
                      <StatusBadge active={row.is_active} />
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button type="button" onClick={() => toggle(row)} className={ghostBtnCls}>
                        {row.is_active ? "Nonaktifkan" : "Aktifkan"}
                      </button>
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
