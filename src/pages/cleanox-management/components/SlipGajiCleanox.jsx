import { useCallback, useEffect, useMemo, useState } from "react";
import {
	HiOutlineChevronLeft,
	HiOutlineChevronRight,
	HiOutlineDocumentText,
	HiOutlineExclamationTriangle,
	HiOutlineXMark,
} from "react-icons/hi2";
import { api, apiUpload, BASE_URL } from "../../../lib/api";

// Alur sama seperti Slip Gaji Alora: pilih karyawan → modal berisi bulan yang sudah diunggah.
// Unggah ulang bulan yang sama menggantikan file lama (tidak ada mode edit terpisah).
const LIMIT_OPTIONS = [20, 50, 100];
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const PAYSLIP_API_PATH = "/cleanox/payslips";
const SEARCH_DEBOUNCE_MS = 300;
const VIEW_URL_LIFETIME_MS = 60_000;
const MONTH_NAMES = [
	"Januari",
	"Februari",
	"Maret",
	"April",
	"Mei",
	"Juni",
	"Juli",
	"Agustus",
	"September",
	"Oktober",
	"November",
	"Desember",
];

function cn(...parts) {
	return parts.filter(Boolean).join(" ");
}

function generatePages(current, total) {
	if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
	const pages = [1];
	const start = Math.max(2, current - 1);
	const end = Math.min(total - 1, current + 1);
	if (start > 2) pages.push("...");
	for (let i = start; i <= end; i += 1) pages.push(i);
	if (end < total - 1) pages.push("...");
	pages.push(total);
	return pages;
}

function formatMonthLabel(value) {
	const match = /^(\d{4})-(\d{2})$/.exec(String(value || ""));
	if (!match) return "—";
	return `${MONTH_NAMES[Number(match[2]) - 1] || match[2]} ${match[1]}`;
}

