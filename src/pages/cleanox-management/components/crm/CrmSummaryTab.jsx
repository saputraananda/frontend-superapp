import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { currentCutoffPeriod } from "../../utils/cutoffPeriod";
import {
	MONTH_NAMES,
	dayIndexInPeriod,
	formatPercent,
	formatRupiahShort,
	normalizeChoice,
	periodKey,
	periodRangeLabel,
	previousPeriod,
	shortMonthName,
	summarize,
} from "../../utils/crmLeads";

const COLOR_MQL = "#257de0";
const COLOR_LEADS = "#f47230";
const COLOR_CLOSING = "#00b894";
const COLOR_NEUTRAL = "#64748b";

const CARD = "rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm";

function todayText() {
	const now = new Date();
	return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function deltaLabel(current, previous, compareLabel) {
	if (!previous) return { text: "Belum ada pembanding", tone: "text-slate-400" };
	const change = Math.round(((current - previous) / previous) * 100);
	if (change === 0) return { text: `Sama ${compareLabel}`, tone: "text-slate-500" };
	return { text: `${change > 0 ? "▲" : "▼"} ${Math.abs(change)}% ${compareLabel}`, tone: change > 0 ? "text-emerald-600" : "text-rose-500" };
}

function countBy(persons, read) {
	const counts = new Map();
	persons.forEach((person) => {
		const value = read(person);
		if (value) counts.set(value, (counts.get(value) || 0) + 1);
	});
	const entries = [...counts.entries()].sort((first, second) => second[1] - first[1]);
	const max = Math.max(1, ...entries.map(([, value]) => value));
	return entries.map(([label, value]) => ({ label, value, width: `${Math.round((value / max) * 100)}%` }));
}

function BreakdownCard({ title, note, color, items }) {
	return (
		<section className={CARD}>
			<h3 className="text-sm font-bold text-slate-800">{title}</h3>
			<p className="mb-3 text-[11px] text-slate-400">{note}</p>
			{items.length === 0 && <p className="text-xs text-slate-400">Belum ada data</p>}
			<div className="space-y-2.5">
				{items.map((item) => (
					<div key={item.label}>
						<div className="flex justify-between text-xs text-slate-600">
							<span>{item.label}</span>
							<span className="font-bold text-slate-800">{item.value}</span>
						</div>
						<div className="mt-1 h-2 rounded-full bg-slate-100">
							<div className="h-2 rounded-full" style={{ width: item.width, background: color }} />
						</div>
					</div>
				))}
			</div>
		</section>
	);
}

function SummaryTable({ headers, rows, footer }) {
	return (
		<div className="overflow-x-auto">
			<table className="w-full min-w-[640px] text-sm">
				<thead>
					<tr className="border-b border-slate-100 text-xs font-bold text-slate-500">
						{headers.map((header, index) => (
							<th key={header} scope="col" className={`pb-3 pr-4 ${index < 2 ? "text-left" : "text-right"}`}>
								{header}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{rows.map((row) => (
						<tr key={row[0]} className="border-b border-slate-50 hover:bg-slate-50/40">
							{row.map((value, index) => (
								<td key={index} className={`py-3 pr-4 ${index === 0 ? "font-semibold text-slate-800" : index < 2 ? "text-slate-500" : "text-right tabular-nums text-slate-700"}`}>
									{value}
								</td>
							))}
						</tr>
					))}
				</tbody>
				{footer && (
					<tfoot>
						<tr className="bg-sky-50 font-bold">
							{footer.map((value, index) => (
								<td key={index} className={`py-3 pr-4 ${index < 2 ? "pl-2" : "text-right tabular-nums"}`}>
									{value}
								</td>
							))}
						</tr>
					</tfoot>
				)}
			</table>
		</div>
	);
}

export default function CrmSummaryTab({ personsByPeriod, year, month, adCodeFilter, adCodes }) {
	const filterByCode = (persons) => (adCodeFilter === "all" ? persons : persons.filter((person) => person.code === adCodeFilter));
	const personsOf = (periodYear, periodMonth) => filterByCode(personsByPeriod.get(periodKey(periodYear, periodMonth)) || []);

	const current = personsOf(year, month);
	const summary = summarize(current);
	const running = currentCutoffPeriod();
	const isRunning = running.year === year && running.month === month;
	const runningDay = dayIndexInPeriod(todayText());
	const previous = previousPeriod(year, month);
	// Bulan berjalan dibandingkan dengan jumlah hari yang sama di bulan sebelumnya.
	const previousPersons = personsOf(previous.year, previous.month).filter((person) => !isRunning || person.dayIndex <= runningDay);
	const previousSummary = summarize(previousPersons);
	const compareLabel = isRunning ? `vs ${runningDay + 1} hari pertama ${MONTH_NAMES[previous.month - 1]}` : `vs ${MONTH_NAMES[previous.month - 1]}`;

	const kpis = [
		{ label: "Orang chat", key: "people", value: summary.people, note: `${summary.chats} chat · ${summary.chats - summary.people} chat ulang`, color: "#334155" },
		{ label: "Leads", key: "leads", value: summary.leads, note: `${formatPercent(summary.leads, summary.people)} belum selesai`, color: COLOR_LEADS },
		{ label: "MQL", key: "mql", value: summary.mql, note: `${formatPercent(summary.qualified, summary.people)} lolos MQL`, color: COLOR_MQL },
		{ label: "Closing", key: "closing", value: summary.closing, note: `${formatPercent(summary.closing, summary.qualified)} dari MQL`, color: COLOR_CLOSING },
		{ label: "Omzet", key: "omzet", value: formatRupiahShort(summary.omzet), note: "Dari kolom omzet (diisi CRM)", color: COLOR_CLOSING },
	];

	const months = Array.from({ length: month }, (_, index) => index + 1);
	const monthly = months.map((periodMonth) => ({ periodMonth, ...summarize(personsOf(year, periodMonth)) }));
	const chartData = monthly.map((item) => ({ name: shortMonthName(item.periodMonth), MQL: item.mql, Leads: item.leads, Omzet: item.omzet, Closing: item.closing }));
	const yearTotal = monthly.reduce((total, item) => {
		["people", "leads", "mql", "closing", "qualified", "omzet"].forEach((key) => {
			total[key] += item[key];
		});
		return total;
	}, { people: 0, leads: 0, mql: 0, closing: 0, qualified: 0, omzet: 0 });

	const nameByCode = new Map(adCodes.map((adCode) => [adCode.code, adCode.name]));
	const periodPersons = personsByPeriod.get(periodKey(year, month)) || [];
	const codes = [...new Set(periodPersons.map((person) => person.code || "–"))].sort();
	const codeRows = codes.map((code) => {
		const codeSummary = summarize(periodPersons.filter((person) => (person.code || "–") === code));
		return [code, nameByCode.get(code) || "–", codeSummary.people, codeSummary.leads, codeSummary.mql, formatPercent(codeSummary.qualified, codeSummary.people), codeSummary.closing, formatRupiahShort(codeSummary.omzet), formatPercent(codeSummary.closing, codeSummary.qualified)];
	});

	const mqlPersons = current.filter((person) => person.status === "MQL");
	const qualifiedPersons = current.filter((person) => person.status !== "Leads");
	const crmPending = mqlPersons.filter((person) => !person.primary.closing_status && !person.primary.cancel_reason).length;
	const breakdowns = [
		{ title: "Layanan", note: "MQL & Closing · isian \"Lainnya: …\" digabung", color: COLOR_MQL, items: countBy(qualifiedPersons, (person) => normalizeChoice(person.primary.service)) },
		{ title: "Area", note: "MQL & Closing · isian \"Lainnya: …\" digabung", color: COLOR_MQL, items: countBy(qualifiedPersons, (person) => normalizeChoice(person.primary.area)) },
		{ title: "Jenis tempat", note: "MQL & Closing · B2C / B2B", color: COLOR_MQL, items: countBy(qualifiedPersons, (person) => person.primary.place_type && `${person.primary.place_type} (${person.primary.segment})`) },
		{ title: "Kapan", note: "MQL & Closing · rencana pengerjaan", color: COLOR_MQL, items: countBy(qualifiedPersons, (person) => person.primary.timeline) },
		{ title: "Diteruskan ke konsultan", note: "Leads dan MQL", color: COLOR_NEUTRAL, items: countBy(current, (person) => person.primary.forward_reason) },
		{ title: "Alasan batal", note: "Diisi tim CRM", color: COLOR_NEUTRAL, items: countBy(current, (person) => person.primary.cancel_reason) },
	];

	const funnel = [
		{ label: "Orang chat", value: summary.people, rate: "", color: "#334155" },
		{ label: "Lolos MQL", value: summary.qualified, rate: formatPercent(summary.qualified, summary.people), color: COLOR_MQL },
		{ label: "Closing", value: summary.closing, rate: `${formatPercent(summary.closing, summary.qualified)} dari MQL`, color: COLOR_CLOSING },
	];

	return (
		<div className="space-y-5">
			<div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 sm:gap-4">
				{kpis.map((kpi) => {
					const delta = deltaLabel(summary[kpi.key], previousSummary[kpi.key], compareLabel);
					return (
						<div key={kpi.label} className={CARD}>
							<p className="flex items-center gap-2 text-xs font-semibold text-slate-500">
								<span className="h-2.5 w-2.5 rounded" style={{ background: kpi.color }} />
								{kpi.label}
							</p>
							<p className="mt-1 text-2xl font-extrabold text-slate-800">{kpi.value}</p>
							<p className="text-[11px] text-slate-400">{kpi.note}</p>
							<p className={`mt-1 text-[11px] font-bold ${delta.tone}`}>{delta.text}</p>
						</div>
					);
				})}
			</div>

			<div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
				<section className={`${CARD} lg:col-span-2`}>
					<h2 className="text-sm font-bold text-slate-700">Orang chat per bulan cutoff {year}</h2>
					<p className="mb-3 text-[11px] text-slate-400">Closing + MQL + Leads, satu nomor HP dihitung satu orang</p>
					<div className="h-64">
						<ResponsiveContainer width="100%" height="100%">
							<BarChart data={chartData}>
								<CartesianGrid strokeDasharray="4 10" stroke="rgba(148,163,184,0.3)" vertical={false} />
								<XAxis dataKey="name" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
								<YAxis allowDecimals={false} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} width={32} />
								<Tooltip cursor={{ fill: "rgba(148,163,184,0.12)" }} />
								<Legend wrapperStyle={{ fontSize: 12 }} />
								<Bar dataKey="Closing" stackId="people" fill={COLOR_CLOSING} />
								<Bar dataKey="MQL" stackId="people" fill={COLOR_MQL} />
								<Bar dataKey="Leads" stackId="people" fill={COLOR_LEADS} radius={[4, 4, 0, 0]} />
							</BarChart>
						</ResponsiveContainer>
					</div>
				</section>

				<section className={`${CARD} flex flex-col gap-4`}>
					<div>
						<h2 className="text-sm font-bold text-slate-700">Funnel {MONTH_NAMES[month - 1]}</h2>
						<p className="text-[11px] text-slate-400">{periodRangeLabel(year, month)}</p>
					</div>
					{funnel.map((step) => (
						<div key={step.label}>
							<div className="flex justify-between text-sm">
								<span className="font-semibold text-slate-700">{step.label}</span>
								<span>
									<b>{step.value}</b> <span className="text-xs text-slate-400">{step.rate}</span>
								</span>
							</div>
							<div className="mt-1.5 h-3 rounded-full bg-slate-100">
								<div className="h-3 rounded-full" style={{ width: `${summary.people ? Math.round((step.value / summary.people) * 100) : 0}%`, background: step.color }} />
							</div>
						</div>
					))}
					<div className="mt-auto grid grid-cols-2 gap-2">
						<div className="rounded-xl bg-slate-50 p-3">
							<p className="text-[11px] text-slate-500">Rata-rata omzet / closing</p>
							<p className="font-extrabold text-slate-800">{summary.closing ? formatRupiahShort(summary.omzet / summary.closing) : "–"}</p>
						</div>
						<div className="rounded-xl bg-slate-50 p-3">
							<p className="text-[11px] text-slate-500">MQL belum diisi CRM</p>
							<p className="font-extrabold text-slate-800">{crmPending}</p>
						</div>
					</div>
				</section>
			</div>

			<div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
				<section className={`${CARD} lg:col-span-3`}>
					<h2 className="text-sm font-bold text-slate-700">Per kode iklan · {MONTH_NAMES[month - 1]}</h2>
					<p className="mb-3 text-[11px] text-slate-400">Kode dari chat pertama tiap nomor HP</p>
					<SummaryTable headers={["Kode", "Nama iklan", "Orang", "Leads", "MQL", "% MQL", "Closing", "Omzet", "% Closing"]} rows={codeRows} />
				</section>
				<section className={`${CARD} lg:col-span-2`}>
					<h2 className="text-sm font-bold text-slate-700">Omzet per bulan cutoff</h2>
					<p className="mb-3 text-[11px] text-slate-400">Dari omzet yang diisi tim CRM</p>
					<div className="h-56">
						<ResponsiveContainer width="100%" height="100%">
							<BarChart data={chartData}>
								<CartesianGrid strokeDasharray="4 10" stroke="rgba(148,163,184,0.3)" vertical={false} />
								<XAxis dataKey="name" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
								<YAxis tickFormatter={(value) => formatRupiahShort(value).replace("Rp", "")} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
								<Tooltip formatter={(value) => formatRupiahShort(value)} cursor={{ fill: "rgba(148,163,184,0.12)" }} />
								<Bar dataKey="Omzet" fill={COLOR_CLOSING} radius={[4, 4, 0, 0]} />
							</BarChart>
						</ResponsiveContainer>
					</div>
				</section>
			</div>

			<div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
				{breakdowns.map((breakdown) => (
					<BreakdownCard key={breakdown.title} {...breakdown} />
				))}
			</div>

			<section className={CARD}>
				<h2 className="text-sm font-bold text-slate-700">Rekap per bulan cutoff · {year}</h2>
				<p className="mb-3 text-[11px] text-slate-400">Mengikuti filter kode iklan</p>
				<SummaryTable
					headers={["Bulan", "Rentang", "Orang", "Leads", "MQL", "Closing", "Omzet", "% Closing"]}
					rows={monthly.map((item) => [MONTH_NAMES[item.periodMonth - 1], periodRangeLabel(year, item.periodMonth), item.people, item.leads, item.mql, item.closing, formatRupiahShort(item.omzet), formatPercent(item.closing, item.qualified)])}
					footer={["Total", "", yearTotal.people, yearTotal.leads, yearTotal.mql, yearTotal.closing, formatRupiahShort(yearTotal.omzet), formatPercent(yearTotal.closing, yearTotal.qualified)]}
				/>
			</section>
		</div>
	);
}
