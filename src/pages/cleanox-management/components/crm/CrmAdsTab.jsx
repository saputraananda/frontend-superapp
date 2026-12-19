import { useState } from "react";
import CrmAdPerformanceFormModal from "./CrmAdPerformanceFormModal";
import CrmPagination from "./CrmPagination";
import { usePagination } from "./usePagination";
import { adMetrics, formatRupiah, formatRupiahShort, summarize } from "../../utils/crmLeads";

const formatNumber = (value) => (value === null || value === undefined ? "–" : Math.round(value).toLocaleString("id-ID"));
const formatMoney = (value) => (value === null || value === undefined ? "–" : formatRupiah(value));
const formatRatio = (value, suffix) => (value === null ? "–" : `${value.toFixed(2).replace(".", ",")}${suffix}`);

const HEADERS = [
	["Kode", "left", "bg-[#1b3459]"],
	["Nama iklan", "left", "bg-slate-500"],
	["Spend", "right", "bg-slate-500"],
	["Impresi", "right", "bg-slate-500"],
	["Reach", "right", "bg-slate-500"],
	["Link klik", "right", "bg-slate-500"],
	["Orang", "right", "bg-[#1b3459]"],
	["Leads", "right", "bg-[#1b3459]"],
	["MQL", "right", "bg-[#1b3459]"],
	["Closing", "right", "bg-violet-600"],
	["Omzet", "right", "bg-violet-600"],
	["CPM", "right", "bg-slate-700"],
	["CTR", "right", "bg-slate-700"],
	["CPL", "right", "bg-slate-700"],
	["CPMQL", "right", "bg-slate-700"],
	["CPA", "right", "bg-slate-700"],
	["ROAS", "right", "bg-slate-700"],
	["Aksi", "left", "bg-[#1b3459]"],
];

function buildRow({ code, name, persons, performance }) {
	const summary = summarize(persons);
	const spend = performance ? performance.spend : null;
	const metrics = adMetrics({ spend, impressions: performance?.impressions ?? 0, linkClicks: performance?.link_clicks ?? 0, ...summary });
	return { code, name, summary, performance, metrics };
}

function cells(row) {
	const { summary, performance, metrics } = row;
	return [
		formatMoney(performance?.spend),
		formatNumber(performance?.impressions),
		formatNumber(performance?.reach),
		formatNumber(performance?.link_clicks),
		summary.people,
		summary.leads,
		summary.mql,
		summary.closing,
		formatRupiahShort(summary.omzet),
		formatMoney(metrics.cpm),
		metrics.ctr === null ? "–" : `${(metrics.ctr * 100).toFixed(2).replace(".", ",")}%`,
		formatMoney(metrics.cpl),
		formatMoney(metrics.cpmql),
		formatMoney(metrics.cpa),
		formatRatio(metrics.roas, "x"),
	];
}

export default function CrmAdsTab({ persons, adCodes, performances, year, month, onSaved }) {
	const [editing, setEditing] = useState(null);
	const nameByCode = new Map(adCodes.map((adCode) => [adCode.code, adCode.name]));
	const codes = [...new Set([...adCodes.filter((adCode) => adCode.is_active).map((adCode) => adCode.code), ...persons.map((person) => person.code).filter(Boolean)])];
	const performanceByCode = new Map(performances.filter((item) => item.period_year === year && item.period_month === month).map((item) => [item.ad_code, item]));

	const rows = codes.map((code) =>
		buildRow({ code, name: nameByCode.get(code) || "–", persons: persons.filter((person) => person.code === code), performance: performanceByCode.get(code) }),
	);
	const filledPerformances = rows.map((row) => row.performance).filter(Boolean);
	const totalPerformance = filledPerformances.length
		? ["spend", "impressions", "reach", "link_clicks"].reduce((total, key) => ({ ...total, [key]: filledPerformances.reduce((sum, item) => sum + Number(item[key]), 0) }), {})
		: null;
	const totalRow = buildRow({ code: "Total", name: "", persons, performance: totalPerformance });
	// Baris Total tetap menjumlah semua kode, bukan hanya halaman yang tampil.
	const pagination = usePagination(rows);

	return (
		<div className="space-y-3">
			<div className="max-h-[560px] overflow-auto rounded-2xl border border-slate-200">
				<table className="w-full min-w-[1400px] border-separate border-spacing-0 text-sm">
					<thead>
						<tr>
							{HEADERS.map(([label, align, color], index) => (
								<th
									key={label}
									scope="col"
									className={`sticky top-0 z-10 whitespace-nowrap px-3 py-3 text-[11px] font-bold uppercase tracking-wider text-white ${color} ${align === "right" ? "text-right" : "text-left"} ${index === 0 ? "left-0 z-20" : ""}`}
								>
									{label}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{pagination.pageItems.map((row) => (
							<tr key={row.code} className="group">
								<th scope="row" className="sticky left-0 border-b border-slate-100 bg-white px-3 py-3 text-left font-bold text-[#1b3459] group-hover:bg-slate-50">
									{row.code}
								</th>
								<td className="whitespace-nowrap border-b border-slate-100 bg-white px-3 py-3 text-slate-700 group-hover:bg-slate-50">{row.name}</td>
								{cells(row).map((value, index) => (
									<td key={index} className="whitespace-nowrap border-b border-slate-100 bg-white px-3 py-3 text-right tabular-nums text-slate-700 group-hover:bg-slate-50">
										{value}
									</td>
								))}
								<td className="border-b border-slate-100 bg-white px-3 py-3 group-hover:bg-slate-50">
									<button
										type="button"
										disabled={!nameByCode.has(row.code)}
										title={nameByCode.has(row.code) ? undefined : "Tambahkan kode ini di Master Kode Iklan dulu"}
										onClick={() => setEditing(row)}
										className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40"
									>
										Ubah
									</button>
								</td>
							</tr>
						))}
					</tbody>
					<tfoot>
						<tr>
							<th scope="row" className="sticky left-0 bg-sky-50 px-3 py-3 text-left font-bold">
								Total
							</th>
							<td className="bg-sky-50" />
							{cells(totalRow).map((value, index) => (
								<td key={index} className="whitespace-nowrap bg-sky-50 px-3 py-3 text-right font-bold tabular-nums">
									{value}
								</td>
							))}
							<td className="bg-sky-50" />
						</tr>
					</tfoot>
				</table>
			</div>
			<CrmPagination {...pagination} />

			<CrmAdPerformanceFormModal
				open={Boolean(editing)}
				adCode={editing?.code}
				adName={editing?.name}
				year={year}
				month={month}
				performance={editing?.performance}
				onClose={() => setEditing(null)}
				onSaved={() => {
					setEditing(null);
					onSaved();
				}}
			/>
		</div>
	);
}
