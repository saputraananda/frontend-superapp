import { useCallback, useEffect, useMemo, useState } from "react";
import { HiOutlineArrowPath } from "react-icons/hi2";
import { api } from "../../../lib/api";
import { currentCutoffPeriod } from "../utils/cutoffPeriod";
import { MONTH_NAMES, groupPersons, periodKey, periodRangeLabel } from "../utils/crmLeads";
import CrmSummaryTab from "./crm/CrmSummaryTab";
import CrmLeadsTable from "./crm/CrmLeadsTable";
import CrmAdsTab from "./crm/CrmAdsTab";

/** Hero banner sama seperti halaman KPI Produksi Cleanox. */
export function CrmPageHeader({ title, subtitle, children }) {
	return (
		<section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-[#1b3459] via-[#12233c] to-[#0f1f37] shadow-sm">
			<div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
			<div className="absolute -left-20 bottom-0 h-60 w-60 rounded-full bg-emerald-300/10 blur-3xl" />
			<div className="relative flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6 lg:p-8">
				<div className="min-w-0">
					<h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{title}</h1>
					<p className="mt-3 text-sm leading-6 text-white/75 sm:text-base">{subtitle}</p>
				</div>
				{children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
			</div>
		</section>
	);
}

export function CrmPage({ children }) {
	return (
		<main className="min-h-screen bg-slate-50 py-6 sm:py-10">
			<div className="mx-auto max-w-screen-2xl space-y-6 px-4 sm:px-6 lg:px-8">{children}</div>
		</main>
	);
}

const FILTER_SELECT =
	"rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-[#1b3459] focus:ring-2 focus:ring-[#1b3459]/10 cursor-pointer";

function FilterField({ label, children }) {
	return (
		<div className="flex flex-col gap-1">
			<label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</label>
			{children}
		</div>
	);
}

export default function CrmDashboardCleanox() {
	const initialPeriod = useMemo(() => currentCutoffPeriod(), []);
	const [year, setYear] = useState(initialPeriod.year);
	const [month, setMonth] = useState(initialPeriod.month);
	const [adCodeFilter, setAdCodeFilter] = useState("all");
	const [tab, setTab] = useState("ringkasan");
	const [leadRows, setLeadRows] = useState([]);
	const [adCodes, setAdCodes] = useState([]);
	const [performances, setPerformances] = useState([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");

	const reload = useCallback(async () => {
		setLoading(true);
		setError("");
		try {
			const [leads, codes, ads] = await Promise.all([
				api(`/cleanox/crm/leads?year=${year}`),
				api("/cleanox/crm/ad-codes"),
				api(`/cleanox/crm/ad-performances?year=${year}`),
			]);
			setLeadRows(leads.rows);
			setAdCodes(codes.rows);
			setPerformances(ads.rows);
		} catch (loadError) {
			setError(loadError.message);
		} finally {
			setLoading(false);
		}
	}, [year]);

	useEffect(() => {
		reload();
	}, [reload]);

	const personsByPeriod = useMemo(() => groupPersons(leadRows), [leadRows]);
	const periodPersons = personsByPeriod.get(periodKey(year, month)) || [];
	const filteredPersons = adCodeFilter === "all" ? periodPersons : periodPersons.filter((person) => person.code === adCodeFilter);
	const leadsPersons = filteredPersons.filter((person) => person.status === "Leads");
	const mqlPersons = filteredPersons.filter((person) => person.status === "MQL");
	const closingPersons = filteredPersons.filter((person) => person.status === "Closing");
	const yearOptions = [initialPeriod.year, initialPeriod.year - 1, initialPeriod.year - 2];

	const tabs = [
		{ key: "ringkasan", label: "Ringkasan" },
		{ key: "leads", label: "Data Leads", badge: leadsPersons.length },
		{ key: "mql", label: "Data Chatbot (MQL)", badge: mqlPersons.length },
		{ key: "closing", label: "Data Closing", badge: closingPersons.length },
		{ key: "ads", label: "Data Ads", badge: `${adCodes.filter((adCode) => adCode.is_active).length} kode` },
	];

	return (
		<CrmPage>
			<CrmPageHeader
				title="Dashboard CRM"
				subtitle="Pantau Leads dan MQL dari chatbot WhatsApp iklan Meta per periode cutoff, sampai closing dan omzet yang diisi tim CRM."
			/>

			<div role="tablist" className="flex flex-wrap items-center gap-2">
				{tabs.map((item) => {
					const active = item.key === tab;
					return (
						<button
							key={item.key}
							type="button"
							role="tab"
							aria-selected={active}
							onClick={() => setTab(item.key)}
							className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition-all ${active ? "border-[#1b3459] bg-[#1b3459] text-white shadow-sm" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-800"}`}
						>
							{item.label}
							{item.badge !== undefined && <span className={`rounded-full px-2 py-0.5 text-[11px] ${active ? "bg-white/20" : "bg-slate-100 text-slate-600"}`}>{item.badge}</span>}
						</button>
					);
				})}
			</div>

			<section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
				<div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
					<div className="flex flex-wrap items-end gap-3">
						<FilterField label="Tahun">
							<select className={FILTER_SELECT} value={year} onChange={(event) => setYear(Number(event.target.value))}>
								{yearOptions.map((option) => (
									<option key={option} value={option}>
										{option}
									</option>
								))}
							</select>
						</FilterField>
						<FilterField label="Bulan (Cutoff)">
							<select className={FILTER_SELECT} value={month} onChange={(event) => setMonth(Number(event.target.value))}>
								{MONTH_NAMES.map((name, index) => (
									<option key={name} value={index + 1}>
										{name}
									</option>
								))}
							</select>
						</FilterField>
						<FilterField label="Kode Iklan">
							<select className={`${FILTER_SELECT} min-w-[200px]`} value={adCodeFilter} onChange={(event) => setAdCodeFilter(event.target.value)}>
								<option value="all">Semua Kode Iklan</option>
								{adCodes.map((adCode) => (
									<option key={adCode.code} value={adCode.code}>
										{adCode.code} · {adCode.name}
									</option>
								))}
							</select>
						</FilterField>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<button
							type="button"
							onClick={reload}
							disabled={loading}
							className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
						>
							<HiOutlineArrowPath className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Segarkan
						</button>
						<div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">Periode: {periodRangeLabel(year, month)}</div>
					</div>
				</div>
			</section>

			{error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-600">{error}</div>}
			{loading && !leadRows.length ? (
				<div className="space-y-4 animate-pulse">
					<div className="h-24 rounded-2xl bg-slate-200" />
					<div className="h-72 rounded-2xl bg-slate-200" />
				</div>
			) : (
				<>
					{tab === "ringkasan" && <CrmSummaryTab personsByPeriod={personsByPeriod} year={year} month={month} adCodeFilter={adCodeFilter} adCodes={adCodes} />}
					{tab === "leads" && <CrmLeadsTable variant="leads" persons={leadsPersons} adCodes={adCodes} onSaved={reload} />}
					{tab === "mql" && <CrmLeadsTable variant="mql" persons={mqlPersons} adCodes={adCodes} onSaved={reload} />}
					{tab === "closing" && <CrmLeadsTable variant="closing" persons={closingPersons} adCodes={adCodes} onSaved={reload} />}
					{tab === "ads" && <CrmAdsTab persons={periodPersons} adCodes={adCodes} performances={performances} year={year} month={month} onSaved={reload} />}
				</>
			)}
		</CrmPage>
	);
}
