import { HiOutlineCalendarDays } from "react-icons/hi2";

function formatUpdatedAt(updatedAt) {
	return new Date(updatedAt.replace(" ", "T")).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

/** Kartu saklar "Bayar Backdate" POS Cleanox; gaya meniru kartu yang sama di My Waschen (Master Data > Metode Pembayaran). */
export default function BackdatePaymentSettingCard({ setting, loading, saving, onToggle }) {
	const { enabled, updated_by_name: updatedByName, updated_at: updatedAt } = setting;
	const badgeLabel = loading ? "Memuat..." : enabled ? "Aktif" : "Nonaktif";
	const toggleLabel = saving ? "Menyimpan..." : enabled ? "Nonaktifkan" : "Aktifkan";

	return (
		<div
			className={`flex flex-col gap-4 rounded-2xl border bg-white p-4 shadow-sm transition-colors sm:flex-row sm:items-center sm:justify-between sm:p-5 ${
				enabled ? "border-amber-300 bg-amber-50/40" : "border-slate-200"
			}`}
		>
			<div className="flex min-w-0 items-start gap-3">
				<div
					className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
						enabled ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-500"
					}`}
				>
					<HiOutlineCalendarDays className="h-5 w-5" />
				</div>
				<div className="min-w-0">
					<div className="flex flex-wrap items-center gap-2">
						<h2 className="text-sm font-bold text-slate-800">Bayar Backdate</h2>
						<span
							className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
								enabled
									? "border-amber-300 bg-amber-100 text-amber-800"
									: "border-slate-200 bg-slate-100 text-slate-500"
							}`}
						>
							{badgeLabel}
						</span>
					</div>
					<p className="mt-1 text-xs leading-5 text-slate-500">
						Bila aktif, kasir di Cleanox POS bisa memilih <b>tanggal bayar</b> di panel pembayaran (DP dan
						pelunasan). Tanggal tidak boleh di masa depan. Bila nonaktif, semua pembayaran baru otomatis
						bertanggal hari ini.
					</p>
					{updatedAt && (
						<p className="mt-1 text-[11px] text-slate-400">
							Terakhir diubah {formatUpdatedAt(updatedAt)}
							{updatedByName ? ` oleh ${updatedByName}` : ""}
						</p>
					)}
				</div>
			</div>
			<button
				type="button"
				role="switch"
				aria-checked={enabled}
				aria-label="Aktifkan bayar backdate"
				disabled={loading || saving}
				onClick={onToggle}
				className="inline-flex shrink-0 items-center gap-3 self-start rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 sm:self-auto"
			>
				<span
					className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
						enabled ? "bg-amber-500" : "bg-slate-300"
					}`}
				>
					<span
						className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
							enabled ? "translate-x-5" : "translate-x-0.5"
						}`}
					/>
				</span>
				{toggleLabel}
			</button>
		</div>
	);
}
