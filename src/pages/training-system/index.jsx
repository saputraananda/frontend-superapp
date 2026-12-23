import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
    HiOutlineArrowLeft,
    HiOutlineBars3,
    HiOutlineXMark,
    HiOutlineSquares2X2,
    HiOutlineDocumentText,
    HiOutlineAcademicCap,
    HiOutlineBookOpen,
    HiOutlineStar,
    HiOutlineUserGroup,
    HiOutlineFilm,
    HiOutlineCalendarDays,
    HiOutlineChartBar,
    HiOutlineClipboardDocumentCheck,
    HiOutlineListBullet,
    HiOutlineHandThumbUp,
    HiOutlineTag,
} from "react-icons/hi2";

function cn(...classes) { return classes.filter(Boolean).join(" "); }

// Dashboard dan Pengajuan Training berdiri sendiri di atas, tanpa judul kelompok.
const TOP_ITEMS = [
    {
        to: "/training-management-system",
        icon: HiOutlineSquares2X2,
        label: "Dashboard",
        description: "Ringkasan training",
        end: true,
    },
    {
        to: "/training-management-system/request",
        icon: HiOutlineDocumentText,
        label: "Pengajuan Training",
        description: "Request & approval training",
    },
];

const MENU_GROUPS = [
    {
        label: "Menu Analisis",
        items: [
            {
                to: "/training-management-system/academy/dashboard",
                icon: HiOutlineChartBar,
                label: "Dashboard Academy",
                description: "Hasil training & skill",
                hrOnly: true,
            },
        ],
    },
    {
        label: "Menu Pelaksanaan",
        items: [
            {
                to: "/training-management-system/academy/batches",
                icon: HiOutlineCalendarDays,
                label: "Batch Training",
                description: "Jadwal, peserta, dan nilai",
                hrOnly: true,
            },
            {
                to: "/training-management-system/academy/ojt",
                icon: HiOutlineClipboardDocumentCheck,
                label: "OJT",
                description: "Batch dan penilaian harian",
                hrOnly: true,
            },
        ],
    },
    {
        label: "Menu Master",
        items: [
            {
                to: "/training-management-system/academy/trainings",
                icon: HiOutlineBookOpen,
                label: "Master Training",
                description: "Soal, feedback, dan materi",
                hrOnly: true,
            },
            {
                to: "/training-management-system/academy/ojt-master",
                icon: HiOutlineListBullet,
                label: "Master OJT",
                description: "Master, jenis, dan kriteria",
                hrOnly: true,
            },
            {
                to: "/training-management-system/academy/topics",
                icon: HiOutlineTag,
                label: "Master Topik",
                description: "Topik per jenis training",
                hrOnly: true,
            },
            {
                to: "/training-management-system/academy/master-sikap",
                icon: HiOutlineHandThumbUp,
                label: "Master Sikap",
                description: "Kriteria penilaian sikap",
                hrOnly: true,
            },
            {
                to: "/training-management-system/academy/skill-matrix",
                icon: HiOutlineStar,
                label: "Skill Matrix",
                description: "Posisi, kategori, dan bobot",
                hrOnly: true,
            },
            {
                to: "/training-management-system/academy/library",
                icon: HiOutlineFilm,
                label: "Library Video",
                description: "Video untuk karyawan dan training",
                hrOnly: true,
            },
            {
                to: "/training-management-system/academy/lo",
                icon: HiOutlineUserGroup,
                label: "Manajemen LO",
                description: "Penilai skill per cabang",
                hrOnly: true,
            },
        ],
    },
];

const ALL_MENU_ITEMS = [...TOP_ITEMS, ...MENU_GROUPS.flatMap((group) => group.items)];

const isHRUser = () => {
    const user = JSON.parse(localStorage.getItem("user") ?? "null");
    return (
        ["admin", "bod"].includes(user?.role) ||
        [1, 8, 17, 18, 19].includes(Number(user?.employee?.position_id))
    );
};

