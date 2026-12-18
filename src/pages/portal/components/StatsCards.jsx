import { useState, useEffect } from "react";
import { api } from "../../../lib/api";

export default function StatsCards({ companyId }) {
    // ═══════════════════════════════════════════════════════════════════════════
    // STATE
    // ═══════════════════════════════════════════════════════════════════════════
    const [loading, setLoading] = useState(true);
    const [salesData, setSalesData] = useState({
        actual_sales: 0,
        target_bulanan: 0,
        percentage: 0,
        sales_growth: 0,
        topup_sales: 0,
    });

    const [customerData, setCustomerData] = useState({
        actual_customer: 0,
        target_customer: 0,
        percentage: 0,
    });
    const [customerLoading, setCustomerLoading] = useState(true);

    // Data karyawan aktif — fetch real dari mst_employee
    const [employeeData, setEmployeeData] = useState({
        total: 0, alora: 0, ikm: 0, cleanox: 0, waschen: 0, new_this_month: 0,
    });
    const [employeeLoading, setEmployeeLoading] = useState(true);

    const isIkm = Number(companyId) === 2;

    // ═══════════════════════════════════════════════════════════════════════════
    // Fetch employee stats
    useEffect(() => {
        const fetchEmployeeStats = async () => {
            try {
                setEmployeeLoading(true);
                const res = await api("/apps/employee-stats");
                if (res.success && res.data) {
                    setEmployeeData(res.data);
                }
            } catch (error) {
                console.error("Error fetching employee stats:", error);
            } finally {
                setEmployeeLoading(false);
            }
        };
        fetchEmployeeStats();
    }, []);

    const thisTime = (() => {
        const now = new Date();
        const d = now.getDate() >= 26
            ? new Date(now.getFullYear(), now.getMonth() + 1, 1)
            : now;
        return d.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
    })();

    const breakdown = [
        { label: "Alora", count: employeeData.alora, color: "bg-emerald-500" },
        { label: "IKM", count: employeeData.ikm, color: "bg-teal-400" },
        { label: "Cleanox", count: employeeData.cleanox, color: "bg-violet-400" },
        { label: "Waschen", count: employeeData.waschen, color: "bg-cyan-300" },
    ];

    // ═══════════════════════════════════════════════════════════════════════════
    // FETCH SALES DATA
    // ═══════════════════════════════════════════════════════════════════════════
    useEffect(() => {
        if (isIkm) {
            setSalesData({
                actual_sales: 1.3,
                target_bulanan: 1.5,
                percentage: 88,
                sales_growth: 0,
            });
            setLoading(false);
            return;
        }

        const fetchSalesData = async () => {
            try {
                setLoading(true);
                const res = await api("/apps/smartlink/sales-stats");
                if (res.success && res.data) {
                    setSalesData({
                        actual_sales: res.data.actual_sales || 0,
                        target_bulanan: res.data.target_bulanan || 0,
                        percentage: res.data.percentage || 0,
                        sales_growth: res.data.sales_growth || 0,
                        topup_sales: res.data.topup_sales || 0,
                    });
                }
            } catch (error) {
                console.error("Error fetching sales data:", error);
                // Fallback ke dummy data jika error
                setSalesData({
                    actual_sales: 95592110,
                    target_bulanan: 535000000,
                    percentage: 18,
                    sales_growth: 9.5,
                });
            } finally {
                setLoading(false);
            }
        };

        fetchSalesData();
    }, [isIkm]);

    const formatNumber = (value) =>
        value.toLocaleString("id-ID", {
            minimumFractionDigits: Number.isInteger(value) ? 0 : 1,
            maximumFractionDigits: Number.isInteger(value) ? 0 : 1,
        });

    const salesRemaining = Math.max(0, salesData.target_bulanan - salesData.actual_sales);

    /**
     * Nominal rupiah → { num, unit }. Waschen: rupiah penuh tanpa singkatan (mis. 1.130.000).
     * IKM: nilainya sudah dalam miliar.
     */
    const money = (value) => {
        const v = Number(value) || 0;
        if (isIkm) return { num: formatNumber(v), unit: "Miliar" };
        return { num: Math.round(v).toLocaleString("id-ID"), unit: "" };
    };
    const actualMoney = money(salesData.actual_sales);
    const targetMoney = money(salesData.target_bulanan);
    const remainingMoney = money(salesRemaining);

    // Fetch customer data
    useEffect(() => {
        if (isIkm) {
            setCustomerData({
                actual_customer: 15,
                target_customer: 30,
                percentage: 50,
            });
            setCustomerLoading(false);
            return;
        }

        const fetchCustomerData = async () => {
            try {
                setCustomerLoading(true);
                const res = await api("/apps/smartlink/customer-targets");
                if (res.success && res.data) {
                    setCustomerData({
                        actual_customer: res.data.actual_customer || 0,
                        target_customer: res.data.target_customer || 0,
                        percentage: res.data.percentage || 0,
                    });
                }
            } catch (error) {
                console.error("Error fetching customer data:", error);
            } finally {
                setCustomerLoading(false);
            }
        };
        fetchCustomerData();
    }, [isIkm]);

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* ═══════════════════════════════════════════════════════════════════ */}
            {/* Total Karyawan (Data Sementara) */}
            {/* ═══════════════════════════════════════════════════════════════════ */}
            <div className="bg-white rounded-2xl border-2 border-[var(--p-border,#E3CDEA)] shadow-[4px_4px_0_var(--p-shadow,#E8C9A8)] p-5">
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-lg bg-[#3FA77A] flex items-center justify-center shadow-sm">
                                <svg className="h-4 w-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                                    <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
                                </svg>
                            </div>
                            <div>
                                <p className="text-xs text-slate-600 font-semibold">Total Karyawan</p>
                                <p className="text-[10px] text-slate-500">
                                    Per {new Date().toLocaleDateString("id-ID", { month: "long", year: "numeric" })} · Data Real
                                </p>
                            </div>
                        </div>
                    </div>

                    {employeeLoading ? (
                        <div className="animate-pulse space-y-2">
                            <div className="h-8 bg-slate-200 rounded w-1/2" />
                            <div className="h-3 bg-slate-200 rounded w-3/4" />
                        </div>
                    ) : (
                        <>
                            <div className="flex items-baseline gap-1.5 flex-wrap">
                                <span className="text-2xl lg:text-3xl font-bold text-[var(--p-ink,#3B1F2B)]">
                                    {employeeData.total.toLocaleString("id-ID")}
                                </span>
                                <span className="text-sm text-slate-500 font-medium">karyawan aktif</span>
                            </div>

                            <div className="space-y-1.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                    {breakdown.map((b) => (
                                        <div key={b.label} className="flex items-center gap-1">
                                            <span className={`h-2 w-2 rounded-full ${b.color}`} />
                                            <span className="text-[10px] text-slate-500">
                                                {b.label}{" "}
                                                <span className="font-semibold text-slate-700">{b.count}</span>
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="flex items-center justify-between pt-1 border-t border-[var(--p-border,#E3CDEA)]">
                                <p className="text-[10px] text-slate-500">
                                    <span className="font-semibold text-emerald-700">+{employeeData.new_this_month} Karyawan Bergabung Bulan Ini</span>
                                </p>
                                <span className="text-[10px] text-slate-400">👥 SDM</span>
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* ═══════════════════════════════════════════════════════════════════ */}
            {/* Total Sales — DINAMIS dari Smartlink */}
            {/* ═══════════════════════════════════════════════════════════════════ */}
            <div className="bg-white rounded-2xl border-2 border-[var(--p-border,#E3CDEA)] shadow-[4px_4px_0_var(--p-shadow,#E8C9A8)] p-5">
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-lg bg-[var(--p-a1,#6B2D77)] flex items-center justify-center shadow-sm">
                                <svg className="h-4 w-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                                    <path d="M4 4a2 2 0 00-2 2v1h16V6a2 2 0 00-2-2H4z" />
                                    <path fillRule="evenodd" d="M18 9H2v5a2 2 0 002 2h12a2 2 0 002-2V9zM4 13a1 1 0 011-1h1a1 1 0 110 2H5a1 1 0 01-1-1zm5-1a1 1 0 100 2h1a1 1 0 100-2H9z" clipRule="evenodd" />
                                </svg>
                            </div>
                            <div>
                                <p className="text-xs text-slate-600 font-semibold">{isIkm ? "Total Sales IKM" : "Total Sales"}</p>
                                <p className="text-[10px] text-slate-500">
                                    {loading ? "Loading..." : `Total Saat Ini - ${thisTime}`}
                                </p>
                            </div>
                        </div>
                        <div className="text-right">
                            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border ${salesData.sales_growth >= 0
                                ? "bg-emerald-100 border-emerald-200"
                                : "bg-rose-100 border-rose-200"
                                }`}>
                                <svg className={`h-3 w-3 ${salesData.sales_growth >= 0 ? "text-emerald-600" : "text-rose-600"
                                    }`} fill="currentColor" viewBox="0 0 20 20">
                                    {salesData.sales_growth >= 0 ? (
                                        // Icon panah atas (hijau untuk positif)
                                        <path fillRule="evenodd" d="M12 7a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0V8.414l-4.293 4.293a1 1 0 01-1.414 0L8 10.414l-4.293 4.293a1 1 0 01-1.414-1.414l5-5a1 1 0 011.414 0L11 10.586 14.586 7H12z" clipRule="evenodd" />
                                    ) : (
                                        // Icon panah bawah (merah untuk negatif)
                                        <path fillRule="evenodd" d="M12 13a1 1 0 100 2h5a1 1 0 001-1V9a1 1 0 10-2 0v2.586l-4.293-4.293a1 1 0 00-1.414 0L8 9.586l-4.293-4.293a1 1 0 00-1.414 1.414l5 5a1 1 0 001.414 0L11 9.414 14.586 13H12z" clipRule="evenodd" />
                                    )}
                                </svg>
                                <span className={`text-[10px] font-bold ${salesData.sales_growth >= 0 ? "text-emerald-700" : "text-rose-700"
                                    }`}>
                                    {salesData.sales_growth >= 0 ? '+' : ''}{salesData.sales_growth}%
                                </span>
                            </span>
                        </div>
                    </div>

                    {loading ? (
                        <div className="animate-pulse space-y-2">
                            <div className="h-8 bg-slate-200 rounded w-3/4"></div>
                            <div className="h-4 bg-slate-200 rounded w-1/2"></div>
                        </div>
                    ) : (
                        <>
                            <div className="space-y-1">
                                <div className="flex items-baseline justify-between min-w-0 gap-1">
                                    <div className="flex items-baseline gap-1 min-w-0 flex-1">
                                        <span className="text-xs text-slate-500 font-medium flex-shrink-0">Rp</span>
                                        <span className="text-xl lg:text-2xl font-bold text-[var(--p-ink,#3B1F2B)] truncate">
                                            {actualMoney.num}
                                        </span>
                                        {actualMoney.unit && (
                                            <span className="text-xs text-slate-500 font-medium flex-shrink-0">{actualMoney.unit}</span>
                                        )}
                                    </div>
                                    <div className="text-right flex-shrink-0">
                                        <span className="text-base lg:text-lg font-bold text-[var(--p-a1,#6B2D77)]">{salesData.percentage}%</span>
                                    </div>
                                </div>
                                <p className="text-[10px] text-slate-500">
                                    Target {thisTime}: <span className="font-semibold text-slate-700">Rp {targetMoney.num}{targetMoney.unit && ` ${targetMoney.unit}`}</span>
                                </p>
                                {!isIkm && salesData.topup_sales > 0 && (
                                    <p className="text-[10px] text-slate-500">
                                        Termasuk top up Membership &amp; Deposit: <span className="font-semibold text-slate-700">Rp {salesData.topup_sales.toLocaleString("id-ID")}</span>
                                    </p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <div className="relative w-full h-2.5 bg-[var(--p-track,#EADCEE)] rounded-full overflow-hidden">
                                    <div
                                        className="absolute top-0 left-0 h-full bg-[var(--p-a1,#6B2D77)] rounded-full transition-all duration-1000 ease-out"
                                        style={{ width: `${Math.min(salesData.percentage, 100)}%` }}
                                    >
                                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer"></div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between">
                                    <p className="text-[10px] text-slate-600">
                                        Sisa <span className="font-bold text-[var(--p-a1,#6B2D77)]">Rp {remainingMoney.num}{remainingMoney.unit && ` ${remainingMoney.unit}`}</span> lagi! 💰
                                    </p>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* ═══════════════════════════════════════════════════════════════════ */}
            {/* Total Customer — DINAMIS dari Smartlink */}
            {/* ═══════════════════════════════════════════════════════════════════ */}
            <div className="bg-white rounded-2xl border-2 border-[var(--p-border,#E3CDEA)] shadow-[4px_4px_0_var(--p-shadow,#E8C9A8)] p-5">
                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-lg bg-[var(--p-a2,#F57C00)] flex items-center justify-center shadow-sm">
                                <svg className="h-4 w-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                                    <path d="M4 3a1 1 0 00-1 1v12a1 1 0 001 1h5v-4h2v4h5a1 1 0 001-1V4a1 1 0 00-1-1H4zm6 4h2v2h2v2h-2v2h-2v-2H8V9h2V7z" />
                                </svg>
                            </div>
                            <div>
                                <p className="text-xs text-slate-600 font-semibold">{isIkm ? "Total Rumah Sakit" : "Total Customer Baru"}</p>
                                <p className="text-[10px] text-slate-500">
                                    {customerLoading ? "Loading..." : `Total Saat Ini-  ${thisTime}`}
                                </p>
                            </div>
                        </div>
                    </div>

                    {customerLoading ? (
                        <div className="animate-pulse space-y-2">
                            <div className="h-8 bg-slate-200 rounded w-3/4"></div>
                            <div className="h-4 bg-slate-200 rounded w-1/2"></div>
                        </div>
                    ) : (
                        <>
                            <div className="space-y-1">
                                <div className="flex items-baseline justify-between min-w-0 gap-1">
                                    <div className="flex items-baseline gap-1 min-w-0 flex-1 flex-wrap">
                                        <span className="text-xl lg:text-2xl font-bold text-[var(--p-ink,#3B1F2B)]">
                                            {customerData.actual_customer.toLocaleString('id-ID')}
                                        </span>
                                        <span className="text-xs text-slate-500 font-medium">{isIkm ? "RS aktif" : "pelanggan aktif"}</span>
                                    </div>
                                    <div className="text-right flex-shrink-0">
                                        <span className="text-base lg:text-lg font-bold text-[var(--p-a2,#F57C00)]">{customerData.percentage}%</span>
                                    </div>
                                </div>
                                <p className="text-[10px] text-slate-500">
                                    Target 2026: <span className="font-semibold text-slate-700">{customerData.target_customer.toLocaleString('id-ID')}</span> {isIkm ? "RS" : "pelanggan"}
                                </p>
                            </div>

                            <div className="space-y-1.5">
                                <div className="relative w-full h-2.5 bg-[var(--p-track,#EADCEE)] rounded-full overflow-hidden">
                                    <div
                                        className="absolute top-0 left-0 h-full bg-[var(--p-a2,#F57C00)] rounded-full transition-all duration-1000 ease-out"
                                        style={{ width: `${Math.min(customerData.percentage, 100)}%` }}
                                    >
                                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer"></div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between">
                                    <p className="text-[10px] text-slate-600">
                                        Sisa <span className="font-bold text-[var(--p-a2d,#C25E00)]">{(customerData.target_customer - customerData.actual_customer).toLocaleString('id-ID')}</span> lagi! 🎯
                                    </p>
                                </div>
                            </div>
                        </>
                    )}
                </div>

                <style>{`
        @keyframes shimmer {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(100%); }
        }
        .animate-shimmer {
            animation: shimmer 2s infinite;
        }
    `}</style>
            </div>
        </div>
    );
}