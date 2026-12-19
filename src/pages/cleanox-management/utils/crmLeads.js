// Helper Dashboard CRM: data dari tr_customer_leads (chatbot Minox). Nilai pilihan sama dengan backend crmCleanoxController.

export const LEAD_STATUSES = ["Leads", "MQL"];
export const PLACE_TYPES = ["Rumah", "Apartemen", "Kantor/Usaha"];
export const TIMELINES = ["Minggu ini", "Minggu depan", "Bulan ini", "Masih cari info"];
export const PHOTO_STATUSES = ["Ada", "Lewati"];
export const FORWARD_REASONS = ["komplain", "minta orang", "menolak menjawab", "tanya harga 2x"];
export const SERVICE_OPTIONS = ["Sofa", "Kasur", "Karpet", "Gordyn", "1 Rumah/Unit (General Cleaning)"];
export const AREA_OPTIONS = ["Cibubur", "Jakarta Timur", "Jakarta Selatan", "Depok"];
export const OTHER_PREFIX = "Lainnya: ";

export const MONTH_NAMES = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const SHORT_MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export const periodKey = (year, month) => `${year}-${String(month).padStart(2, "0")}`;

export function previousPeriod(year, month) {
	return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

/** Periode cutoff dari teks "YYYY-MM-DD HH:mm:ss" (WIB, dibaca apa adanya): tanggal ≥ 26 masuk bulan berikutnya. */
export function cutoffPeriodOf(dateTimeText) {
	const [year, month, day] = String(dateTimeText).slice(0, 10).split("-").map(Number);
	if (day < 26) return { year, month };
	return month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
}

/** Hari ke-berapa (0 = tanggal 26) dalam periode cutoff; dipakai untuk membandingkan bulan berjalan secara adil. */
export function dayIndexInPeriod(dateTimeText) {
	const [year, month, day] = String(dateTimeText).slice(0, 10).split("-").map(Number);
	const start = day >= 26 ? Date.UTC(year, month - 1, 26) : Date.UTC(year, month - 2, 26);
	return Math.round((Date.UTC(year, month - 1, day) - start) / 86400000);
}

/**
 * Satu nomor HP = satu orang per periode: kode iklan dari chat pertama, satu status saja (Closing > MQL > Leads).
 * `primary` = baris Closing, lalu baris MQL pertama, lalu baris pertama; kolom tampilan, CRM, dan tombol Ubah memakai baris ini.
 */
export function groupPersons(rows) {
	const periods = new Map();
	const sortedRows = [...rows].sort((first, second) => first.entry_at.localeCompare(second.entry_at) || first.id - second.id);
	for (const row of sortedRows) {
		const { year, month } = cutoffPeriodOf(row.entry_at);
		const key = periodKey(year, month);
		if (!periods.has(key)) periods.set(key, new Map());
		const people = periods.get(key);
		if (!people.has(row.customer_phone)) people.set(row.customer_phone, []);
		people.get(row.customer_phone).push(row);
	}
	const result = new Map();
	for (const [key, people] of periods) {
		result.set(
			key,
			[...people.values()]
				.map((chats) => {
					const closingRow = chats.find((chat) => chat.closing_status === "Closing");
					const mqlRow = chats.find((chat) => chat.status === "MQL");
					return {
						phone: chats[0].customer_phone,
						code: chats[0].ad_code,
						entryAt: chats[0].entry_at,
						dayIndex: dayIndexInPeriod(chats[0].entry_at),
						status: closingRow ? "Closing" : mqlRow ? "MQL" : "Leads",
						primary: closingRow || mqlRow || chats[0],
						chats: chats.length,
						codes: chats.map((chat) => chat.ad_code || "–"),
					};
				})
				.sort((first, second) => second.entryAt.localeCompare(first.entryAt)),
		);
	}
	return result;
}

export function isClosing(person) {
	return person.status === "Closing";
}

/** leads/mql/closing eksklusif (jumlahnya = people); qualified = lolos MQL (MQL + Closing), pembagi rasio konversi. */
export function summarize(persons) {
	const closed = persons.filter(isClosing);
	const mql = persons.filter((person) => person.status === "MQL").length;
	return {
		people: persons.length,
		chats: persons.reduce((total, person) => total + person.chats, 0),
		leads: persons.filter((person) => person.status === "Leads").length,
		mql,
		closing: closed.length,
		qualified: mql + closed.length,
		omzet: closed.reduce((total, person) => total + (Number(person.primary.revenue) || 0), 0),
	};
}

export function normalizeChoice(value) {
	if (!value) return value;
	if (value.startsWith("Lainnya")) return "Lainnya";
	return value === "1 Rumah/Unit (General Cleaning)" ? "General Cleaning" : value;
}

export function formatRupiahShort(value) {
	const amount = Number(value) || 0;
	if (amount >= 1e6) return `Rp${(amount / 1e6).toFixed(1).replace(".", ",")} jt`;
	if (amount >= 1e3) return `Rp${Math.round(amount / 1e3)} rb`;
	return `Rp${amount}`;
}

export function formatRupiah(value) {
	return `Rp${Math.round(Number(value) || 0).toLocaleString("id-ID")}`;
}

export function formatPercent(part, whole) {
	return whole ? `${Math.round((part / whole) * 100)}%` : "–";
}

export function formatDateTime(dateTimeText) {
	if (!dateTimeText) return { date: "–", time: "" };
	const [year, month, day] = dateTimeText.slice(0, 10).split("-").map(Number);
	return { date: `${day} ${SHORT_MONTH_NAMES[month - 1]} ${year}`, time: dateTimeText.slice(11, 16) };
}

export function periodRangeLabel(year, month) {
	const start = month === 1 ? { month: 12 } : { month: month - 1 };
	return `26 ${SHORT_MONTH_NAMES[start.month - 1]} – 25 ${SHORT_MONTH_NAMES[month - 1]}`;
}

export const shortMonthName = (month) => SHORT_MONTH_NAMES[month - 1];

/** Rasio iklan; null bila pembaginya 0 atau data Meta belum diisi. */
export function adMetrics({ spend, impressions, linkClicks, people, qualified, closing, omzet }) {
	const divide = (numerator, denominator) => (spend === null || spend === undefined || !denominator ? null : numerator / denominator);
	return {
		cpm: divide(spend * 1000, impressions),
		ctr: impressions ? linkClicks / impressions : null,
		cpl: divide(spend, people),
		cpmql: divide(spend, qualified),
		cpa: divide(spend, closing),
		roas: divide(omzet, spend),
	};
}