function NavItem({ to, icon: Icon, label, description, end, onClose, collapsed }) {
    return (
        <NavLink
            to={to}
            end={end}
            onClick={onClose}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
                cn(
                    "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all",
                    collapsed && "justify-center px-2",
                    isActive
                        ? "text-white shadow-md"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                )
            }
            style={({ isActive }) => isActive
                ? { background: "linear-gradient(135deg, #E8823A, #D4A12A)", boxShadow: "0 4px 14px rgba(232,130,58,0.35)" }
                : {}
            }
        >
            {({ isActive }) => (
                <>
                    <div className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition",
                        isActive
                            ? "bg-white/20 text-white"
                            : "border border-slate-200 bg-white text-slate-400 group-hover:border-slate-300 group-hover:text-slate-600",
                    )}>
                        <Icon className="h-4 w-4" />
                    </div>
                    {!collapsed && (
                        <div className="min-w-0 flex-1 overflow-hidden">
                            <p className="truncate text-sm font-semibold leading-none">{label}</p>
                            <p className={cn("mt-0.5 truncate text-[11px] leading-none",
                                isActive ? "text-white/80" : "text-slate-400")}>
                                {description}
                            </p>
                        </div>
                    )}
                </>
            )}
        </NavLink>
    );
}

function Sidebar({ collapsed = false, onClose }) {
    const navigate = useNavigate();
    const isHR = isHRUser();
    return (
        <div className="flex h-full flex-col overflow-hidden">
            <div className={cn("flex items-center border-b border-slate-100 py-4",
                collapsed ? "justify-center px-2" : onClose ? "justify-between px-5 gap-3" : "px-5")}>
                {!collapsed && (
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-md"
                            style={{ background: "linear-gradient(135deg, #E8823A, #D4A12A)" }}
                        >
                            <HiOutlineAcademicCap className="h-5 w-5 text-white" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-800 leading-tight truncate">Training System</p>
                            <p className="text-[11px] text-slate-400 truncate">Alora Group Indonesia</p>
                        </div>
                    </div>
                )}
                {collapsed && (
                    <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-md"
                        style={{ background: "linear-gradient(135deg, #F55555, #FCCF31)" }}
                    >
                        <HiOutlineAcademicCap className="h-5 w-5 text-white" />
                    </div>
                )}
                {onClose && (
                    <button type="button" onClick={onClose}
                        className="flex shrink-0 items-center justify-center rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition lg:hidden"
                        aria-label="Tutup sidebar">
                        <HiOutlineXMark className="h-5 w-5" />
                    </button>
                )}
            </div>

            <div className="pt-3" />

            <nav className={cn("flex-1 overflow-y-auto space-y-4 py-2", collapsed ? "px-1.5" : "px-3")}>
                <div className="space-y-0.5">
                    {TOP_ITEMS.map((item) => (
                        <NavItem key={item.to} {...item} onClose={onClose} collapsed={collapsed} />
                    ))}
                </div>
                {MENU_GROUPS.map((group) => {
                    const items = group.items.filter((item) => !item.hrOnly || isHR);
                    if (!items.length) return null;
                    return (
                        <div key={group.label}>
                            {!collapsed && (
                                <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">{group.label}</p>
                            )}
                            <div className="space-y-0.5">
                                {items.map(({ hrOnly: _hrOnly, ...item }) => (
                                    <NavItem key={item.to} {...item} onClose={onClose} collapsed={collapsed} />
                                ))}
                            </div>
                        </div>
                    );
                })}
            </nav>

            <div className={cn("border-t border-slate-100 py-3", collapsed ? "px-1.5" : "px-3")}>
                <button type="button" title={collapsed ? "Kembali ke Portal" : undefined}
                    onClick={() => { if (onClose) onClose(); navigate("/portal"); }}
                    className={cn("group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800",
                        collapsed && "justify-center px-2")}>
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 group-hover:text-slate-600 transition">
                        <HiOutlineArrowLeft className="h-4 w-4" />
                    </div>
                    {!collapsed && <span>Kembali ke Portal</span>}
                </button>
            </div>
        </div>
    );
}

