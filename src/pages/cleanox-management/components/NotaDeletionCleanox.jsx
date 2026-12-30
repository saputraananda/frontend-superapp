import { Fragment, useCallback, useEffect, useState } from "react";
import {
	HiOutlineArrowPath,
	HiOutlineCheckCircle,
	HiOutlineClock,
	HiOutlineExclamationTriangle,
	HiOutlineMagnifyingGlass,
	HiOutlineTrash,
	HiOutlineXCircle,
	HiOutlineArchiveBoxXMark,
} from "react-icons/hi2";
import { api } from "../../../lib/api";
import ConfirmDialog from "../../../components/ConfirmDialog";
import CutoffPeriodFilter from "../../my-waschen/components/CutoffPeriodFilter";
import useCutoffPeriod from "../../my-waschen/hooks/useCutoffPeriod";
import { cn, fmtDateTime } from "../../my-waschen/components/Transaction/deleteRequestShared";
import { fmtIDR } from "../utils/dashboardFilters";

const BASE_PATH = "/cleanox/hapus-nota";
const STATUSES = [
	{ key: "all", label: "Total Pengajuan", note: "Semua penghapusan", icon: HiOutlineTrash, tone: "border-slate-200 bg-slate-50 text-[#1b3459]" },
	{ key: "Pending", label: "Menunggu", note: "Perlu keputusan", icon: HiOutlineClock, tone: "border-amber-200 bg-amber-50 text-amber-700" },
	{ key: "Approved", label: "Disetujui", note: "Nota dihapus", icon: HiOutlineCheckCircle, tone: "border-emerald-200 bg-emerald-50 text-emerald-700" },
	{ key: "Rejected", label: "Ditolak", note: "Nota tetap ada", icon: HiOutlineXCircle, tone: "border-slate-300 bg-slate-100 text-slate-600" },
	{ key: "Deleted", label: "Dihapus langsung", note: "Belum pernah dibayar", icon: HiOutlineArchiveBoxXMark, tone: "border-rose-200 bg-rose-50 text-rose-700" },
];
const SEARCH_FIELDS = ["transaction_no", "customer_name", "reason", "requested_by_name", "decided_by_name"];
const COLUMNS = ["Nota & Pengajuan", "Pelanggan", "Alasan", "Tagihan", "Status", "Aksi"];
const BUTTON_CLASS = "whitespace-nowrap rounded-xl border px-3 py-1.5 text-[11px] font-bold disabled:opacity-50";

function SnapshotList({ title, rows, render }) {
	return (
		<div>
			<p className="font-semibold text-slate-800">{title}</p>
			{rows?.length ? (
				<ul className="list-disc pl-5">
					{rows.map((row) => (
						<li key={row.id}>{render(row)}</li>
					))}
				</ul>
			) : (
				<p className="text-slate-500">Tidak ada</p>
			)}
		</div>
	);
}

function NotaSnapshot({ snapshot }) {
	return (
		<div className="mt-3 grid gap-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600 sm:grid-cols-3">
			<SnapshotList
				title="Layanan"
				rows={snapshot.items}
				render={(item) => `${item.service_name || "-"} × ${Number(item.qty || 0)}`}
			/>
			<SnapshotList
				title="Pembayaran"
				rows={snapshot.payments}
				render={(payment) =>
					`${fmtIDR(payment.amount)} • ${payment.method_name || "-"}${payment.voided_at ? " (dibatalkan)" : ""}`
				}
			/>
			<SnapshotList
				title="Worker"
				rows={snapshot.assignments}
				render={(row) => `${row.employee_name} • ${row.assignment_status}`}
			/>
		</div>
	);
}

function SummaryCard({ status, value, active, onClick }) {
	const Icon = status.icon;
	return (
		<button
			type="button"
			aria-pressed={active}
			onClick={onClick}
			className={cn(
				"flex items-center gap-3 rounded-2xl border bg-white p-3 text-left shadow-sm transition sm:p-4",
				active ? "border-[#1b3459] ring-2 ring-[#1b3459]/15" : "border-slate-200 hover:border-slate-300",
			)}
		>
			<span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", status.tone)}>
				<Icon className="h-5 w-5" />
			</span>
			<span className="min-w-0">
				<span className="block truncate text-[10px] font-bold uppercase tracking-wider text-slate-400">{status.label}</span>
				<span className="block text-xl font-bold text-slate-800">{value}</span>
				<span className="hidden truncate text-[10px] text-slate-500 sm:block">{status.note}</span>
			</span>
		</button>
	);
}

function StatusBadge({ row }) {
	const status = STATUSES.find((item) => item.key === row.status);
	const Icon = status.icon;
	return (
		<span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-bold", status.tone)}>
			<Icon className="h-3 w-3" />
			{status.label}
		</span>
	);
}

function DecisionInfo({ row }) {
	if (!row.decided_by_name) return null;
	return (
		<p className="mt-1.5 text-[10px] text-slate-500">
			{row.decided_by_name}, {fmtDateTime(row.decided_at)}
			{row.decision_note && <span className="block">Catatan: {row.decision_note}</span>}
		</p>
	);
}

