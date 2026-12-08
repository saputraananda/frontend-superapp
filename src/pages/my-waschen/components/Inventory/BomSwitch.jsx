import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { HiOutlineXMark } from "react-icons/hi2";
import { api } from "../../../../lib/api";

const fmtWhen = (v) => {
  if (!v) return "";
  const d = new Date(String(v).replace(" ", "T"));
  return Number.isNaN(d.getTime())
    ? String(v)
    : d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

/**
 * Saklar BOM otomatis (mst_pos_setting 'bom_auto_usage'), berlaku untuk POS & SuperApp.
 * Nyala: nota mencatat Pemakaian BOM, kolom Seharusnya/Selisih tampil, log BOM tampil di riwayat.
 */
export default function BomSwitch({ onChange, onLoaded, onToast }) {
  const [setting, setSetting] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    api("/waschen/inventory/bom-setting")
      .then((res) => {
        if (!alive) return;
        setSetting(res.data);
        onLoaded?.(Boolean(res.data?.enabled));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!setting) return null;
  const on = Boolean(setting.enabled);

  const save = async () => {
    setSaving(true);
    try {
      const res = await api("/waschen/inventory/bom-setting", {
        method: "PUT",
        body: JSON.stringify({ enabled: !on }),
      });
      setSetting(res.data);
      setConfirm(false);
      onToast?.(res.message || "Tersimpan");
      onChange?.(Boolean(res.data?.enabled));
    } catch (err) {
      onToast?.(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirm(true)}
        title={setting.updated_by ? `Terakhir diubah ${setting.updated_by} · ${fmtWhen(setting.updated_at)}` : "BOM otomatis"}
        className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-white/15"
      >
        <span className={`relative inline-flex h-4 w-7 shrink-0 rounded-full transition-colors ${on ? "bg-emerald-400" : "bg-white/30"}`}>
          <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all ${on ? "left-3.5" : "left-0.5"}`} />
        </span>
        BOM {on ? "Nyala" : "Mati"}
      </button>

      {confirm &&
        createPortal(
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/50 p-4" onClick={() => !saving && setConfirm(false)}>
            <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h3 className="text-base font-bold text-slate-800">{on ? "Matikan BOM otomatis?" : "Nyalakan BOM otomatis?"}</h3>
                <button type="button" onClick={() => setConfirm(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                  <HiOutlineXMark className="h-5 w-5" />
                </button>
              </div>
              <div className="space-y-3 px-5 py-4 text-sm text-slate-600">
                {on ? (
                  <ul className="list-disc space-y-1 pl-5 text-xs">
                    <li>Nota baru tidak lagi mencatat pemakaian bahan dari BOM.</li>
                    <li>Kolom Seharusnya &amp; Selisih disembunyikan.</li>
                    <li>Catatan BOM lama disembunyikan dari riwayat (tidak dihapus).</li>
                  </ul>
                ) : (
                  <>
                    <ul className="list-disc space-y-1 pl-5 text-xs">
                      <li>Nota baru mencatat pemakaian bahan dari BOM layanan.</li>
                      <li>Kolom Seharusnya &amp; Selisih tampil lagi (dihitung dari semua nota sejak Stok Awal).</li>
                      <li>Catatan BOM lama tampil lagi di riwayat.</li>
                    </ul>
                    <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      Pastikan angka BOM di Master Layanan sudah benar.
                    </p>
                  </>
                )}
                <p className="text-[11px] text-slate-400">Berlaku untuk POS &amp; SuperApp (POS menyesuaikan ±15 detik).</p>
                {setting.updated_by && (
                  <p className="text-[11px] text-slate-400">
                    Terakhir diubah {setting.updated_by} · {fmtWhen(setting.updated_at)}
                  </p>
                )}
              </div>
              <div className="flex gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setConfirm(false)}
                  disabled={saving}
                  className="flex-1 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-semibold text-slate-600"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className={`flex-1 rounded-xl py-2.5 text-xs font-semibold text-white disabled:opacity-60 ${on ? "bg-rose-600" : "bg-emerald-600"}`}
                >
                  {saving ? "Menyimpan…" : on ? "Matikan" : "Nyalakan"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