function formatDateTime(value) {
	if (!value) return "—";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return "—";
	return date.toLocaleString("id-ID", {
		day: "2-digit",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}

export default function SlipGajiCleanox() {
	const now = new Date();
	const currentYear = now.getFullYear();
	const yearOptions = [currentYear - 2, currentYear - 1, currentYear, currentYear + 1];

	const [searchInput, setSearchInput] = useState("");
	const [search, setSearch] = useState("");
	const [items, setItems] = useState([]);
	const [pagination, setPagination] = useState({ page: 1, limit: LIMIT_OPTIONS[0], total: 0, totalPages: 1 });
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");

	const [modalEmployee, setModalEmployee] = useState(null);
	const [payslips, setPayslips] = useState([]);
	const [payslipsLoading, setPayslipsLoading] = useState(false);
	const [modalError, setModalError] = useState("");
	const [modalMessage, setModalMessage] = useState("");
	const [uploadMonth, setUploadMonth] = useState(now.getMonth() + 1);
	const [uploadYear, setUploadYear] = useState(currentYear);
	const [uploadFile, setUploadFile] = useState(null);
	const [fileInputKey, setFileInputKey] = useState(0);
	const [saving, setSaving] = useState(false);
	const [busyPayslipId, setBusyPayslipId] = useState(null);

	useEffect(() => {
		document.title = "Slip Gaji | Cleanox System";
	}, []);

	useEffect(() => {
		const timer = setTimeout(() => {
			setSearch(searchInput.trim());
			setPagination((prev) => ({ ...prev, page: 1 }));
		}, SEARCH_DEBOUNCE_MS);
		return () => clearTimeout(timer);
	}, [searchInput]);

	const load = useCallback(async () => {
		setLoading(true);
		setError("");
		try {
			const query = new URLSearchParams({ page: String(pagination.page), limit: String(pagination.limit) });
			if (search) query.set("search", search);
			const response = await api(`${PAYSLIP_API_PATH}?${query.toString()}`);
			setItems(Array.isArray(response.items) ? response.items : []);
			setPagination((prev) => ({
				...prev,
				total: response.pagination?.total ?? 0,
				totalPages: response.pagination?.totalPages ?? 1,
				page: response.pagination?.page ?? prev.page,
				limit: response.pagination?.limit ?? prev.limit,
			}));
		} catch (err) {
			setError(err.message || "Gagal memuat daftar karyawan");
			setItems([]);
		} finally {
			setLoading(false);
		}
	}, [pagination.page, pagination.limit, search]);

	useEffect(() => {
		load();
	}, [load]);

	const loadPayslips = useCallback(async (employeeId) => {
		setPayslipsLoading(true);
		try {
			const response = await api(`${PAYSLIP_API_PATH}/${employeeId}`);
			setPayslips(Array.isArray(response.items) ? response.items : []);
		} catch (err) {
			setModalError(err.message || "Gagal memuat slip gaji");
			setPayslips([]);
		} finally {
			setPayslipsLoading(false);
		}
	}, []);

	const pages = useMemo(
		() => generatePages(pagination.page, pagination.totalPages),
		[pagination.page, pagination.totalPages]
	);
	const from = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
	const to = Math.min(pagination.page * pagination.limit, pagination.total);

	const selectedMonthKey = `${uploadYear}-${String(uploadMonth).padStart(2, "0")}`;
	const selectedMonthExists = payslips.some((slip) => slip.payslip_month === selectedMonthKey);

	const resetUploadForm = () => {
		setUploadMonth(now.getMonth() + 1);
		setUploadYear(currentYear);
		setUploadFile(null);
		setFileInputKey((key) => key + 1);
	};

	const rejectFile = (message) => {
		setModalError(message);
		setUploadFile(null);
		setFileInputKey((key) => key + 1);
	};

	const openModal = (employee) => {
		setModalEmployee(employee);
		setModalError("");
		setModalMessage("");
		resetUploadForm();
		setPayslips([]);
		loadPayslips(employee.employee_id);
	};

	const closeModal = () => {
		if (saving) return;
		setModalEmployee(null);
		setPayslips([]);
		setUploadFile(null);
		setModalError("");
		setModalMessage("");
	};

	const handleFileChange = (event) => {
		const file = event.target.files?.[0] || null;
		setModalError("");
		setModalMessage("");
		if (!file) {
			setUploadFile(null);
			return;
		}
		if (!file.name.toLowerCase().endsWith(".pdf")) return rejectFile("File harus berformat PDF");
		if (file.size > MAX_FILE_BYTES) return rejectFile("Ukuran file maksimal 10 MB");
		setUploadFile(file);
	};

	const handleUpload = async (event) => {
		event.preventDefault();
		if (!modalEmployee) return;
		if (!uploadFile) {
			setModalError("Pilih file PDF terlebih dahulu");
			return;
		}

		const body = new FormData();
		body.append("file", uploadFile);
		body.append("month", String(uploadMonth));
		body.append("year", String(uploadYear));

		setSaving(true);
		setModalError("");
		setModalMessage("");
		try {
			const response = await apiUpload(`${PAYSLIP_API_PATH}/${modalEmployee.employee_id}`, { method: "POST", body });
			setModalMessage(`${response.message || "Slip gaji tersimpan"} (${formatMonthLabel(response.payslip_month)})`);
			setUploadFile(null);
			setFileInputKey((key) => key + 1);
			await Promise.all([loadPayslips(modalEmployee.employee_id), load()]);
		} catch (err) {
			setModalError(err.message || "Gagal mengupload slip gaji");
		} finally {
			setSaving(false);
		}
	};

	const handleView = async (slip) => {
		if (!modalEmployee) return;
		setBusyPayslipId(slip.id);
		setModalError("");
		try {
			const response = await fetch(`${BASE_URL}${PAYSLIP_API_PATH}/${modalEmployee.employee_id}/${slip.id}/view`, {
				credentials: "include",
			});
			if (!response.ok) {
				const errorBody = await response.json().catch(() => ({}));
				throw new Error(errorBody.message || "Gagal membuka slip gaji");
			}
			const objectUrl = URL.createObjectURL(await response.blob());
			window.open(objectUrl, "_blank", "noopener");
			setTimeout(() => URL.revokeObjectURL(objectUrl), VIEW_URL_LIFETIME_MS);
		} catch (err) {
			setModalError(err.message || "Gagal membuka slip gaji");
		} finally {
			setBusyPayslipId(null);
		}
	};

	const handleDelete = async (slip) => {
		if (!modalEmployee) return;
		if (!window.confirm(`Hapus slip ${formatMonthLabel(slip.payslip_month)}?`)) return;
		setBusyPayslipId(slip.id);
		setModalError("");
		setModalMessage("");
		try {
			await api(`${PAYSLIP_API_PATH}/${modalEmployee.employee_id}/${slip.id}`, { method: "DELETE" });
			await Promise.all([loadPayslips(modalEmployee.employee_id), load()]);
		} catch (err) {
			setModalError(err.message || "Gagal menghapus slip gaji");
		} finally {
			setBusyPayslipId(null);
		}
	};

	const handlePage = (page) => {
		if (page < 1 || page > pagination.totalPages || page === pagination.page) return;
		setPagination((prev) => ({ ...prev, page }));
	};

	const handleLimitChange = (limit) => {
		setPagination((prev) => ({ ...prev, limit, page: 1 }));
	};

	const pagerButtonClass =
		"flex h-7 min-w-[28px] items-center justify-center rounded-md border border-slate-200 bg-white px-2 text-xs font-bold text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";
	const tableHeadClass = "px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500";

	return (
		<div className="space-y-5 p-4 sm:p-6">
			<div>
				<div className="mb-1 inline-flex items-center gap-2 text-emerald-600">
					<HiOutlineDocumentText className="h-5 w-5" />
					<span className="text-xs font-bold uppercase tracking-wider">Menu Karyawan Cleanox</span>
				</div>
				<h1 className="text-xl font-black text-slate-800">Slip Gaji Karyawan</h1>
				<p className="mt-1 text-sm text-slate-500">
					Karyawan Cleanox aktif. Klik nama untuk upload slip gaji PDF per bulan. Slip hanya tampil di aplikasi pekerja
					setelah diupload.
				</p>
			</div>

			{error && (
				<div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
					<HiOutlineExclamationTriangle className="h-4 w-4 shrink-0" />
					{error}
				</div>
			)}

			<section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
				<label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">Cari karyawan</label>
				<input
					type="text"
					value={searchInput}
					onChange={(event) => setSearchInput(event.target.value)}
					placeholder="Nama, kode, atau ID karyawan…"
					className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
				/>
			</section>

			<section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
				<div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
					<h2 className="text-base font-bold text-slate-800">Daftar Karyawan</h2>
					<span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 text-xs font-semibold text-slate-500">
						{pagination.total.toLocaleString("id-ID")} data
					</span>
				</div>

				<div className="overflow-x-auto">
					<table className="w-full border-collapse text-sm">
						<thead className="bg-slate-50">
							<tr>
								<th className={cn(tableHeadClass, "text-left")}>Karyawan</th>
								<th className={cn(tableHeadClass, "text-left")}>Kode</th>
								<th className={cn(tableHeadClass, "text-left")}>Departemen</th>
								<th className={cn(tableHeadClass, "text-center")}>Jumlah Slip</th>
								<th className={cn(tableHeadClass, "text-center")}>Slip Terakhir</th>
								<th className={cn(tableHeadClass, "text-left")}>Aksi</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-slate-100">
							{loading ? (
								<tr>
									<td colSpan={6} className="px-4 py-10 text-center text-slate-400">
										Memuat…
									</td>
								</tr>
							) : items.length === 0 ? (
								<tr>
									<td colSpan={6} className="px-4 py-10 text-center text-slate-400">
										Tidak ada karyawan aktif.
									</td>
								</tr>
							) : (
								items.map((row) => (
									<tr key={row.employee_id} onClick={() => openModal(row)} className="cursor-pointer hover:bg-slate-50/60">
										<td className="px-4 py-3 font-semibold text-slate-800">{row.full_name}</td>
										<td className="px-4 py-3 text-slate-600">{row.employee_code || "—"}</td>
										<td className="px-4 py-3 text-slate-600">{row.department_name || "—"}</td>
										<td className="px-4 py-3 text-center font-semibold text-slate-700">{row.payslip_count}</td>
										<td className="px-4 py-3 text-center text-slate-600">
											{row.latest_payslip_month ? formatMonthLabel(row.latest_payslip_month) : "—"}
										</td>
										<td className="px-4 py-3">
											<button
												type="button"
												onClick={(event) => {
													event.stopPropagation();
													openModal(row);
												}}
												className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700"
											>
												Kelola
											</button>
										</td>
									</tr>
								))
							)}
						</tbody>
					</table>
				</div>

				<div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
					<div className="flex flex-wrap items-center gap-3 text-sm">
						<span className="text-slate-500">
							{pagination.total > 0 ? (
								<>
									Menampilkan{" "}
									<strong className="text-slate-700">
										{from}-{to}
									</strong>{" "}
									dari <strong className="text-slate-700">{pagination.total.toLocaleString("id-ID")}</strong> data
								</>
							) : (
								"Tidak ada data"
							)}
						</span>
						<label className="flex items-center gap-1.5 text-xs text-slate-400">
							Tampil:
							<select
								value={pagination.limit}
								onChange={(event) => handleLimitChange(Number(event.target.value))}
								disabled={loading}
								className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-600 outline-none focus:border-emerald-400 disabled:opacity-60"
							>
								{LIMIT_OPTIONS.map((size) => (
									<option key={size} value={size}>
										{size}
									</option>
								))}
							</select>
						</label>
					</div>

					<div className="flex items-center gap-1">
						<button type="button" onClick={() => handlePage(1)} disabled={pagination.page <= 1 || loading} className={pagerButtonClass}>
							{"<<"}
						</button>
						<button
							type="button"
							onClick={() => handlePage(pagination.page - 1)}
							disabled={pagination.page <= 1 || loading}
							className={pagerButtonClass}
						>
							<HiOutlineChevronLeft className="h-3.5 w-3.5" />
						</button>
						{pages.map((page, index) =>
							page === "..." ? (
								<span key={`ellipsis-${index}`} className="flex h-7 w-6 items-center justify-center text-xs text-slate-400">
									...
								</span>
							) : (
								<button
									key={page}
									type="button"
									onClick={() => handlePage(page)}
									disabled={loading}
									className={cn(
										"flex h-7 min-w-[28px] items-center justify-center rounded-md border px-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed",
										page === pagination.page
											? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
											: "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
									)}
								>
									{page}
								</button>
							)
						)}
						<button
							type="button"
							onClick={() => handlePage(pagination.page + 1)}
							disabled={pagination.page >= pagination.totalPages || loading}
							className={pagerButtonClass}
						>
							<HiOutlineChevronRight className="h-3.5 w-3.5" />
						</button>
						<button
							type="button"
							onClick={() => handlePage(pagination.totalPages)}
							disabled={pagination.page >= pagination.totalPages || loading}
							className={pagerButtonClass}
						>
							{">>"}
						</button>
					</div>
				</div>
			</section>

			{modalEmployee ? (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
					<div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl bg-white shadow-xl">
						<div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
							<div>
								<h3 className="text-base font-bold text-slate-800">Slip Gaji</h3>
								<p className="mt-0.5 text-sm text-slate-500">
									{modalEmployee.full_name} ({modalEmployee.employee_code || modalEmployee.employee_id})
								</p>
							</div>
							<button type="button" onClick={closeModal} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
								<HiOutlineXMark className="h-5 w-5" />
							</button>
						</div>

						<div className="space-y-5 overflow-y-auto p-5">
							{modalError && (
								<div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
									<HiOutlineExclamationTriangle className="h-4 w-4 shrink-0" />
									{modalError}
								</div>
							)}
							{modalMessage && (
								<div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
									{modalMessage}
								</div>
							)}

							<form onSubmit={handleUpload} className="space-y-3">
								<div className="grid grid-cols-2 gap-3">
									<div>
										<label className="mb-1 block text-xs font-semibold text-slate-500">Bulan</label>
										<select
											value={uploadMonth}
											onChange={(event) => setUploadMonth(Number(event.target.value))}
											className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
										>
											{MONTH_NAMES.map((name, index) => (
												<option key={name} value={index + 1}>
													{name}
												</option>
											))}
										</select>
									</div>
									<div>
										<label className="mb-1 block text-xs font-semibold text-slate-500">Tahun</label>
										<select
											value={uploadYear}
											onChange={(event) => setUploadYear(Number(event.target.value))}
											className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
										>
											{yearOptions.map((year) => (
												<option key={year} value={year}>
													{year}
												</option>
											))}
										</select>
									</div>
								</div>
								<div>
									<label className="mb-1 block text-xs font-semibold text-slate-500">File PDF (maks 10 MB)</label>
									<input
										key={fileInputKey}
										type="file"
										accept="application/pdf"
										onChange={handleFileChange}
										className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
									/>
								</div>
								{selectedMonthExists && (
									<p className="text-xs text-amber-700">
										Slip {formatMonthLabel(selectedMonthKey)} sudah ada. Upload akan mengganti file lama.
									</p>
								)}
								<button
									type="submit"
									disabled={saving || !uploadFile}
									className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
								>
									{saving ? "Mengupload…" : "Upload"}
								</button>
							</form>

							<div>
								<h4 className="mb-2 text-sm font-bold text-slate-700">Slip yang sudah diupload</h4>
								{payslipsLoading ? (
									<p className="text-sm text-slate-400">Memuat…</p>
								) : payslips.length === 0 ? (
									<p className="text-sm text-slate-400">Belum ada slip gaji.</p>
								) : (
									<ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
										{payslips.map((slip) => (
											<li key={slip.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
												<div className="min-w-0">
													<p className="text-sm font-semibold text-slate-800">{formatMonthLabel(slip.payslip_month)}</p>
													<p className="truncate text-xs text-slate-500">{slip.file_name}</p>
													<p className="text-[11px] text-slate-400">
														Diupload {formatDateTime(slip.updated_at || slip.created_at)}
													</p>
												</div>
												<div className="flex shrink-0 gap-1.5">
													<button
														type="button"
														onClick={() => handleView(slip)}
														disabled={busyPayslipId === slip.id}
														className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700 disabled:opacity-40"
													>
														Lihat
													</button>
													<button
														type="button"
														onClick={() => handleDelete(slip)}
														disabled={busyPayslipId === slip.id}
														className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 disabled:opacity-40"
													>
														Hapus
													</button>
												</div>
											</li>
										))}
									</ul>
								)}
							</div>
						</div>
					</div>
				</div>
			) : null}
		</div>
	);
}
