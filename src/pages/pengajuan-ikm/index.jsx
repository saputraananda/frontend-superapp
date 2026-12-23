import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
    HiOutlineArrowLeft,
    HiOutlineBars3,
    HiOutlineClipboardDocumentList,
    HiOutlineXMark,
    HiOutlineDocumentPlus,
    HiOutlineSquares2X2,
    HiOutlineTag,
} from "react-icons/hi2";
import { api } from "../../lib/api";
import { MetaContext, usePengajuanIkmMeta } from "./utils/metaContext";

function cn(...classes) { return classes.filter(Boolean).join(" "); }

const MENU_ITEMS = [
    {
        to: "/pengajuan-ikm",
        icon: HiOutlineSquares2X2,
        label: "Dashboard",
        description: "Ringkasan pengajuan IKM",
        end: true,
    },
    {
        to: "/pengajuan-ikm/list",
        icon: HiOutlineDocumentPlus,
        label: "Laman Pengajuan",
        description: "Riwayat & approval",
    },
];

// Menu khusus Tim Finance
const MASTER_MENU_ITEMS = [
    {
        to: "/pengajuan-ikm/master-klasifikasi",
        icon: HiOutlineTag,
        label: "Master Klasifikasi",
        description: "Klasifikasi pembelian IKM",
    },
];

const ALL_MENU_ITEMS = [...MENU_ITEMS, ...MASTER_MENU_ITEMS];

// Finance = IKM - Finance & Accounting atau Finance Alora (cadangan); ditentukan backend (/pengajuan-ikm/meta)
function useIsFinance() {
    const { meta } = usePengajuanIkmMeta();
    return !!meta?.me?.roles?.finance;
}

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
                        ? "bg-[#1D4F91] text-white shadow-md shadow-blue-200"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                )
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
                                isActive ? "text-blue-100" : "text-slate-400")}>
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
    const isFinance = useIsFinance();
    return (
        <div className="flex h-full flex-col overflow-hidden">
            <div className={cn("flex items-center border-b border-slate-100 py-4",
                collapsed ? "justify-center px-2" : onClose ? "justify-between px-5 gap-3" : "px-5")}>
                {!collapsed && (
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1D4F91] to-sky-400 shadow-md">
                            <HiOutlineClipboardDocumentList className="h-5 w-5 text-white" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-800 leading-tight truncate">Pengajuan IKM</p>
                            <p className="text-[11px] text-slate-400 truncate">PT Intersolusi Karya Mandiri</p>
                        </div>
                    </div>
                )}
                {collapsed && (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1D4F91] to-sky-400 shadow-md">
                        <HiOutlineClipboardDocumentList className="h-5 w-5 text-white" />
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

            {!collapsed && (
                <p className="px-5 pt-4 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">Menu</p>
            )}
            {collapsed && <div className="pt-3" />}

            <nav className={cn("flex-1 overflow-y-auto space-y-0.5", collapsed ? "px-1.5" : "px-3")}>
                {MENU_ITEMS.map(item => (
                    <NavItem key={item.to} {...item} onClose={onClose} collapsed={collapsed} />
                ))}

                {isFinance && (
                    <>
                        {collapsed
                            ? <div className="my-2 border-t border-slate-100" />
                            : <p className="px-2 pt-4 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">Master</p>}
                        {MASTER_MENU_ITEMS.map(item => (
                            <NavItem key={item.to} {...item} onClose={onClose} collapsed={collapsed} />
                        ))}
                    </>
                )}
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
    if (pathname.startsWith("/pengajuan-ikm/form")) {
        return (
            <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 border border-blue-200 text-[#1D4F91] shrink-0">
                    <HiOutlineDocumentPlus className="h-4 w-4" />
                </div>
                <div>
                    <p className="text-sm font-semibold leading-tight text-slate-800">Form Pengajuan</p>
                    <p className="text-[11px] leading-tight text-slate-400">Buat / edit pengajuan IKM</p>
                </div>
            </div>
        );
    }
    const active =
        ALL_MENU_ITEMS.find(m => m.end && pathname === m.to) ??
        ALL_MENU_ITEMS.find(m => !m.end && pathname.startsWith(m.to));
    const label       = active?.label       ?? "Pengajuan IKM";
    const description = active?.description ?? "Pengadaan & Reimbursement IKM";
    const Icon        = active?.icon        ?? HiOutlineClipboardDocumentList;
    return (
        <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 border border-blue-200 text-[#1D4F91] shrink-0">
                <Icon className="h-4 w-4" />
            </div>
            <div>
                <p className="text-sm font-semibold leading-tight text-slate-800">{label}</p>
                <p className="text-[11px] leading-tight text-slate-400">{description}</p>
            </div>
        </div>
    );
}

export default function PengajuanIKM() {
    const [mobileOpen, setMobileOpen]       = useState(false);
    const [desktopCollapsed, setCollapsed]  = useState(false);
    const drawerRef = useRef(null);
    const [meta, setMeta]                   = useState(null);
    const [metaError, setMetaError]         = useState("");

    // Data bersama (profil, peran, master) untuk semua halaman Pengajuan IKM
    const reloadMeta = async () => {
        try { setMeta(await api("/pengajuan-ikm/meta")); setMetaError(""); }
        catch (e) { setMetaError(e.message); }
    };

    useEffect(() => {
        let alive = true;
        api("/pengajuan-ikm/meta")
            .then((m) => { if (alive) { setMeta(m); setMetaError(""); } })
            .catch((e) => { if (alive) setMetaError(e.message); });
        return () => { alive = false; };
    }, []);

    useEffect(() => {
        document.title = "Pengajuan IKM | Alora Group Indonesia";
        const onKey = (e) => { if (e.key === "Escape") setMobileOpen(false); };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, []);

    useEffect(() => {
        document.body.style.overflow = mobileOpen ? "hidden" : "";
        return () => { document.body.style.overflow = ""; };
    }, [mobileOpen]);

    return (
        <MetaContext.Provider value={{ meta, reloadMeta }}>
        <div className="flex h-screen overflow-hidden bg-slate-100/70">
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
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#1D4F91] to-sky-400">
                            <HiOutlineClipboardDocumentList className="h-3.5 w-3.5 text-white" />
                        </div>
                        <span className="text-sm font-bold text-slate-700">Pengajuan IKM</span>
                    </div>
                </header>

                <div className="flex-1 overflow-y-auto overflow-x-hidden">
                    {metaError ? (
                        <div className="p-6">
                            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">{metaError}</div>
                        </div>
                    ) : <Outlet />}
                </div>
            </div>
        </div>
        </MetaContext.Provider>
    );
}
