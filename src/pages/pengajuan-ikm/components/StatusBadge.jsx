import { cn, STATUS_STYLE } from "../utils/format";

export default function StatusBadge({ row }) {
    return (
        <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
            STATUS_STYLE[row.status] || "bg-slate-50 text-slate-600 border-slate-200")}>
            {row.source === "ikm" ? row.step_label : row.status_label}
        </span>
    );
}