function ActiveMenuTitle() {
    const { pathname } = useLocation();
    // Jalur terpanjang yang cocok menang, supaya /academy/ojt-master tidak dikira /academy/ojt.
    const active =
        ALL_MENU_ITEMS.find(m => m.end && pathname === m.to) ??
        ALL_MENU_ITEMS.filter(m => !m.end && pathname.startsWith(m.to)).sort((a, b) => b.to.length - a.to.length)[0];
    const label       = active?.label       ?? "Training Management";
    const description = active?.description ?? "Sistem manajemen pelatihan";
    const Icon        = active?.icon        ?? HiOutlineAcademicCap;
    return (
        <div className="flex items-center gap-2.5">
            <div
                className="flex h-8 w-8 items-center justify-center rounded-lg shrink-0"
                style={{ background: "linear-gradient(135deg, #E8823A20, #D4A12A20)", border: "1px solid #D4A12A60" }}
            >
                <Icon className="h-4 w-4" style={{ color: "#E8823A" }} />
            </div>
            <div>
                <p className="text-sm font-semibold leading-tight text-slate-800">{label}</p>
                <p className="text-[11px] leading-tight text-slate-400">{description}</p>
            </div>
        </div>
    );
}

export default function TrainingManagementSystem() {
    const [mobileOpen, setMobileOpen]       = useState(false);
    const [desktopCollapsed, setCollapsed]  = useState(false);
    const drawerRef = useRef(null);

    useEffect(() => {
        document.title = "Training Management System | Alora Group Indonesia";
        const onKey = (e) => { if (e.key === "Escape") setMobileOpen(false); };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, []);

    useEffect(() => {
        document.body.style.overflow = mobileOpen ? "hidden" : "";
        return () => { document.body.style.overflow = ""; };
    }, [mobileOpen]);

    return (
        <div className="fixed inset-0 flex overflow-hidden bg-slate-100/70">
            <aside className={cn(
                "hidden lg:flex shrink-0 flex-col border-r border-slate-200 bg-white shadow-sm transition-[width] duration-300 ease-in-out overflow-hidden",
                desktopCollapsed ? "w-20" : "w-64",
            )}>
                <Sidebar collapsed={desktopCollapsed} />
            </aside>

            <div aria-hidden="true"
                className={cn("fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity duration-300 lg:hidden",
                    mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none")}
                onClick={() => setMobileOpen(false)} />

            <aside ref={drawerRef} aria-label="Sidebar navigasi"
                className={cn("fixed inset-y-0 left-0 z-50 w-72 flex flex-col border-r border-slate-200 bg-white shadow-2xl transition-transform duration-300 ease-in-out lg:hidden",
                    mobileOpen ? "translate-x-0" : "-translate-x-full")}>
                <Sidebar onClose={() => setMobileOpen(false)} />
            </aside>

            <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
                <header className="hidden lg:flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
                    <div className="flex items-center gap-3">
                        <button type="button"
                            onClick={() => setCollapsed(prev => !prev)}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-700"
                            aria-label={desktopCollapsed ? "Buka sidebar" : "Tutup sidebar"}>
                            <HiOutlineBars3 className="h-5 w-5" />
                        </button>
                        <ActiveMenuTitle />
                    </div>
                </header>

                <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
                    <button type="button"
                        onClick={() => setMobileOpen(prev => !prev)}
                        className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-700 active:scale-95 transition"
                        aria-label="Buka menu navigasi" aria-expanded={mobileOpen}>
                        {mobileOpen ? <HiOutlineXMark className="h-5 w-5" /> : <HiOutlineBars3 className="h-5 w-5" />}
                    </button>
                    <div className="flex items-center gap-2">
                        <div
                            className="flex h-7 w-7 items-center justify-center rounded-lg"
                            style={{ background: "linear-gradient(135deg, #E8823A, #D4A12A)" }}
                        >
                            <HiOutlineAcademicCap className="h-3.5 w-3.5 text-white" />
                        </div>
                        <span className="text-sm font-bold text-slate-700">Training System</span>
                    </div>
                </header>

                <div className="flex-1 overflow-y-auto overflow-x-hidden">
                    <Outlet />
                </div>
            </div>
        </div>
    );
}
