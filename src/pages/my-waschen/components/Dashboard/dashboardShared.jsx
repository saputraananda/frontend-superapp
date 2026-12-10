/** Komponen & format bersama Dashboard My Waschen (Revenue, Piutang). */

export function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

export function fmtIDR(val) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(val) || 0);
}

export function fmtNum(val) {
  return new Intl.NumberFormat("id-ID").format(Number(val) || 0);
}

/** 12.500.000 → "12,5 jt" (sumbu grafik). */
export function fmtShort(val) {
  const n = Number(val) || 0;
  if (Math.abs(n) >= 1e9) return `${(n / 1e9).toLocaleString("id-ID", { maximumFractionDigits: 1 })} M`;
  if (Math.abs(n) >= 1e6) return `${(n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (Math.abs(n) >= 1e3) return `${(n / 1e3).toLocaleString("id-ID", { maximumFractionDigits: 0 })} rb`;
  return String(n);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "2026-11-27" → "27 Nov 2026" (tanpa geser zona waktu). */
export function fmtDay(ymd, withYear = true) {
  const m = String(ymd || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "-";
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]}${withYear ? ` ${m[1]}` : ""}`;
}

/** "2026-11-27 14:05:00" → "27 Nov 2026 14.05" */
export function fmtDateTime(v) {
  const m = String(v || "").match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  if (!m) return fmtDay(v);
  return `${fmtDay(v)} ${m[4]}.${m[5]}`;
}

export function pct(v, digits = 1) {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
  return `${Number(v).toLocaleString("id-ID", { maximumFractionDigits: digits, minimumFractionDigits: digits })}%`;
}

export function StatCard({ icon: Icon, label, value, sub, tone = "from-[#5f1340] to-[#3d0728]", active = false, onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 rounded-2xl border bg-white p-4 text-left shadow-sm transition sm:p-5",
        onClick && "hover:border-[#5f1340]/40 hover:shadow-md",
        active ? "border-[#5f1340] ring-2 ring-[#5f1340]/15" : "border-slate-200",
      )}
    >
      <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow", tone)}>
        {Icon && <Icon className="h-5 w-5" />}
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
        <p className="truncate text-lg font-extrabold text-slate-800 sm:text-xl">{value}</p>
        {sub && <p className="truncate text-[11px] text-slate-500">{sub}</p>}
      </div>
    </Tag>
  );
}

export function Panel({ title, subtitle, action, children, className = "" }) {
  return (
    <section className={cn("min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5", className)}>
      {(title || action) && (
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            {title && <h3 className="text-sm font-bold text-slate-800">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-[11px] text-slate-500">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function ChartTooltip({ active, payload, label, labelFormatter = (l) => l }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-bold text-slate-700">{labelFormatter(label)}</p>
      {payload.filter((p) => p.value !== null && p.value !== undefined).map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-slate-600">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.stroke }} />
          {p.name}: <span className="font-bold text-slate-800">{fmtIDR(p.value)}</span>
        </p>
      ))}
    </div>
  );
}
