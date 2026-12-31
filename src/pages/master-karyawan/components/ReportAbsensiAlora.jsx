import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	HiOutlineAdjustmentsHorizontal,
	HiOutlineArrowDownTray,
	HiOutlineCalendarDays,
	HiOutlineCheckCircle,
	HiOutlineChevronDown,
	HiOutlineChevronLeft,
	HiOutlineChevronRight,
	HiOutlineChevronUp,
	HiOutlineClock,
	HiOutlineDocumentCheck,
	HiOutlineExclamationTriangle,
	HiOutlineMagnifyingGlass,
	HiOutlineMapPin,
	HiOutlinePencilSquare,
	HiOutlinePhoto,
	HiOutlinePlus,
	HiOutlineTrash,
	HiOutlineXMark,
} from "react-icons/hi2";
import { api, BASE_URL } from "../../../lib/api";
import { exportReportAbsensiAloraExcel } from "../utils/exportReportAbsensiAloraExcel";
import { exportReportAbsensiMultiSheetExcel } from "../utils/exportReportAbsensiMultiSheetExcel";
import { hoursToHM, minutesToHM } from "../utils/formatDuration";
import AddManualAttendanceAloraModal from "./AddManualAttendanceAloraModal";
import EditManualAttendanceAloraModal from "./EditManualAttendanceAloraModal";
import DeleteManualAttendanceAloraModal from "./DeleteManualAttendanceAloraModal";
import CompensateLateAttendanceModal from "./CompensateLateAttendanceModal";

function cn(...classes) {
	return classes.filter(Boolean).join(" ");
}

function clamp(value, min, max) {
	return Math.min(Math.max(value, min), max);
}

