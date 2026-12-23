import { useCallback, useEffect, useState } from "react";
import { HiOutlinePlus } from "react-icons/hi2";
import { api } from "../../../lib/api";
import { CrmPage, CrmPageHeader } from "./CrmDashboardCleanox";
import { CrmModal, Field, INPUT_CLASS } from "./crm/CrmLeadFormModal";
import CrmPagination from "./crm/CrmPagination";
import { usePagination } from "./crm/usePagination";
import { formatDateTime } from "../utils/crmLeads";

const EMPTY_FORM = {
  code: "",
  name: "",
  platform: "Meta",
  service: "",
  start_date: "",
  end_date: "",
  sort_order: 0,
  is_active: true,
};

function periodLabel(adCode) {
  if (!adCode.start_date && !adCode.end_date) return "–";
  return `${adCode.start_date ? formatDateTime(adCode.start_date).date : "…"} – ${adCode.end_date ? formatDateTime(adCode.end_date).date : "sekarang"}`;
}

export default function MasterAdCodeCleanox() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const pagination = usePagination(rows);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRows((await api("/cleanox/crm/ad-codes")).rows);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openForm(adCode) {
    setEditing(adCode || "new");
    setForm(
      adCode
        ? {
            ...EMPTY_FORM,
            ...adCode,
            service: adCode.service || "",
            start_date: adCode.start_date || "",
            end_date: adCode.end_date || "",
            is_active: Boolean(adCode.is_active),
          }
        : EMPTY_FORM,
    );
    setFormError("");
  }

  const setField = (key) => (event) => {
    const value =
      event.target.type === "checkbox"
        ? event.target.checked
        : event.target.value;
    setForm((current) => ({ ...current, [key]: value }));
  };

  async function handleSubmit() {
    setSaving(true);
    setFormError("");
    try {
      const isNew = editing === "new";
      await api(
        isNew ? "/cleanox/crm/ad-codes" : `/cleanox/crm/ad-codes/${editing.id}`,
        {
          method: isNew ? "POST" : "PUT",
          body: JSON.stringify({
            ...form,
            sort_order: Number(form.sort_order) || 0,
          }),
        },
      );
      setEditing(null);
      load();
    } catch (submitError) {
      setFormError(submitError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <CrmPage>
      <CrmPageHeader
        title="Master Kode Iklan"
        subtitle="Kode iklan yang dikirim customer di pesan pertama chatbot, beserta nama iklannya."
      >
        <button
          type="button"
          onClick={() => openForm(null)}
          className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#1b3459] shadow-sm hover:bg-slate-100"
        >
          <HiOutlinePlus className="h-4 w-4" /> Tambah Kode
        </button>
      </CrmPageHeader>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-600">
          {error}
        </div>
      )}

      <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs font-bold text-slate-500">
                {[
                  "Kode",
                  "Nama iklan",
                  "Platform",
                  "Layanan",
                  "Periode iklan",
                  "Status",
                  "Urutan",
                  "Diubah oleh",
                  "Aksi",
                ].map((header) => (
                  <th key={header} scope="col" className="pb-3 pr-4">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    Memuat…
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    Belum ada kode iklan
                  </td>
                </tr>
              )}
              {pagination.pageItems.map((adCode) => (
                <tr
                  key={adCode.id}
                  className="border-b border-slate-50 hover:bg-slate-50/40"
                >
                  <td className="py-3 pr-4 font-bold text-[#1b3459]">
                    {adCode.code}
                  </td>
                  <td className="py-3 pr-4 font-semibold text-slate-800">
                    {adCode.name}
                  </td>
                  <td className="py-3 pr-4 text-slate-600">
                    {adCode.platform}
                  </td>
                  <td className="py-3 pr-4 text-slate-600">
                    {adCode.service || "–"}
                  </td>
                  <td className="py-3 pr-4 text-slate-600">
                    {periodLabel(adCode)}
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${adCode.is_active ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
                    >
                      {adCode.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-slate-600">
                    {adCode.sort_order}
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-500">
                    {adCode.updated_by_name
                      ? `${adCode.updated_by_name} · ${adCode.updated_at}`
                      : "–"}
                  </td>
                  <td className="py-3">
                    <button
                      type="button"
                      onClick={() => openForm(adCode)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      Ubah
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <CrmPagination {...pagination} />
      </div>

      <CrmModal
        open={Boolean(editing)}
        title={
          editing === "new"
            ? "Tambah kode iklan"
            : `Ubah kode ${editing?.code ?? ""}`
        }
        subtitle="Kode harus sama persis dengan yang dikirim customer ke chatbot"
        error={formError}
        saving={saving}
        onClose={() => setEditing(null)}
        onSubmit={handleSubmit}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Kode *">
            <input
              required
              disabled={editing !== "new"}
              className={`${INPUT_CLASS} font-mono uppercase`}
              maxLength={20}
              value={form.code}
              onChange={setField("code")}
            />
          </Field>
          <Field label="Nama iklan *">
            <input
              required
              className={INPUT_CLASS}
              maxLength={150}
              value={form.name}
              onChange={setField("name")}
            />
          </Field>
          <Field label="Platform">
            <input
              className={INPUT_CLASS}
              maxLength={30}
              value={form.platform}
              onChange={setField("platform")}
            />
          </Field>
          <Field label="Layanan yang diiklankan">
            <input
              className={INPUT_CLASS}
              maxLength={150}
              value={form.service}
              onChange={setField("service")}
            />
          </Field>
          <Field label="Tanggal mulai">
            <input
              type="date"
              className={INPUT_CLASS}
              value={form.start_date}
              onChange={setField("start_date")}
            />
          </Field>
          <Field label="Tanggal selesai">
            <input
              type="date"
              className={INPUT_CLASS}
              value={form.end_date}
              onChange={setField("end_date")}
            />
          </Field>
          <Field label="Urutan">
            <input
              type="number"
              className={INPUT_CLASS}
              value={form.sort_order}
              onChange={setField("sort_order")}
            />
          </Field>
          <label className="flex items-center gap-2 self-end pb-2.5 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={setField("is_active")}
            />{" "}
            Aktif
          </label>
        </div>
        {editing !== "new" && (
          <p className="text-[11px] text-slate-400">
            Kode tidak bisa diganti supaya data lead lama tetap tersambung.
          </p>
        )}
      </CrmModal>
    </CrmPage>
  );
}
