// Rentang tanggal filter: Bulan (tgl 1 – akhir bulan) / Rentang / Satu Hari / Semua
export const pad = (n) => String(n).padStart(2, "0");
export const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const currentMonthKey = () => todayStr().slice(0, 7);

/** Hitung rentang tanggal efektif dari state filter. Mengembalikan { from, to } ("" = tanpa batas). */
export function dateRange({ mode, month, from, to, single }) {
    if (mode === "month" && month) {
        const [y, m] = month.split("-").map(Number);
        const last = new Date(y, m, 0).getDate();
        return { from: `${month}-01`, to: `${month}-${pad(last)}` };
    }
    if (mode === "range") return { from: from || "", to: to || "" };
    if (mode === "single") return { from: single || "", to: single || "" };
    return { from: "", to: "" };
}