function toDateInput(date) {
	const d = new Date(date);
	if (Number.isNaN(d.getTime())) return "";
	const year = d.getFullYear();
	const month = String(d.getMonth() + 1).padStart(2, "0");
	const day = String(d.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}

function formatDateOnly(value) {
	if (!value) return "-";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return String(value);
	return new Intl.DateTimeFormat("id-ID", {
		day: "2-digit",
		month: "short",
		year: "numeric",
	}).format(date);
}

function formatDateTime(value) {
	if (!value) return "-";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return String(value);
	return new Intl.DateTimeFormat("id-ID", {
		day: "2-digit",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	}).format(date);
}

function calcDuration(checkIn, checkOut) {
	if (!checkIn || !checkOut) return null;
	const diff = new Date(checkOut) - new Date(checkIn);
	if (diff <= 0) return null;
	const h = Math.floor(diff / 3_600_000);
	const m = Math.floor((diff % 3_600_000) / 60_000);
	return h > 0 ? `${h}j ${m}m` : `${m}m`;
}

function formatApprovalStatus(row) {
	const mode = String(row?.attendance_mode || "").toLowerCase();
	if (mode !== "wfa" && mode !== "wod") return "-";
	if (row?.approval_status === "disetujui" || row?.mode_request_id) return "Disetujui";
	return "Belum Disetujui";
}

function formatDurationHours(row) {
	if (row.duration_hours == null) return "-";
	return hoursToHM(row.duration_hours);
}

function formatLemburHours(row) {
	const n = Number(row?.lembur_hours);
	if (!Number.isFinite(n) || n <= 0) return "—";
	return hoursToHM(n);
}

function formatLateHours(minutes) {
	if (minutes == null || minutes <= 0) return null;
	return minutesToHM(minutes);
}

function formatLateCell(row) {
	const hasMinutes = row?.late_minutes != null && Number(row.late_minutes) > 0;
	const reason = row?.late_reason?.trim() || null;
	if (!row?.late_category && !hasMinutes && !reason) {
		return { category: "-", duration: null, reason: null, note: null };
	}
	const category =
		row.late_category === "planned"
			? "Terlambat Terencana"
			: row.late_category === "unexpected"
				? "Tidak Terencana"
				: hasMinutes || reason
					? "Terlambat"
					: "-";
	return {
		category,
		duration: formatLateHours(row.late_minutes != null ? Number(row.late_minutes) : null),
		reason,
		note: row?.late_note?.trim() || null,
	};
}

function LateNote({ note }) {
	if (!note) return null;
	return (
		<p className="line-clamp-2 text-[11px] text-sky-700" title={note}>
			Catatan karyawan: {note}
		</p>
	);
}

function LateCell({ row }) {
	const late = formatLateCell(row);
	if (row?.is_late_waived) {
		const hours = row.late_compensation_hours != null ? Number(row.late_compensation_hours) : (row.late_minutes ? Math.round((Number(row.late_minutes) / 60) * 100) / 100 : 0);
		const typeLabel = row.late_compensation_type === "replace_off" ? "RO" : "Lembur";
		return (
			<div className="max-w-xs space-y-1">
				<p className="text-xs font-semibold text-slate-700">{late.category}</p>
				<span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
					<HiOutlineCheckCircle className="h-3 w-3 shrink-0" />
					Jam Telat Ditutup ({hoursToHM(hours)} {typeLabel})
				</span>
				{late.duration && (
					<p className="text-[11px] text-slate-400">
						Durasi Asli: {late.duration} ({row.late_minutes}m)
					</p>
				)}
				{late.reason && (
					<p className="line-clamp-1 text-[10px] text-slate-400" title={late.reason}>
						{late.reason}
					</p>
				)}
				<LateNote note={late.note} />
			</div>
		);
	}
	if (row?.late_compensation_type === "pending_overtime") {
		const hours = row.late_compensation_hours != null ? Number(row.late_compensation_hours) : (row.late_minutes ? Math.round((Number(row.late_minutes) / 60) * 100) / 100 : 0);
		return (
			<div className="max-w-xs space-y-1">
				<p className="text-xs font-semibold text-slate-700">{late.category}</p>
				<span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-300 px-2 py-0.5 text-[11px] font-bold text-amber-800">
					<HiOutlineExclamationTriangle className="h-3 w-3 shrink-0 text-amber-600" />
					Perlu Potong Saldo Lembur ({hoursToHM(hours)})
				</span>
				{late.duration && (
					<p className="text-[11px] text-slate-400">
						Durasi Telat: {late.duration} ({row.late_minutes}m)
					</p>
				)}
				{late.reason && (
					<p className="line-clamp-1 text-[10px] text-slate-400" title={late.reason}>
						{late.reason}
					</p>
				)}
				<LateNote note={late.note} />
			</div>
		);
	}
	if (late.category === "-") {
		return <span className="text-xs text-slate-300">-</span>;
	}
	return (
		<div className="max-w-xs space-y-0.5">
			<p className="text-xs font-semibold text-slate-700">{late.category}</p>
			{late.duration && <p className="text-[11px] text-slate-500">{late.duration}</p>}
			{late.reason ? (
				<p className="line-clamp-2 text-[11px] text-slate-600" title={late.reason}>
					{late.reason}
				</p>
			) : (
				<p className="text-[11px] text-slate-400">-</p>
			)}
			<LateNote note={late.note} />
		</div>
	);
}

function generatePages(current, total) {
	if (total <= 1) return [];
	if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
	if (current <= 4) return [1, 2, 3, 4, 5, "...", total];
	if (current >= total - 3) return [1, "...", total - 4, total - 3, total - 2, total - 1, total];
	return [1, "...", current - 1, current, current + 1, "...", total];
}

function getDefaultCutoffSelection(now = new Date(), cutoffStartDay = 26) {
	const startDay = clamp(Number(cutoffStartDay) || 26, 2, 28);
	const endDay = startDay - 1;

	let cutoffMonth = now.getMonth() + 1;
	let cutoffYear = now.getFullYear();

	if (now.getDate() > endDay) {
		cutoffMonth += 1;
		if (cutoffMonth > 12) {
			cutoffMonth = 1;
			cutoffYear += 1;
		}
	}

	const start = new Date(cutoffYear, cutoffMonth - 2, startDay);
	const end = new Date(cutoffYear, cutoffMonth - 1, endDay);

	return {
		cutoffMonth,
		cutoffYear,
		cutoffStartDay: startDay,
		startDate: toDateInput(start),
		endDate: toDateInput(end),
	};
}

function toneClass(tone) {
	if (tone === "emerald") return "bg-emerald-50 border-emerald-100 text-emerald-700";
	if (tone === "amber") return "bg-amber-50 border-amber-100 text-amber-700";
	if (tone === "rose") return "bg-rose-50 border-rose-100 text-rose-700";
	return "bg-blue-50 border-blue-100 text-blue-700";
}

function resolvePhotoUrl(url) {
	if (!url) return null;
	if (/^https?:\/\//i.test(url)) return url;
	return `${BASE_URL}${url.startsWith("/") ? url : `/${url}`}`;
}

// Telat >= 60 menit (dari jam masuk) setara 1 jam setelah jam masuk; di bawah itu tidak bisa dipotong lembur/RO.
const LATE_COMPENSATE_MIN_MINUTES = 60;

const PERIOD_MONTHS = [
	{ value: 1, label: "Januari" },
	{ value: 2, label: "Februari" },
	{ value: 3, label: "Maret" },
	{ value: 4, label: "April" },
	{ value: 5, label: "Mei" },
	{ value: 6, label: "Juni" },
	{ value: 7, label: "Juli" },
	{ value: 8, label: "Agustus" },
	{ value: 9, label: "September" },
	{ value: 10, label: "Oktober" },
	{ value: 11, label: "November" },
	{ value: 12, label: "Desember" },
];

function StatCard({ title, value, subtitle, tone = "blue", Icon }) {
	return (
		<div className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm sm:p-5">
			<div className="flex items-start justify-between gap-3">
				<div>
					<p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{title}</p>
					<p className="mt-2 text-2xl font-bold text-slate-800">{value}</p>
					<p className="mt-1 text-xs text-slate-500">{subtitle}</p>
				</div>
				<div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border", toneClass(tone))}>
					{Icon ? <Icon className="h-5 w-5" /> : null}
				</div>
			</div>
		</div>
	);
}

function StatusBadge({ label }) {
	const map = {
		Lengkap: { cls: "bg-emerald-50 text-emerald-700 border-emerald-200", Icon: HiOutlineCheckCircle },
		"Belum check-out": { cls: "bg-amber-50 text-amber-700 border-amber-200", Icon: HiOutlineClock },
		"Belum check-in": { cls: "bg-rose-50 text-rose-700 border-rose-200", Icon: HiOutlineExclamationTriangle },
		"Foto belum lengkap": { cls: "bg-orange-50 text-orange-700 border-orange-200", Icon: HiOutlinePhoto },
	};
	const { cls, Icon: BadgeIcon } = map[label] ?? { cls: "bg-slate-50 text-slate-600 border-slate-200", Icon: null };

	return (
		<span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap", cls)}>
			{BadgeIcon && <BadgeIcon className="h-3.5 w-3.5 shrink-0" />}
			{label ?? "-"}
		</span>
	);
}

function SortTh({ col, label, sort, onSort, className = "" }) {
	const active = sort.col === col;
	return (
		<th
			className={cn(
				"px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider cursor-pointer select-none whitespace-nowrap transition-colors hover:bg-slate-100",
				active ? "text-blue-600 bg-blue-50/60" : "text-slate-500",
				className,
			)}
			onClick={() => onSort(col)}
		>
			<div className="flex items-center gap-1">
				{label}
				{active ? (
					sort.dir === "asc" ? <HiOutlineChevronUp className="h-3.5 w-3.5" /> : <HiOutlineChevronDown className="h-3.5 w-3.5" />
				) : (
					<HiOutlineChevronUp className="h-3.5 w-3.5 opacity-30" />
				)}
			</div>
		</th>
	);
}

function SkeletonRow({ cols = 10 }) {
	return (
		<tr className="animate-pulse border-t border-slate-100">
			{Array.from({ length: cols }).map((_, i) => (
				<td key={i} className="px-4 py-4">
					<div className={cn("h-3.5 rounded-md bg-slate-200", i <= 1 ? "w-24" : "w-14")} />
				</td>
			))}
		</tr>
	);
}

function PhotoThumb({ url, label, onOpen, className = "h-10 w-10" }) {
	return (
		<button
			type="button"
			onClick={() => onOpen(url, label)}
			className="group relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100 transition hover:border-blue-300"
			title={`Lihat ${label}`}
		>
			<img
				src={url}
				alt={label}
				loading="lazy"
				className={cn("object-cover transition-transform duration-200 group-hover:scale-[1.04]", className)}
			/>
		</button>
	);
}

function PhotoViewerModal({ item, onClose }) {
	if (!item) return null;

	return (
		<div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onClick={onClose}>
			<div className="relative inline-flex max-w-[94vw]" onClick={(e) => e.stopPropagation()}>
				<button
					type="button"
					onClick={onClose}
					className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-slate-600 shadow-md transition hover:bg-white hover:text-slate-800"
					aria-label="Tutup preview foto"
				>
					<HiOutlineXMark className="h-5 w-5" />
				</button>
				<img src={item.url} alt={item.label} className="max-h-[84vh] w-auto max-w-[94vw] rounded-2xl object-contain shadow-2xl" />
			</div>
		</div>
	);
}

function PaginationBar({ pagination, onPage, onLimitChange, loading }) {
	const { page, totalPages, total, limit } = pagination;
	const from = total === 0 ? 0 : (page - 1) * limit + 1;
	const to = Math.min(page * limit, total);
	const pages = generatePages(page, totalPages);

	return (
		<div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
			<div className="flex flex-wrap items-center gap-3 text-sm">
				<span className="text-slate-500">
					{total > 0 ? (
						<>
							Menampilkan <strong className="text-slate-700">{from}-{to}</strong> dari{" "}
							<strong className="text-slate-700">{total.toLocaleString("id-ID")}</strong> data
						</>
					) : (
						"Tidak ada data"
					)}
				</span>
				<label className="flex items-center gap-1.5 text-xs text-slate-400">
					Tampil:
					<select
						value={limit}
						onChange={(e) => onLimitChange(Number(e.target.value))}
						disabled={loading}
						className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-600 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-500/30 disabled:opacity-60"
					>
						<option value={25}>25</option>
						<option value={50}>50</option>
						<option value={100}>100</option>
					</select>
				</label>
			</div>

			<div className="flex items-center gap-1">
				<button
					type="button"
					onClick={() => onPage(1)}
					disabled={page <= 1 || loading}
					className="flex h-7 min-w-[28px] items-center justify-center rounded-md border border-slate-200 bg-white px-2 text-xs font-bold text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
				>
					{"<<"}
				</button>
				<button
					type="button"
					onClick={() => onPage(page - 1)}
					disabled={page <= 1 || loading}
					className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
				>
					<HiOutlineChevronLeft className="h-3.5 w-3.5" />
				</button>

				{pages.map((p, i) =>
					p === "..." ? (
						<span key={`el-${i}`} className="flex h-7 w-6 items-center justify-center text-xs text-slate-400">
							...
						</span>
					) : (
						<button
							key={p}
							type="button"
							onClick={() => onPage(p)}
							disabled={loading}
							className={cn(
								"flex h-7 min-w-[28px] items-center justify-center rounded-md border px-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed",
								p === page
									? "border-blue-500 bg-blue-600 text-white shadow-sm"
									: "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
							)}
						>
							{p}
						</button>
					),
				)}

				<button
					type="button"
					onClick={() => onPage(page + 1)}
					disabled={page >= totalPages || loading}
					className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
				>
					<HiOutlineChevronRight className="h-3.5 w-3.5" />
				</button>
				<button
					type="button"
					onClick={() => onPage(totalPages)}
					disabled={page >= totalPages || loading}
					className="flex h-7 min-w-[28px] items-center justify-center rounded-md border border-slate-200 bg-white px-2 text-xs font-bold text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
				>
					{">>"}
				</button>
			</div>
		</div>
	);
}

export default function ReportAbsensiAlora() {
	const todayStr = useMemo(() => toDateInput(new Date()), []);
	const defaultCutoff = useMemo(() => getDefaultCutoffSelection(new Date(), 26), []);
	const cutoffStartDay = 26;

	const [periodMode, setPeriodMode] = useState("cutoff");
	const [cutoffMonth, setCutoffMonth] = useState(defaultCutoff.cutoffMonth);
	const [cutoffYear, setCutoffYear] = useState(defaultCutoff.cutoffYear);
	const [customStartDate, setCustomStartDate] = useState(defaultCutoff.startDate);
	const [customEndDate, setCustomEndDate] = useState(defaultCutoff.endDate);

	const [filters, setFilters] = useState({ onlyIncomplete: false });
	const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([]);
	const [employeeOptions, setEmployeeOptions] = useState([]);
	const [employeeDropdownOpen, setEmployeeDropdownOpen] = useState(false);
	const [employeeOptionSearch, setEmployeeOptionSearch] = useState("");
	const employeeDropdownRef = useRef(null);
	const fetchInFlightRef = useRef(false);

	const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1, limit: 50 });
	const [summary, setSummary] = useState(null);
	const [employeeSummary, setEmployeeSummary] = useState([]);
	const [records, setRecords] = useState([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");
	const [photoViewer, setPhotoViewer] = useState(null);
	const [statusFilter, setStatusFilter] = useState("");
	const [finalStatusFilter, setFinalStatusFilter] = useState("");
	const [sort, setSort] = useState({ col: "check_in_time", dir: "desc" });
	const [exporting, setExporting] = useState(false);
	const [exportingMulti, setExportingMulti] = useState(false);
	const [addModalOpen, setAddModalOpen] = useState(false);
	const [editModalItem, setEditModalItem] = useState(null);
	const [deleteModalItem, setDeleteModalItem] = useState(null);
	const [compensateModalItem, setCompensateModalItem] = useState(null);

	const currentUser = useMemo(() => {
		try {
			return JSON.parse(localStorage.getItem("user") || "null");
		} catch {
			return null;
		}
	}, []);

	const isHrd = useMemo(() => {
		if (!currentUser) return false;
		const role = String(currentUser.role || "").toLowerCase();
		if (["admin", "superadmin"].includes(role)) return true;
		const emp = currentUser.employee;
		if (!emp) return false;
		const posId = Number(emp.position_id);
		const deptId = Number(emp.department_id);
		const deptName = String(emp.department_name || "").toLowerCase();
		return (
			[1, 8, 17, 18, 19].includes(posId) ||
			deptId === 1 ||
			deptName.includes("hr") ||
			deptName.includes("human resource")
		);
	}, [currentUser]);

	const yearOptions = useMemo(() => {
		const base = new Date().getFullYear();
		return Array.from({ length: 7 }, (_, idx) => base - 3 + idx);
	}, []);

	const activePeriod = useMemo(() => {
		if (periodMode === "today") {
			return { startDate: todayStr, endDate: todayStr };
		}
		if (periodMode === "custom") {
			return { startDate: customStartDate || todayStr, endDate: customEndDate || customStartDate || todayStr };
		}
		const startDay = clamp(Number(cutoffStartDay) || 26, 2, 28);
		const endDay = startDay - 1;
		const start = new Date(cutoffYear, cutoffMonth - 2, startDay);
		const end = new Date(cutoffYear, cutoffMonth - 1, endDay);
		return { startDate: toDateInput(start), endDate: toDateInput(end) };
	}, [periodMode, todayStr, customStartDate, customEndDate, cutoffMonth, cutoffYear]);

	const activePeriodLabel = useMemo(() => {
		if (periodMode === "today") return `Hari ini (${formatDateOnly(todayStr)})`;
		if (periodMode === "custom") return `Custom ${formatDateOnly(activePeriod.startDate)} - ${formatDateOnly(activePeriod.endDate)}`;
		const monthLabel = PERIOD_MONTHS.find((m) => m.value === cutoffMonth)?.label || `Bulan ${cutoffMonth}`;
		return `Cutoff ${monthLabel} ${cutoffYear} (${formatDateOnly(activePeriod.startDate)} - ${formatDateOnly(activePeriod.endDate)})`;
	}, [periodMode, todayStr, activePeriod.startDate, activePeriod.endDate, cutoffMonth, cutoffYear]);

	useEffect(() => {
		document.title = "Report Absensi Alora | Alora Group Indonesia";
	}, []);

	useEffect(() => {
		if (!employeeDropdownOpen) return;
		const onPointerDown = (event) => {
			if (!employeeDropdownRef.current) return;
			if (!employeeDropdownRef.current.contains(event.target)) {
				setEmployeeDropdownOpen(false);
			}
		};
		window.addEventListener("mousedown", onPointerDown);
		window.addEventListener("touchstart", onPointerDown);
		return () => {
			window.removeEventListener("mousedown", onPointerDown);
			window.removeEventListener("touchstart", onPointerDown);
		};
	}, [employeeDropdownOpen]);

	const fetchAbsensi = useCallback(
		async ({ silent = false } = {}) => {
			if (fetchInFlightRef.current) return;

			if (!activePeriod.startDate || !activePeriod.endDate) {
				setError("Periode belum valid");
				setSummary(null);
				setEmployeeSummary([]);
				setRecords([]);
				return;
			}

			if (activePeriod.endDate < activePeriod.startDate) {
				setError("Tanggal akhir tidak boleh lebih kecil dari tanggal awal");
				setSummary(null);
				setEmployeeSummary([]);
				setRecords([]);
				return;
			}

			try {
				fetchInFlightRef.current = true;
				if (!silent) {
					setLoading(true);
					setError("");
				}

				const qs = new URLSearchParams();
				qs.set("startDate", activePeriod.startDate);
				qs.set("endDate", activePeriod.endDate);
				qs.set("page", String(pagination.page));
				qs.set("limit", String(pagination.limit));
				if (selectedEmployeeIds.length > 0) qs.set("employeeIds", selectedEmployeeIds.join(","));
				if (filters.onlyIncomplete) qs.set("onlyIncomplete", "1");
				if (statusFilter) qs.set("status", statusFilter);

				const response = await api(`/alora/attendance?${qs.toString()}`);

				setSummary(response.summary ?? null);
				setEmployeeSummary(response.employeeSummary ?? []);
				setRecords(response.records ?? []);
				setEmployeeOptions(Array.isArray(response.employeeOptions) ? response.employeeOptions : []);
				setPagination((prev) => ({
					...prev,
					total: response.pagination?.total ?? 0,
					totalPages: response.pagination?.totalPages ?? 1,
				}));
			} catch (err) {
				if (!silent) {
					setError(err.message || "Gagal mengambil report absensi Alora");
					setSummary(null);
					setEmployeeSummary([]);
					setRecords([]);
				}
			} finally {
				fetchInFlightRef.current = false;
				if (!silent) setLoading(false);
			}
		},
		[
			activePeriod.startDate,
			activePeriod.endDate,
			filters.onlyIncomplete,
			selectedEmployeeIds,
			statusFilter,
			pagination.page,
			pagination.limit,
		],
	);

	useEffect(() => {
		fetchAbsensi();
	}, [fetchAbsensi]);

	const clearLateFlag = async (row) => {
		if (!window.confirm('Hapus tanda "Perlu Potong Saldo Lembur" pada absensi ini? Menit telat dan data lain tidak berubah.')) return;
		try {
			await api(`/alora/attendance/${row.attendance_id}/clear-late-flag`, { method: "POST" });
			fetchAbsensi({ silent: true });
		} catch (err) {
			setError(err.message || "Gagal menghapus tanda");
		}
	};

	useEffect(() => {
		if (!photoViewer) return;
		const onKeyDown = (e) => {
			if (e.key === "Escape") setPhotoViewer(null);
		};
		const prevOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		window.addEventListener("keydown", onKeyDown);
		return () => {
			document.body.style.overflow = prevOverflow;
			window.removeEventListener("keydown", onKeyDown);
		};
	}, [photoViewer]);

	const displayedRecords = useMemo(() => {
		let result = records;
		if (finalStatusFilter) {
			result = result.filter((r) => String(r.final_status_code || "") === finalStatusFilter);
		}
		if (!sort.col) return result;
		const dir = sort.dir === "asc" ? 1 : -1;
		return [...result].sort((a, b) => {
			if (sort.col === "employee_name") return String(a.employee_name || "").localeCompare(String(b.employee_name || "")) * dir;
			if (sort.col === "final_status") return String(a.final_status || "").localeCompare(String(b.final_status || "")) * dir;
			if (sort.col === "status_label") return String(a.status_label || "").localeCompare(String(b.status_label || "")) * dir;
			if (["work_date", "check_in_time", "check_out_time"].includes(sort.col)) {
				const ta = a[sort.col] ? new Date(a[sort.col]).getTime() : 0;
				const tb = b[sort.col] ? new Date(b[sort.col]).getTime() : 0;
				return (ta - tb) * dir;
			}
			return String(a[sort.col] ?? "").localeCompare(String(b[sort.col] ?? "")) * dir;
		});
	}, [records, sort, finalStatusFilter]);

	const statusOptions = useMemo(
		() => ["Belum check-in", "Belum check-out", "Foto belum lengkap", "Lengkap"],
		[],
	);
	const selectedEmployeeSet = useMemo(() => new Set(selectedEmployeeIds), [selectedEmployeeIds]);
	const filteredEmployeeOptions = useMemo(() => {
		const keyword = employeeOptionSearch.trim().toLowerCase();
		if (!keyword) return employeeOptions;
		return employeeOptions.filter((item) => {
			const name = String(item.employee_name || "").toLowerCase();
			const code = String(item.employee_code || "").toLowerCase();
			const id = String(item.employee_id || "").toLowerCase();
			return name.includes(keyword) || code.includes(keyword) || id.includes(keyword);
		});
	}, [employeeOptions, employeeOptionSearch]);

	const selectedEmployeeText = useMemo(() => {
		if (selectedEmployeeIds.length === 0) return "Semua karyawan";
		const selectedNameMap = new Map(
			employeeOptions.map((item) => [Number(item.employee_id), item.employee_name || `ID ${item.employee_id}`]),
		);
		const names = selectedEmployeeIds
			.slice(0, 2)
			.map((id) => selectedNameMap.get(Number(id)) || `ID ${id}`)
			.filter(Boolean);
		if (selectedEmployeeIds.length <= 2) return names.join(", ");
		return `${names.join(", ")} +${selectedEmployeeIds.length - 2} lainnya`;
	}, [selectedEmployeeIds, employeeOptions]);

	const allFilteredSelected =
		filteredEmployeeOptions.length > 0 &&
		filteredEmployeeOptions.every((item) => selectedEmployeeSet.has(Number(item.employee_id)));

	const resetFilters = () => {
		const resetCutoff = getDefaultCutoffSelection(new Date(), 26);
		setPeriodMode("cutoff");
		setCutoffMonth(resetCutoff.cutoffMonth);
		setCutoffYear(resetCutoff.cutoffYear);
		setCustomStartDate(resetCutoff.startDate);
		setCustomEndDate(resetCutoff.endDate);
		setFilters({ onlyIncomplete: false });
		setSelectedEmployeeIds([]);
		setEmployeeOptionSearch("");
		setEmployeeDropdownOpen(false);
		setPagination((prev) => ({ ...prev, page: 1 }));
		setStatusFilter("");
		setSort({ col: "check_in_time", dir: "desc" });
		setError("");
	};

	const toggleEmployeeSelection = (employeeId) => {
		setSelectedEmployeeIds((prev) => {
			const id = Number(employeeId);
			if (prev.includes(id)) return prev.filter((item) => item !== id);
			return [...prev, id];
		});
		setPagination((prev) => ({ ...prev, page: 1 }));
	};

	const toggleAllFilteredEmployees = () => {
		const ids = filteredEmployeeOptions.map((item) => Number(item.employee_id));
		setSelectedEmployeeIds((prev) => {
			if (allFilteredSelected) return prev.filter((id) => !ids.includes(id));
			return [...new Set([...prev, ...ids])];
		});
		setPagination((prev) => ({ ...prev, page: 1 }));
	};

	const handleSort = (col) =>
		setSort((prev) => (prev.col === col ? { col, dir: prev.dir === "asc" ? "desc" : "asc" } : { col, dir: "asc" }));

	const handlePage = (p) =>
		setPagination((prev) => ({ ...prev, page: Math.max(1, Math.min(p, prev.totalPages)) }));

	const handleLimitChange = (newLimit) => setPagination((prev) => ({ ...prev, limit: newLimit, page: 1 }));

	const handleExport = async () => {
		try {
			setExporting(true);
			const qs = new URLSearchParams();
			qs.set("startDate", activePeriod.startDate);
			qs.set("endDate", activePeriod.endDate);
			qs.set("page", "1");
			qs.set("limit", "99999");
			qs.set("includeExport", "1");
			if (selectedEmployeeIds.length > 0) qs.set("employeeIds", selectedEmployeeIds.join(","));
			if (filters.onlyIncomplete) qs.set("onlyIncomplete", "1");
			if (statusFilter) qs.set("status", statusFilter);

			const response = await api(`/alora/attendance?${qs.toString()}`);
			const allRecords = response.records || [];
			const selectedNames = selectedEmployeeIds.map((id) => {
				const opt = employeeOptions.find((o) => Number(o.employee_id) === id);
				return opt?.employee_name || `ID ${id}`;
			});

			exportReportAbsensiAloraExcel({
				records: allRecords,
				lemburSummary: response.lemburSummary || [],
				leavesIzinCuti: response.leavesIzinCuti || [],
				leavesSakit: response.leavesSakit || [],
				periodLabel: activePeriodLabel,
				activePeriod,
				filters: {
					onlyIncomplete: filters.onlyIncomplete,
					selectedEmployeeNames: selectedNames,
					statusFilter,
				},
			});
		} catch (err) {
			console.error("Gagal mendownload excel:", err);
			alert(`Gagal mengunduh data excel: ${err.message}`);
		} finally {
			setExporting(false);
		}
	};

	const handleExportMultiSheet = async () => {
		try {
			setExportingMulti(true);
			const qs = new URLSearchParams();
			qs.set("startDate", activePeriod.startDate);
			qs.set("endDate", activePeriod.endDate);
			qs.set("page", "1");
			qs.set("limit", "99999");
			qs.set("includeExport", "1");
			if (selectedEmployeeIds.length > 0) qs.set("employeeIds", selectedEmployeeIds.join(","));
			if (filters.onlyIncomplete) qs.set("onlyIncomplete", "1");
			if (statusFilter) qs.set("status", statusFilter);

			const response = await api(`/alora/attendance?${qs.toString()}`);
			const allRecords = response.records || [];

			exportReportAbsensiMultiSheetExcel({
				records: allRecords,
				lemburSummary: response.lemburSummary || [],
				employeeSummary: response.employeeSummary || employeeSummary || [],
				periodLabel: activePeriodLabel,
				activePeriod,
				filters: {
					onlyIncomplete: filters.onlyIncomplete,
					statusFilter,
				},
			});
		} catch (err) {
			console.error("Gagal mendownload excel detail per karyawan:", err);
			alert(`Gagal mengunduh data excel multi-sheet: ${err.message}`);
		} finally {
			setExportingMulti(false);
		}
	};

	return (
		<main className="min-h-screen bg-indigo-50 py-6 sm:py-10">
			<div className="mx-auto max-w-screen-2xl space-y-6 px-4 sm:px-6 lg:px-8">
				<section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-blue-900 via-indigo-800 to-cyan-700 p-5 shadow-sm sm:p-6">
					<div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
					<div className="absolute -left-20 bottom-0 h-56 w-56 rounded-full bg-cyan-300/10 blur-3xl" />
					<div className="relative max-w-3xl">
						<p className="text-xs font-bold uppercase tracking-wider text-white/70">Master Karyawan</p>
						<h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">Report Absensi Alora</h1>
						<p className="mt-2 text-sm text-white/80 sm:text-base">
							Pantau absensi karyawan Alora mobile per periode cutoff, tanpa konsep shift.
						</p>
						<div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">
							<HiOutlineCalendarDays className="h-4 w-4" />
							{activePeriodLabel}
						</div>
					</div>
				</section>

				{error && (
					<div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
				)}

				<section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
					<div className="mb-4 flex items-center gap-2">
						<div className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
							<HiOutlineAdjustmentsHorizontal className="h-4 w-4" />
						</div>
						<div>
							<h2 className="text-base font-bold text-slate-800">Filter Periode & Data</h2>
							<p className="text-xs text-slate-500">Filter diterapkan otomatis saat pilihan diubah.</p>
						</div>
					</div>

					<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<label className="text-sm text-slate-600">
							<span className="mb-1 block text-xs font-semibold text-slate-500">Mode Periode</span>
							<select
								value={periodMode}
								onChange={(e) => {
									setPeriodMode(e.target.value);
									setPagination((prev) => ({ ...prev, page: 1 }));
								}}
								className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
							>
								<option value="cutoff">Periode Cutoff</option>
								<option value="today">Hari Ini</option>
								<option value="custom">Custom Tanggal</option>
							</select>
						</label>

						<div className="text-sm text-slate-600">
							<span className="mb-1 block text-xs font-semibold text-slate-500">Cari Karyawan</span>
							<div className="relative" ref={employeeDropdownRef}>
								<button
									type="button"
									onClick={() => setEmployeeDropdownOpen((prev) => !prev)}
									className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-sm text-slate-700 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
								>
									<span className="truncate">{selectedEmployeeText}</span>
									<HiOutlineChevronDown
										className={cn("h-4 w-4 shrink-0 text-slate-400 transition-transform", employeeDropdownOpen ? "rotate-180" : "")}
									/>
								</button>

								{employeeDropdownOpen && (
									<div className="absolute z-30 mt-2 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
										<div className="border-b border-slate-100 p-2">
											<div className="relative">
												<HiOutlineMagnifyingGlass className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
												<input
													type="text"
													value={employeeOptionSearch}
													onChange={(e) => setEmployeeOptionSearch(e.target.value)}
													placeholder="Cari nama, kode, employee id"
													className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-2 text-xs text-slate-700 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
												/>
											</div>
										</div>
										<div className="max-h-56 overflow-auto p-2">
											{filteredEmployeeOptions.length === 0 ? (
												<p className="px-2 py-4 text-center text-xs text-slate-400">Karyawan tidak ditemukan</p>
											) : (
												<div className="space-y-1">
													{filteredEmployeeOptions.map((item) => {
														const id = Number(item.employee_id);
														const checked = selectedEmployeeSet.has(id);
														return (
															<label
																key={id}
																className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-slate-50"
															>
																<input
																	type="checkbox"
																	checked={checked}
																	onChange={() => toggleEmployeeSelection(id)}
																	className="mt-0.5 h-4 w-4 rounded border-slate-300"
																/>
																<span className="min-w-0">
																	<span className="block truncate font-medium text-slate-700">{item.employee_name || `ID ${id}`}</span>
																	<span className="block truncate text-[11px] text-slate-400">
																		{item.employee_code || "Belum ada NIK"}
																	</span>
																</span>
															</label>
														);
													})}
												</div>
											)}
										</div>
										<div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 p-2">
											<button
												type="button"
												onClick={toggleAllFilteredEmployees}
												className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
											>
												{allFilteredSelected ? "Batal pilih semua" : "Pilih semua hasil"}
											</button>
											<button
												type="button"
												onClick={() => setEmployeeDropdownOpen(false)}
												className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
											>
												Tutup
											</button>
										</div>
									</div>
								)}
							</div>
						</div>
					</div>

					{periodMode === "cutoff" && (
						<div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
							<label className="text-sm text-slate-600">
								<span className="mb-1 block text-xs font-semibold text-slate-500">Bulan Periode Cutoff</span>
								<select
									value={cutoffMonth}
									onChange={(e) => {
										setCutoffMonth(Number(e.target.value));
										setPagination((prev) => ({ ...prev, page: 1 }));
									}}
									className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
								>
									{PERIOD_MONTHS.map((month) => (
										<option key={month.value} value={month.value}>
											{month.label}
										</option>
									))}
								</select>
							</label>
							<label className="text-sm text-slate-600">
								<span className="mb-1 block text-xs font-semibold text-slate-500">Tahun</span>
								<select
									value={cutoffYear}
									onChange={(e) => {
										setCutoffYear(Number(e.target.value));
										setPagination((prev) => ({ ...prev, page: 1 }));
									}}
									className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
								>
									{yearOptions.map((year) => (
										<option key={year} value={year}>
											{year}
										</option>
									))}
								</select>
							</label>
						</div>
					)}

					{periodMode === "custom" && (
						<div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
							<label className="text-sm text-slate-600">
								<span className="mb-1 block text-xs font-semibold text-slate-500">Tanggal Mulai</span>
								<input
									type="date"
									value={customStartDate}
									onChange={(e) => {
										setCustomStartDate(e.target.value);
										setPagination((prev) => ({ ...prev, page: 1 }));
									}}
									className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
								/>
							</label>
							<label className="text-sm text-slate-600">
								<span className="mb-1 block text-xs font-semibold text-slate-500">Tanggal Akhir</span>
								<input
									type="date"
									value={customEndDate}
									onChange={(e) => {
										setCustomEndDate(e.target.value);
										setPagination((prev) => ({ ...prev, page: 1 }));
									}}
									className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
								/>
							</label>
						</div>
					)}

					<div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
						<label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
							<input
								type="checkbox"
								checked={filters.onlyIncomplete}
								onChange={(e) => {
									setFilters((prev) => ({ ...prev, onlyIncomplete: e.target.checked }));
									setPagination((prev) => ({ ...prev, page: 1 }));
								}}
								className="h-4 w-4"
							/>
							Hanya data belum lengkap
						</label>
						<button
							type="button"
							onClick={resetFilters}
							className="self-end rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
						>
							Reset
						</button>
					</div>

					<div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
						Periode aktif: <strong>{formatDateOnly(activePeriod.startDate)}</strong> sampai{" "}
						<strong>{formatDateOnly(activePeriod.endDate)}</strong>
					</div>
				</section>

				<section className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
					<StatCard
						title="Total Record"
						value={summary?.totalRecords ?? 0}
						subtitle="Total record absensi pada periode aktif"
						tone="blue"
						Icon={HiOutlineDocumentCheck}
					/>
					<StatCard
						title="Lengkap"
						value={summary?.completeCount ?? 0}
						subtitle="Record dengan check-in, check-out, dan foto"
						tone="emerald"
						Icon={HiOutlineCheckCircle}
					/>
					<StatCard
						title="Belum Lengkap"
						value={summary?.incompleteCount ?? 0}
						subtitle="Record yang belum check-in/out atau foto"
						tone="rose"
						Icon={HiOutlineExclamationTriangle}
					/>
					<StatCard
						title="Sudah Check-In"
						value={summary?.checkedInCount ?? 0}
						subtitle="Total record sudah absen masuk"
						tone="amber"
						Icon={HiOutlineClock}
					/>
				</section>

				{employeeSummary.length > 0 && (
					<section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
						<div className="border-b border-slate-100 px-5 py-4">
							<h2 className="text-base font-bold text-slate-800">Ringkasan Per Karyawan</h2>
							<p className="mt-0.5 text-xs text-slate-500">Ringkasan performa kehadiran pada periode aktif.</p>
						</div>
						<div className="overflow-x-auto pb-1">
							<table className="min-w-[1400px] w-full table-fixed text-sm">
								<thead className="border-b border-slate-100 bg-slate-50">
									<tr>
										<th className="w-[15%] px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Karyawan</th>
										<th className="w-[10%] px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">NIK</th>
										<th className="w-[13%] px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Jabatan</th>
										<th className="w-[8%] px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">Total Record</th>
										<th className="w-[8%] px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">Lengkap</th>
										<th className="w-[8%] px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">Belum Lengkap</th>
										<th className="w-[10%] px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">Total Lembur</th>
										<th className="w-[9%] px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">Total RO</th>
										<th className="w-[9%] px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">Total Unpaid</th>
										<th className="w-[10%] px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">Saldo RO</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-slate-100">
									{employeeSummary.map((row) => (
										<tr key={row.employee_id} className="transition-colors hover:bg-blue-50/30">
											<td className="px-4 py-3">
												<div className="text-sm font-semibold text-slate-800">{row.employee_name}</div>
											</td>
											<td className="px-4 py-3 text-center text-sm text-slate-600">{row.employee_code || "-"}</td>
											<td className="px-4 py-3 text-sm text-slate-600">{row.jabatan || "-"}</td>
											<td className="px-4 py-3 text-center text-sm font-semibold text-slate-700">{row.record_count}</td>
											<td className="px-4 py-3 text-center text-sm font-semibold text-emerald-700">{row.complete_count}</td>
											<td className="px-4 py-3 text-center text-sm font-semibold text-rose-700">{row.incomplete_count}</td>
											<td className="px-4 py-3 text-center text-sm font-semibold text-violet-700">
												{Number(row.total_lembur_hours) > 0
													? hoursToHM(row.total_lembur_hours)
													: "—"}
											</td>
											<td className="px-4 py-3 text-center text-sm font-semibold text-sky-700">
												{Number(row.total_ro_earned_hours) > 0
													? hoursToHM(row.total_ro_earned_hours)
													: "—"}
											</td>
											<td className="px-4 py-3 text-center text-sm font-semibold text-amber-700">
												{Number(row.izin_unpaid_hours) > 0
													? hoursToHM(row.izin_unpaid_hours)
													: "—"}
											</td>
											<td className="px-4 py-3 text-center text-sm font-semibold text-sky-700">
												{hoursToHM(row.replace_off_hours || 0)}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</section>
				)}

				<section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
					<div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
						<div>
							<h2 className="text-base font-bold text-slate-800">Detail Riwayat Absensi Alora</h2>
							<p className="mt-0.5 text-xs text-slate-500">
								Lihat detail tanggal masuk, jam absen in/out, bukti foto, lokasi, dan status kelengkapan.
							</p>
						</div>
						<div className="flex flex-wrap items-center gap-2">
							<select
								value={finalStatusFilter}
								onChange={(e) => setFinalStatusFilter(e.target.value)}
								className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20"
							>
								<option value="">Semua Final Status</option>
								<option value="HADIR">Hadir</option>
								<option value="OFF">Off</option>
								<option value="CUTI">Cuti</option>
								<option value="SAKIT_SKD">Sakit (SKD)</option>
								<option value="SAKIT_NON_SKD">Sakit (Non-SKD)</option>
								<option value="WFA">WFA</option>
								<option value="EARNED_REPLACE_OFF">Earned Replace Off</option>
								<option value="REPLACE_OFF">Replace Off</option>
							</select>
							<select
								value={statusFilter}
								onChange={(e) => {
									setStatusFilter(e.target.value);
									setPagination((prev) => ({ ...prev, page: 1 }));
								}}
								className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20"
							>
								<option value="">Semua Status</option>
								{statusOptions.map((s) => (
									<option key={s} value={s}>
										{s}
									</option>
								))}
							</select>
							{statusFilter && (
								<button
									type="button"
									onClick={() => {
										setStatusFilter("");
										setPagination((prev) => ({ ...prev, page: 1 }));
									}}
									className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-50"
								>
									<HiOutlineXMark className="h-3.5 w-3.5" />
									Bersihkan
								</button>
							)}
							<button
								type="button"
								onClick={handleExport}
								disabled={exporting || exportingMulti || loading}
								className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
								title="Download Rekap Absensi & Total Lembur"
							>
								<HiOutlineArrowDownTray className="h-3.5 w-3.5" />
								{exporting ? "Mengunduh..." : "Download Excel"}
							</button>
							<button
								type="button"
								onClick={handleExportMultiSheet}
								disabled={exporting || exportingMulti || loading}
								className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-60"
								title="Download Detail Rincian Harian Per Karyawan (Multi-Sheet dengan highlight Sabtu)"
							>
								<HiOutlineArrowDownTray className="h-3.5 w-3.5" />
								{exportingMulti ? "Membuat Sheet..." : "Excel Detail Per Karyawan"}
							</button>
							{isHrd && (
								<button
									type="button"
									onClick={() => setAddModalOpen(true)}
									className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700 transition hover:bg-purple-100"
								>
									<HiOutlinePlus className="h-3.5 w-3.5" />
									Tambah Absensi
								</button>
							)}
						</div>
					</div>

					<div className="hidden overflow-x-auto md:block">
						<table className="min-w-full text-sm">
							<thead className="border-b border-slate-100 bg-slate-50">
								<tr>
									<SortTh col="work_date" label="Tanggal" sort={sort} onSort={handleSort} />
									<SortTh col="employee_name" label="Karyawan" sort={sort} onSort={handleSort} />
									<th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Jabatan</th>
									<SortTh col="check_in_time" label="Absen In" sort={sort} onSort={handleSort} />
									<th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Foto In</th>
									<SortTh col="check_out_time" label="Absen Out" sort={sort} onSort={handleSort} />
									<th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Foto Out</th>
									<th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Durasi</th>
									<th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Mode</th>
									<th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Durasi</th>
									<th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Lembur</th>
									<th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Lokasi / Koordinat</th>
									<SortTh col="status_label" label="Status Teknis" sort={sort} onSort={handleSort} />
									<SortTh col="final_status" label="Final Status" sort={sort} onSort={handleSort} />
									<th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">Approval</th>
									<th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Terlambat</th>
									{isHrd && (
										<th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
											Aksi
										</th>
									)}
								</tr>
							</thead>
							<tbody className="divide-y divide-slate-100">
								{loading && Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} cols={isHrd ? 17 : 16} />)}

								{!loading && displayedRecords.length === 0 && (
									<tr>
										<td colSpan={isHrd ? 17 : 16} className="px-4 py-14 text-center">
											<div className="flex flex-col items-center gap-2 text-slate-400">
												<HiOutlineDocumentCheck className="h-9 w-9 opacity-40" />
												<p className="text-sm">Data absensi tidak ditemukan pada filter aktif.</p>
											</div>
										</td>
									</tr>
								)}

								{!loading &&
									displayedRecords.map((row) => {
										const duration = calcDuration(row.check_in_time, row.check_out_time);
										const inPhoto = resolvePhotoUrl(row.check_in_photo_url);
										const outPhoto = resolvePhotoUrl(row.check_out_photo_url);
										return (
											<tr key={row.attendance_id} className="align-top transition-colors hover:bg-blue-50/30">
												<td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">{formatDateOnly(row.work_date)}</td>
												<td className="whitespace-nowrap px-4 py-3">
													<div className="text-xs font-bold text-slate-800">{row.employee_name}</div>
													<div className="text-[11px] text-slate-400">{row.employee_code || "-"}</div>
												</td>
												<td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">{row.jabatan || "-"}</td>
												<td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">{formatDateTime(row.check_in_time)}</td>
												<td className="whitespace-nowrap px-4 py-3">
													{inPhoto ? (
														<PhotoThumb
															url={inPhoto}
															label={`Foto absen in ${row.employee_name}`}
															onOpen={(url, label) => setPhotoViewer({ url, label })}
														/>
													) : (
														<span className="text-xs text-slate-300">-</span>
													)}
												</td>
												<td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">{formatDateTime(row.check_out_time)}</td>
												<td className="whitespace-nowrap px-4 py-3">
													{outPhoto ? (
														<PhotoThumb
															url={outPhoto}
															label={`Foto absen out ${row.employee_name}`}
															onOpen={(url, label) => setPhotoViewer({ url, label })}
														/>
													) : (
														<span className="text-xs text-slate-300">-</span>
													)}
												</td>
												<td className="whitespace-nowrap px-4 py-3">
													{duration ? (
														<span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
															<HiOutlineClock className="h-3 w-3" /> {duration}
														</span>
													) : (
														<span className="text-xs text-slate-300">-</span>
													)}
												</td>
												<td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">{row.mode_label || "Harian"}</td>
												<td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">{formatDurationHours(row)}</td>
												<td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-violet-700">{formatLemburHours(row)}</td>
												<td className="px-4 py-3 text-xs">
													<div className="flex flex-col gap-1">
														<div className="text-slate-600">{row.clock_in_location_name || "-"}</div>
														{row.clock_in_outside_note ? (
															<span className="text-[11px] text-amber-700">Catatan in: {row.clock_in_outside_note}</span>
														) : null}
														{row.clock_out_outside_note ? (
															<span className="text-[11px] text-amber-700">Catatan out: {row.clock_out_outside_note}</span>
														) : null}
														{row.location_context ? (
															<span className="text-[11px] font-semibold text-slate-500">{row.location_context}</span>
														) : null}
														{row.clock_in_latitude != null && row.clock_in_longitude != null ? (
															<a
																href={`https://www.google.com/maps?q=${row.clock_in_latitude},${row.clock_in_longitude}`}
																target="_blank"
																rel="noreferrer"
																className="inline-flex items-center gap-1 text-blue-600 hover:underline"
															>
																<HiOutlineMapPin className="h-3 w-3 shrink-0" />
																In
															</a>
														) : null}
														{row.clock_out_latitude != null && row.clock_out_longitude != null ? (
															<a
																href={`https://www.google.com/maps?q=${row.clock_out_latitude},${row.clock_out_longitude}`}
																target="_blank"
																rel="noreferrer"
																className="inline-flex items-center gap-1 text-blue-600 hover:underline"
															>
																<HiOutlineMapPin className="h-3 w-3 shrink-0" />
																Out
															</a>
														) : null}
													</div>
												</td>
												<td className="whitespace-nowrap px-4 py-3">
													<StatusBadge label={row.status_label} />
												</td>
												<td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">{row.final_status || "-"}</td>
												<td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">{formatApprovalStatus(row)}</td>
												<td className="px-4 py-3">
													<LateCell row={row} />
												</td>
												{isHrd && (
													<td className="whitespace-nowrap px-4 py-3">
														<div className="flex items-center gap-1.5">
															{row.late_compensation_type === "pending_overtime" && (
																<button
																	type="button"
																	onClick={() => clearLateFlag(row)}
																	className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
																	title='Hapus tanda "Perlu Potong Saldo Lembur"'
																>
																	<HiOutlineXMark className="h-3.5 w-3.5" />
																	Hapus Tanda
																</button>
															)}
															{row.late_minutes != null && Number(row.late_minutes) >= LATE_COMPENSATE_MIN_MINUTES && !row.is_late_waived && (
																<button
																	type="button"
																	onClick={() => setCompensateModalItem(row)}
																	className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 transition hover:bg-amber-100 hover:border-amber-300"
																	title="Tutup keterlambatan dengan saldo RO / Lembur"
																>
																	<HiOutlineClock className="h-3.5 w-3.5" />
																	Tutup Telat
																</button>
															)}
															<button
																type="button"
																onClick={() => setEditModalItem(row)}
																className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
																title="Edit jam absensi"
															>
																<HiOutlinePencilSquare className="h-3.5 w-3.5" />
																Edit
															</button>
															<button
																type="button"
																onClick={() => setDeleteModalItem(row)}
																className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
																title="Hapus record absensi"
															>
																<HiOutlineTrash className="h-3.5 w-3.5" />
																Delete
															</button>
														</div>
													</td>
												)}
											</tr>
										);
									})}
							</tbody>
						</table>
					</div>

					<div className="space-y-3 p-4 md:hidden">
						{loading && <p className="text-center text-sm text-slate-400">Memuat data...</p>}
						{!loading && displayedRecords.length === 0 && (
							<p className="py-8 text-center text-sm text-slate-400">Data absensi tidak ditemukan.</p>
						)}
						{!loading &&
							displayedRecords.map((row) => {
								const duration = calcDuration(row.check_in_time, row.check_out_time);
								const inPhoto = resolvePhotoUrl(row.check_in_photo_url);
								const outPhoto = resolvePhotoUrl(row.check_out_photo_url);
								return (
									<article key={row.attendance_id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
										<div className="flex items-start justify-between gap-3">
											<div>
												<p className="text-sm font-bold text-slate-800">{row.employee_name}</p>
												<p className="text-xs text-slate-400">{row.employee_code || "-"} · {row.jabatan || "-"}</p>
												<p className="mt-1 text-xs text-slate-500">{formatDateOnly(row.work_date)}</p>
											</div>
											<StatusBadge label={row.status_label} />
										</div>
										<div className="mt-3 grid grid-cols-2 gap-3 text-xs text-slate-600">
											<div>
												<p className="font-semibold text-slate-400">Absen In</p>
												<p>{formatDateTime(row.check_in_time)}</p>
											</div>
											<div>
												<p className="font-semibold text-slate-400">Absen Out</p>
												<p>{formatDateTime(row.check_out_time)}</p>
											</div>
											<div>
												<p className="font-semibold text-slate-400">Durasi</p>
												<p>{duration || "-"}</p>
											</div>
											<div>
												<p className="font-semibold text-slate-400">Lokasi In</p>
												<p>{row.clock_in_location_name || "-"}</p>
												{row.clock_in_outside_note ? (
													<p className="text-[11px] text-amber-700">Catatan in: {row.clock_in_outside_note}</p>
												) : null}
												{row.clock_out_outside_note ? (
													<p className="text-[11px] text-amber-700">Catatan out: {row.clock_out_outside_note}</p>
												) : null}
											</div>
											<div>
												<p className="font-semibold text-slate-400">Mode</p>
												<p>{row.mode_label || "Harian"}</p>
											</div>
											<div>
												<p className="font-semibold text-slate-400">Durasi</p>
												<p>{formatDurationHours(row)}</p>
											</div>
											<div>
												<p className="font-semibold text-slate-400">Lembur</p>
												<p className="font-semibold text-violet-700">{formatLemburHours(row)}</p>
											</div>
											<div>
												<p className="font-semibold text-slate-400">Final Status</p>
												<p>{row.final_status || "-"}</p>
											</div>
											<div>
												<p className="font-semibold text-slate-400">Approval</p>
												<p>{formatApprovalStatus(row)}</p>
											</div>
											<div>
												<p className="font-semibold text-slate-400">Terlambat</p>
												{(() => {
													const late = formatLateCell(row);
													if (row?.is_late_waived) {
														const hours = row.late_compensation_hours != null ? Number(row.late_compensation_hours) : (row.late_minutes ? Math.round((Number(row.late_minutes) / 60) * 100) / 100 : 0);
														const typeLabel = row.late_compensation_type === "replace_off" ? "RO" : "Lembur";
														return (
															<div className="space-y-0.5">
																<p className="font-semibold text-slate-700">{late.category}</p>
																<span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
																	<HiOutlineCheckCircle className="h-3 w-3 shrink-0" />
																	Jam Telat Ditutup ({hoursToHM(hours)} {typeLabel})
																</span>
																{late.duration && (
																	<p className="text-[11px] text-slate-400">Durasi Asli: {late.duration}</p>
																)}
																<LateNote note={late.note} />
															</div>
														);
													}
													if (late.category === "-") return <p>-</p>;
													return (
														<div className="space-y-0.5">
															<p className="font-semibold text-slate-700">{late.category}</p>
															{late.duration && <p className="text-slate-500">{late.duration}</p>}
															{late.reason ? (
																<p className="text-slate-500">{late.reason}</p>
															) : (
																<p className="text-slate-400">-</p>
															)}
															<LateNote note={late.note} />
														</div>
													);
												})()}
											</div>
										</div>
										<div className="mt-3 flex gap-2">
											{inPhoto ? (
												<PhotoThumb
													url={inPhoto}
													label={`Foto absen in ${row.employee_name}`}
													onOpen={(url, label) => setPhotoViewer({ url, label })}
													className="h-14 w-14"
												/>
											) : null}
											{outPhoto ? (
												<PhotoThumb
													url={outPhoto}
													label={`Foto absen out ${row.employee_name}`}
													onOpen={(url, label) => setPhotoViewer({ url, label })}
													className="h-14 w-14"
												/>
											) : null}
										</div>

										{isHrd && (
											<div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-100 pt-2.5">
												{row.late_compensation_type === "pending_overtime" && (
													<button
														type="button"
														onClick={() => clearLateFlag(row)}
														className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
													>
														<HiOutlineXMark className="h-3.5 w-3.5" />
														Hapus Tanda
													</button>
												)}
												{row.late_minutes != null && Number(row.late_minutes) >= LATE_COMPENSATE_MIN_MINUTES && !row.is_late_waived && (
													<button
														type="button"
														onClick={() => setCompensateModalItem(row)}
														className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-100 transition"
													>
														<HiOutlineClock className="h-3.5 w-3.5" />
														Tutup Telat
													</button>
												)}
												<button
													type="button"
													onClick={() => setEditModalItem(row)}
													className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
												>
													<HiOutlinePencilSquare className="h-3.5 w-3.5" />
													Edit
												</button>
												<button
													type="button"
													onClick={() => setDeleteModalItem(row)}
													className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition"
												>
													<HiOutlineTrash className="h-3.5 w-3.5" />
													Delete
												</button>
											</div>
										)}
									</article>
								);
							})}
					</div>

					<PaginationBar pagination={pagination} onPage={handlePage} onLimitChange={handleLimitChange} loading={loading} />
				</section>
			</div>

			<PhotoViewerModal item={photoViewer} onClose={() => setPhotoViewer(null)} />

			{addModalOpen && (
				<AddManualAttendanceAloraModal
					onClose={() => setAddModalOpen(false)}
					onSaved={() => {
						setAddModalOpen(false);
						fetchAbsensi({ silent: true });
					}}
				/>
			)}

			{editModalItem && (
				<EditManualAttendanceAloraModal
					item={editModalItem}
					onClose={() => setEditModalItem(null)}
					onSaved={() => {
						setEditModalItem(null);
						fetchAbsensi({ silent: true });
					}}
				/>
			)}

			{deleteModalItem && (
				<DeleteManualAttendanceAloraModal
					item={deleteModalItem}
					onClose={() => setDeleteModalItem(null)}
					onSaved={() => {
						setDeleteModalItem(null);
						fetchAbsensi({ silent: true });
					}}
				/>
			)}

			{compensateModalItem && (
				<CompensateLateAttendanceModal
					item={compensateModalItem}
					onClose={() => setCompensateModalItem(null)}
					onSaved={() => {
						setCompensateModalItem(null);
						fetchAbsensi({ silent: true });
					}}
				/>
			)}
		</main>
	);
}
