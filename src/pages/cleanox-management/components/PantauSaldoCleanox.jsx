import { useEffect, useState } from "react";
import { HiOutlineArrowDownTray, HiOutlineMagnifyingGlass } from "react-icons/hi2";
import { api } from "../../../lib/api";
import {
	exportSaldoKasbonCleanoxExcel,
	fmtDate,
	toTitleCase,
	toUsedPercent,
} from "../utils/exportKasbonCleanoxExcel";

const AMOUNT_COLUMNS = [
	{ label: "Limit", key: "limit", className: "text-slate-700" },
	{ label: "Pinjaman", key: "pinjaman", className: "text-cyan-700" },
	{ label: "Kasbon", key: "kasbon", className: "text-sky-700" },
];

const formatPercent = (row) => {
	const percent = toUsedPercent(row);
	return percent === null ? "—" : `${percent}%`;
};

function EmployeeName({ row }) {
	return (
		<>
			<p className="font-semibold text-slate-800">{toTitleCase(row.employee_name)}</p>
			{row.employee_code && <p className="text-xs text-slate-400">{row.employee_code}</p>}
			{!row.hasSalary && (
				<span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
					Gaji belum diisi
				</span>
			)}
		</>
	);
}

export default function PantauSaldoCleanox({ formatRupiah }) {
	const [result, setResult] = useState(null);
	const [error, setError] = useState("");
	const [search, setSearch] = useState("");

	useEffect(() => {
		let cancelled = false;
		api("/cleanox/kasbon/balances")
			.then((data) => {
				if (!cancelled) setResult(data);
			})
			.catch((err) => {
				if (!cancelled) setError(err.message || "Gagal memuat saldo karyawan");
			});
		return () => {
			cancelled = true;
		};
	}, []);

	const keyword = search.trim().toLowerCase();
	const rows = (result?.balances || []).filter((row) =>
		`${row.employee_name} ${row.employee_code || ""}`.toLowerCase().includes(keyword)
	);

	return (
		<section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
			<div className="space-y-3 border-b border-slate-100 p-4 sm:p-5">
				<div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
					<div>
						<h2 className="text-base font-bold text-slate-800">Pantau Saldo Karyawan</h2>
						<p className="mt-0.5 text-xs text-slate-500">
							Limit periode cutoff berjalan (tanggal 26 sampai 25). Pinjaman tanpa jadwal cicilan dihitung sisa pokoknya.
						</p>
						{result && (
							<p className="mt-0.5 text-xs text-slate-400">
								Periode: {fmtDate(result.cutoffStart)} sampai {fmtDate(result.cutoffEnd)}
							</p>
						)}
					</div>
					<button
						type="button"
						disabled={rows.length === 0}
						onClick={() =>
							exportSaldoKasbonCleanoxExcel({ rows, cutoffStart: result.cutoffStart, cutoffEnd: result.cutoffEnd })
						}
						className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
					>
						<HiOutlineArrowDownTray className="h-4 w-4" /> Export Excel
					</button>
				</div>
				<div className="relative">
					<HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
					<input
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						placeholder="Cari karyawan..."
						aria-label="Cari karyawan"
						className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-slate-400"
					/>
				</div>
			</div>

			{error && <p className="px-5 py-10 text-center text-sm text-rose-600">{error}</p>}
			{!error && !result && <p className="px-5 py-10 text-center text-sm text-slate-400">Memuat saldo...</p>}
			{result && rows.length === 0 && <p className="px-5 py-10 text-center text-sm text-slate-400">Tidak ada karyawan</p>}

			{rows.length > 0 && (
				<>
					<div className="space-y-3 p-3 md:hidden">
						{rows.map((row) => (
							<div key={row.employee_id} className="rounded-2xl border border-slate-200 p-4 text-sm">
								<EmployeeName row={row} />
								<dl className="mt-3 grid grid-cols-2 gap-2">
									{AMOUNT_COLUMNS.map((column) => (
										<div key={column.key}>
											<dt className="text-[11px] font-semibold uppercase text-slate-400">{column.label}</dt>
											<dd className={`font-bold ${column.className}`}>{formatRupiah(row[column.key])}</dd>
										</div>
									))}
									<div>
										<dt className="text-[11px] font-semibold uppercase text-slate-400">Saldo Sisa ({formatPercent(row)})</dt>
										<dd className="font-bold text-emerald-700">{formatRupiah(row.sisa)}</dd>
									</div>
								</dl>
							</div>
						))}
					</div>
					<div className="hidden overflow-x-auto md:block">
						<table className="w-full text-sm">
							<thead>
								<tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-400">
									<th className="w-14 px-4 py-3 text-center">No</th>
									<th className="px-4 py-3 text-left">Karyawan</th>
									{AMOUNT_COLUMNS.map((column) => (
										<th key={column.key} className="px-4 py-3 text-center">{column.label}</th>
									))}
									<th className="px-4 py-3 text-center">%</th>
									<th className="px-4 py-3 text-center">Saldo Sisa</th>
								</tr>
							</thead>
							<tbody>
								{rows.map((row, index) => (
									<tr key={row.employee_id} className="border-b border-slate-50">
										<td className="px-4 py-3.5 text-center text-slate-500">{index + 1}</td>
										<td className="px-4 py-3.5"><EmployeeName row={row} /></td>
										{AMOUNT_COLUMNS.map((column) => (
											<td key={column.key} className={`px-4 py-3.5 text-center font-semibold ${column.className}`}>
												{formatRupiah(row[column.key])}
											</td>
										))}
										<td className="px-4 py-3.5 text-center font-semibold text-slate-700">{formatPercent(row)}</td>
										<td className="px-4 py-3.5 text-center font-semibold text-emerald-700">{formatRupiah(row.sisa)}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</>
			)}
		</section>
	);
}