function RowActions({ row, expanded, busy, onToggle, onDecide }) {
	return (
		<div className="flex flex-wrap gap-1.5">
			<button type="button" aria-expanded={expanded} onClick={() => onToggle(row.id)} className={cn(BUTTON_CLASS, "border-slate-200 text-slate-700")}>
				{expanded ? "Tutup isi" : "Lihat isi"}
			</button>
			{row.status === "Pending" && (
				<>
					<button type="button" disabled={busy} onClick={() => onDecide({ row, decision: "reject" })} className={cn(BUTTON_CLASS, "border-slate-300 text-slate-700")}>
						Tolak
					</button>
					<button type="button" disabled={busy} onClick={() => onDecide({ row, decision: "approve" })} className={cn(BUTTON_CLASS, "border-rose-600 bg-rose-600 text-white")}>
						Setujui hapus
					</button>
				</>
			)}
		</div>
	);
}

export default function NotaDeletionCleanox() {
	const cutoff = useCutoffPeriod();
	const [allPeriods, setAllPeriods] = useState(true);
	const [rows, setRows] = useState([]);
	const [search, setSearch] = useState("");
	const [statusFilter, setStatusFilter] = useState("all");
	const [snapshots, setSnapshots] = useState({});
	const [loading, setLoading] = useState(true);
	const [busy, setBusy] = useState(false);
	const [confirmation, setConfirmation] = useState(null);
	const [error, setError] = useState("");

	const load = useCallback(async () => {
		setLoading(true);
		setError("");
		try {
			const query = new URLSearchParams();
			if (!allPeriods && cutoff.dateFrom) query.set("dateFrom", cutoff.dateFrom);
			if (!allPeriods && cutoff.dateTo) query.set("dateTo", cutoff.dateTo);
			setRows((await api(`${BASE_PATH}?${query}`)).data);
		} catch (err) {
			setError(err.message);
			setRows([]);
		} finally {
			setLoading(false);
		}
	}, [allPeriods, cutoff.dateFrom, cutoff.dateTo]);

	useEffect(() => {
		load();
	}, [load]);

	const toggleSnapshot = async (id) => {
		if (snapshots[id]) {
			setSnapshots(({ [id]: _closed, ...rest }) => rest);
			return;
		}
		try {
			const { data } = await api(`${BASE_PATH}/${id}`);
			setSnapshots((current) => ({ ...current, [id]: data.snapshot }));
		} catch (err) {
			setError(err.message);
		}
	};

	const decide = async ({ row, decision }) => {
		setConfirmation(null);
		setBusy(true);
		setError("");
		try {
			await api(`${BASE_PATH}/${row.id}/decision`, { method: "POST", body: JSON.stringify({ decision }) });
			await load();
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy(false);
		}
	};

	const countOf = (key) => (key === "all" ? rows.length : rows.filter((row) => row.status === key).length);
	const keyword = search.trim().toLowerCase();
	const visibleRows = rows.filter(
		(row) =>
			(statusFilter === "all" || row.status === statusFilter) &&
			(!keyword || SEARCH_FIELDS.some((field) => String(row[field] || "").toLowerCase().includes(keyword))),
	);
	const actionProps = { busy, onToggle: toggleSnapshot, onDecide: setConfirmation };

	return (
		<div className="space-y-4 p-4">
			<h1 className="text-xl font-bold text-slate-900">Hapus Nota</h1>

			<div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
				{STATUSES.map((status) => (
					<SummaryCard
						key={status.key}
						status={status}
						value={countOf(status.key)}
						active={statusFilter === status.key}
						onClick={() => setStatusFilter(status.key)}
					/>
				))}
			</div>

			{error && <p role="alert" className="text-sm font-semibold text-rose-700">{error}</p>}

			<div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
				<div className="space-y-3 border-b border-slate-100 p-3 sm:p-4">
					<div className="flex flex-col gap-2 lg:flex-row lg:items-center">
						<div className="relative min-w-0 flex-1">
							<HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
							<input
								aria-label="Cari pengajuan hapus"
								value={search}
								onChange={(event) => setSearch(event.target.value)}
								placeholder="Cari no. nota, pelanggan, alasan, nama..."
								className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-xs outline-none focus:border-[#1b3459]"
							/>
						</div>
						<div className="flex items-center gap-2">
							<div className="flex flex-1 gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-1 lg:flex-none">
								{STATUSES.map((status) => (
									<button
										key={status.key}
										type="button"
										aria-pressed={statusFilter === status.key}
										onClick={() => setStatusFilter(status.key)}
										className={cn(
											"shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-[11px] font-bold transition",
											statusFilter === status.key ? "bg-[#1b3459] text-white shadow-sm" : "text-slate-600 hover:text-slate-900",
										)}
									>
										{status.key === "all" ? "Semua" : status.label} {countOf(status.key)}
									</button>
								))}
							</div>
							<button type="button" onClick={load} aria-label="Muat ulang" title="Muat ulang" className="shrink-0 rounded-xl border border-slate-200 p-2.5 text-slate-500 hover:bg-slate-50">
								<HiOutlineArrowPath className={cn("h-4 w-4", loading && "animate-spin")} />
							</button>
						</div>
					</div>
					<CutoffPeriodFilter
						cutoff={cutoff}
						variant="compact"
						allowAll
						showAll={allPeriods}
						onShowAllChange={setAllPeriods}
						allLabel="Semua Periode"
						showPeriodBadge={!allPeriods}
					/>
					<p className="text-[10px] text-slate-400">Periode berdasarkan tanggal pengajuan hapus.</p>
				</div>

				{loading ? (
					<p className="py-14 text-center text-xs text-slate-400">Memuat...</p>
				) : visibleRows.length === 0 ? (
					<div className="py-14 text-center text-slate-400">
						<HiOutlineExclamationTriangle className="mx-auto mb-2 h-8 w-8 text-slate-300" />
						<p className="text-xs font-semibold">Tidak ada pengajuan hapus nota</p>
					</div>
				) : (
					<>
						<div className="divide-y divide-slate-100 lg:hidden">
							{visibleRows.map((row) => (
								<div key={row.id} className="space-y-2 p-3 text-xs text-slate-700">
									<div className="flex items-start justify-between gap-2">
										<div className="min-w-0">
											<p className="truncate font-mono font-bold text-[#1b3459]">{row.transaction_no}</p>
											<p className="text-[10px] text-slate-400">{fmtDateTime(row.requested_at)} oleh {row.requested_by_name}</p>
										</div>
										<StatusBadge row={row} />
									</div>
									<p className="font-semibold text-slate-800">{row.customer_name || "-"}</p>
									<p>Total {fmtIDR(row.final_amount)} • Terbayar {fmtIDR(row.paid_amount)}</p>
									<p className="break-words">Alasan: {row.reason}</p>
									<DecisionInfo row={row} />
									<RowActions row={row} expanded={Boolean(snapshots[row.id])} {...actionProps} />
									{snapshots[row.id] && <NotaSnapshot snapshot={snapshots[row.id]} />}
								</div>
							))}
						</div>

						<div className="hidden overflow-x-auto lg:block">
							<table className="w-full text-left text-xs text-slate-700">
								<thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] uppercase tracking-wider text-slate-500">
									<tr>
										{COLUMNS.map((column) => (
											<th key={column} className="px-4 py-3 font-semibold">{column}</th>
										))}
									</tr>
								</thead>
								<tbody className="divide-y divide-slate-100">
									{visibleRows.map((row) => (
										<Fragment key={row.id}>
											<tr className="align-top hover:bg-slate-50/80">
												<td className="whitespace-nowrap px-4 py-3.5">
													<p className="font-mono font-bold text-[#1b3459]">{row.transaction_no}</p>
													<p className="mt-0.5 text-[10px] text-slate-400">Diajukan {fmtDateTime(row.requested_at)}</p>
													<p className="text-[10px] text-slate-500">oleh {row.requested_by_name}</p>
												</td>
												<td className="max-w-[14rem] break-words px-4 py-3.5 font-semibold text-slate-800">{row.customer_name || "-"}</td>
												<td className="min-w-[12rem] max-w-[20rem] whitespace-pre-line break-words px-4 py-3.5">{row.reason}</td>
												<td className="whitespace-nowrap px-4 py-3.5">
													<p className="font-bold text-slate-800">{fmtIDR(row.final_amount)}</p>
													<p className="text-[10px] text-slate-500">dibayar {fmtIDR(row.paid_amount)}</p>
												</td>
												<td className="max-w-[14rem] px-4 py-3.5">
													<StatusBadge row={row} />
													<DecisionInfo row={row} />
												</td>
												<td className="px-4 py-3.5">
													<RowActions row={row} expanded={Boolean(snapshots[row.id])} {...actionProps} />
												</td>
											</tr>
											{snapshots[row.id] && (
												<tr>
													<td colSpan={COLUMNS.length} className="px-4 pb-4">
														<NotaSnapshot snapshot={snapshots[row.id]} />
													</td>
												</tr>
											)}
										</Fragment>
									))}
								</tbody>
							</table>
						</div>
					</>
				)}
			</div>

			<ConfirmDialog
				open={Boolean(confirmation)}
				title={confirmation?.decision === "approve" ? "Setujui hapus nota?" : "Tolak penghapusan?"}
				message={
					confirmation?.decision === "approve"
						? `Nota ${confirmation.row.transaction_no} dihapus permanen dan tidak bisa dikembalikan.`
						: `Nota ${confirmation?.row.transaction_no} tetap ada.`
				}
				confirmLabel={confirmation?.decision === "approve" ? "Setujui hapus" : "Tolak"}
				variant={confirmation?.decision === "approve" ? "danger" : "warning"}
				onConfirm={() => decide(confirmation)}
				onCancel={() => setConfirmation(null)}
			/>
		</div>
	);
}
