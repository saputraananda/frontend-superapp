import { HiOutlineCalendarDays } from "react-icons/hi2";
import { cn } from "../utils/format";
import { pad, currentMonthKey } from "../utils/date";

// Filter tanggal: Bulan (tgl 1 – akhir bulan) / Rentang / Satu Hari / Semua
const MODES = [
    { key: "month", label: "Bulan" },
    { key: "range", label: "Rentang Tanggal" },
    { key: "single", label: "Satu Hari" },
    { key: "all", label: "Semua" },
];
const SEL = "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-800 transition";
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export default function DateFilter({ value, onChange }) {
    const set = (k, v) => onChange({ ...value, [k]: v });
    const [y, m] = (value.month || currentMonthKey()).split("-").map(Number);
    const thisYear = new Date().getFullYear();
    const years = [thisYear + 1, thisYear, thisYear - 1, thisYear - 2].filter((v, i, a) => a.indexOf(v) === i);

    return (
        <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 shrink-0">
                <HiOutlineCalendarDays className="h-3.5 w-3.5" />
                <span className="font-semibold">Filter Tanggal:</span>
            </div>
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
                {MODES.map(md => (
                    <button key={md.key} type="button" onClick={() => set("mode", md.key)}
                        className={cn("rounded-[10px] px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap",
                            value.mode === md.key ? "bg-[#1D4F91] text-white shadow-sm" : "text-slate-600 hover:bg-slate-50")}>
                        {md.label}
                    </button>
                ))}
            </div>

            {value.mode === "month" && (
                <>
                    <select className={SEL} value={m} onChange={e => set("month", `${y}-${pad(e.target.value)}`)}>
                        {MONTHS.map((nm, i) => <option key={nm} value={i + 1}>{nm}</option>)}
                    </select>
                    <select className={SEL} value={y} onChange={e => set("month", `${e.target.value}-${pad(m)}`)}>
                        {years.map(v => <option key={v} value={v}>{v}</option>)}
                    </select>
                </>
            )}
            {value.mode === "range" && (
                <>
                    <input type="date" className={SEL} value={value.from} max={value.to || undefined} onChange={e => set("from", e.target.value)} />
                    <span className="text-xs font-semibold text-slate-400">s/d</span>
                    <input type="date" className={SEL} value={value.to} min={value.from || undefined} onChange={e => set("to", e.target.value)} />
                </>
            )}
            {value.mode === "single" && (
                <input type="date" className={SEL} value={value.single} onChange={e => set("single", e.target.value)} />
            )}
            {value.mode === "all" && (
                <span className="text-[11px] text-slate-400 bg-slate-100 rounded-full px-3 py-1.5">Menampilkan semua periode</span>
            )}
        </div>
    );
}
