import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
    HiOutlineArrowLeft,
    HiOutlineArchiveBox,
    HiOutlineBars3,
    HiOutlineBuildingOffice,
    HiOutlineBuildingOffice2,
    HiOutlineBuildingStorefront,
    HiOutlineChartBarSquare,
    HiOutlineChevronDown,
    HiOutlineHomeModern,
    HiOutlineCube,
    HiOutlineTruck,
    HiOutlineXMark,
} from "react-icons/hi2";

// Warehouse Management System — aplikasi Portal sendiri (agent/WarehouseWaschen.md)
const WMS_BASE = "/warehouse-management-system";

function cn(...classes) { return classes.filter(Boolean).join(" "); }

// Warna per unit bisnis (sama dengan PageHero tone)
const NAV_TONE = {
    waschen: { active: "bg-[#5f1340] shadow-[#5f1340]/20", chip: "bg-[#5f1340]/5 border-[#5f1340]/20 text-[#5f1340]", soft: "bg-[#5f1340]/[0.08] text-[#5f1340]", icon: "border-[#5f1340]/20 text-[#5f1340]" },
    ikm: { active: "bg-[#16325c] shadow-[#16325c]/20", chip: "bg-[#16325c]/5 border-[#16325c]/20 text-[#16325c]", soft: "bg-[#16325c]/[0.08] text-[#16325c]", icon: "border-[#16325c]/20 text-[#16325c]" },
    cleanox: { active: "bg-[#1f4d40] shadow-[#1f4d40]/20", chip: "bg-[#1f4d40]/5 border-[#1f4d40]/20 text-[#1f4d40]", soft: "bg-[#1f4d40]/[0.08] text-[#1f4d40]", icon: "border-[#1f4d40]/20 text-[#1f4d40]" },
};

// Menu unit bisnis yang belum berjalan: sama dengan Waschen Laundry, semua "Segera hadir"
function comingSoonUnit(label, slug, tone, icon, extra = []) {
    const base = `${WMS_BASE}/${slug}`;
    return {
        id: slug,
        label,
        tone,
        icon,
        dropdown: true,
        items: [
            { to: base, icon: HiOutlineArchiveBox, label: "Stok Outlet", description: "Segera hadir", end: true },
            { to: `${base}/laporan`, icon: HiOutlineChartBarSquare, label: "Laporan Periode", description: "Segera hadir" },
            { to: `${base}/master`, icon: HiOutlineCube, label: "Master Item", description: "Segera hadir" },
            ...extra,
        ],
    };
}

const MENU_SECTIONS = [
    {
        label: "Gudang Sentral",
        items: [
            {
                to: `${WMS_BASE}/warehouse-alora`,
                icon: HiOutlineBuildingOffice2,
                label: "Gudang Sentral",
                description: "Barang masuk, stok, distribusi",
            },
            {
                to: `${WMS_BASE}/item-gudang`,
                icon: HiOutlineCube,
                label: "Master Item",
                description: "Item Gudang Sentral",
            },
            {
                to: `${WMS_BASE}/vendor`,
                icon: HiOutlineTruck,
                label: "Master Vendor",
                description: "Vendor / pemasok Gudang Sentral",
            },
        ],
    },
    {
        id: "waschen",
        label: "Waschen Laundry",
        icon: HiOutlineBuildingStorefront,
        dropdown: true,
        items: [
            {
                to: `${WMS_BASE}/waschen`,
                icon: HiOutlineArchiveBox,
                label: "Stok Outlet",
                description: "Stok terkini, Set & SO",
                end: true,
            },
            {
                to: `${WMS_BASE}/waschen/laporan`,
                icon: HiOutlineChartBarSquare,
                label: "Laporan Periode",
                description: "Stok awal, masuk, pemakaian",
            },
            {
                to: `${WMS_BASE}/waschen/master`,
                icon: HiOutlineCube,
                label: "Master Item",
                description: "Katalog, outlet, min stock",
            },
            {
                to: `${WMS_BASE}/waschen/vendor`,
                icon: HiOutlineTruck,
                label: "Master Vendor",
                description: "Vendor / pemasok Waschen",
            },
        ],
    },
    comingSoonUnit("IKM", "ikm", "ikm", HiOutlineBuildingOffice, [
        { to: `${WMS_BASE}/ikm/vendor`, icon: HiOutlineTruck, label: "Master Vendor", description: "Vendor / pemasok IKM" },
    ]),
    comingSoonUnit("Cleanox", "cleanox", "cleanox", HiOutlineHomeModern, [
        { to: `${WMS_BASE}/cleanox/vendor`, icon: HiOutlineTruck, label: "Master Vendor", description: "Vendor / pemasok Cleanox" },
    ]),
];

const ALL_MENU_ITEMS = MENU_SECTIONS.flatMap(s => s.items.map(i => ({ ...i, tone: s.tone || "waschen" })));

function NavItem({ to, icon: Icon, label, description, end, onClose, collapsed, tone = "waschen" }) {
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
                        ? cn("text-white shadow-md", (NAV_TONE[tone] || NAV_TONE.waschen).active)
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
                                isActive ? "text-white/70" : "text-slate-400")}>
                                {description}
                            </p>
                        </div>
                    )}
                </>
            )}
        </NavLink>
    );
}

const isItemActive = (pathname, item) => (item.end ? pathname === item.to : pathname.startsWith(item.to));

/** Grup unit bisnis sebagai dropdown (pola sidebar My Waschen), warna mengikuti unit. */
function DropdownSection({ section, open, onToggle, onClose }) {
    const { pathname } = useLocation();
    const SectionIcon = section.icon;
    const t = NAV_TONE[section.tone] || NAV_TONE.waschen;
    const hasActiveChild = section.items.some(item => isItemActive(pathname, item));
    return (
        <div className="pt-2">
            <button type="button" onClick={onToggle} aria-expanded={open} title={section.label}
                className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition",
                    hasActiveChild ? t.soft : "text-slate-700 hover:bg-slate-100")}>
                <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-white transition",
                    hasActiveChild ? t.icon : "border-slate-200 text-slate-400")}>
                    <SectionIcon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold leading-none">{section.label}</p>
                    <p className="mt-0.5 truncate text-[11px] leading-none text-slate-400">{section.items.length} menu</p>
                </div>
                <HiOutlineChevronDown className={cn("h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200", open && "rotate-180")} />
            </button>
            <div className={cn("grid transition-[grid-template-rows] duration-200 ease-out", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                <div className="overflow-hidden">
                    <div className="mt-1 ml-5 space-y-0.5 border-l border-slate-200 pb-1 pl-2">
                        {section.items.map(item => (
                            <NavItem key={item.to} {...item} tone={section.tone} onClose={onClose} collapsed={false} />
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

function BrandIcon({ small = false }) {
    return (
        <div className={cn(
            "flex shrink-0 items-center justify-center bg-gradient-to-br from-[#420a2c] to-[#8a2a5f] shadow-md",
            small ? "h-7 w-7 rounded-lg" : "h-9 w-9 rounded-xl",
        )}>
            <HiOutlineCube className={cn("text-white", small ? "h-3.5 w-3.5" : "h-5 w-5")} />
        </div>
    );
}

function Sidebar({ collapsed = false, onClose }) {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    // Dropdown unit: default terbuka bila berisi halaman aktif; klik = buka/tutup manual
    const [openMap, setOpenMap] = useState({});
    const isOpen = (section) => openMap[section.id] ?? section.items.some(item => isItemActive(pathname, item));
    return (
        <div className="flex h-full flex-col overflow-hidden">
            <div className={cn("flex items-center border-b border-slate-100 py-4",
                collapsed ? "justify-center px-2" : onClose ? "justify-between px-5 gap-3" : "px-5")}>
                {collapsed ? <BrandIcon /> : (
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                        <BrandIcon />
                        <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-800 leading-tight truncate">Warehouse Management</p>
                            <p className="text-[11px] text-slate-400 truncate">Alora Group Indonesia</p>
                        </div>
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

            <nav className={cn("flex-1 overflow-y-auto pb-3", collapsed ? "px-1.5" : "px-3")}>
                {MENU_SECTIONS.map((section, i) => (!collapsed && section.dropdown ? (
                    <div key={section.label}>
                        {!MENU_SECTIONS[i - 1]?.dropdown && (
                            <div className="mt-4 border-t border-slate-100 px-2 pt-4 pb-0.5">
                                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Unit Bisnis</p>
                            </div>
                        )}
                        <DropdownSection section={section} open={isOpen(section)} onClose={onClose}
                            onToggle={() => setOpenMap(m => ({ ...m, [section.id]: !isOpen(section) }))} />
                    </div>
                ) : (
                    <div key={section.label}>
                        {collapsed
                            ? (i > 0 ? <div className="my-2 border-t border-slate-100" /> : <div className="pt-3" />)
                            : <p className="truncate px-2 pt-4 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400" title={section.label}>{section.label}</p>}
                        <div className="space-y-0.5">
                            {section.items.map(item => (
                                <NavItem key={item.to} {...item} tone={section.tone} onClose={onClose} collapsed={collapsed} />
                            ))}
                        </div>
                    </div>
                )))}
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
    const active =
        ALL_MENU_ITEMS.find(m => m.end && pathname === m.to) ??
        ALL_MENU_ITEMS.find(m => !m.end && pathname.startsWith(m.to));
    const Icon = active?.icon ?? HiOutlineCube;
    return (
        <div className="flex items-center gap-2.5">
            <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg border shrink-0", (NAV_TONE[active?.tone] || NAV_TONE.waschen).chip)}>
                <Icon className="h-4 w-4" />
            </div>
            <div>
                <p className="text-sm font-semibold leading-tight text-slate-800">{active?.label ?? "Warehouse Management System"}</p>
                <p className="text-[11px] leading-tight text-slate-400">{active?.description ?? "Gudang & stok unit bisnis"}</p>
            </div>
        </div>
    );
}

export default function WarehouseManagementSystem() {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [desktopCollapsed, setCollapsed] = useState(false);

    useEffect(() => {
        document.title = "Warehouse Management System | Alora Group Indonesia";
        const onKey = (e) => { if (e.key === "Escape") setMobileOpen(false); };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, []);

    useEffect(() => {
        document.body.style.overflow = mobileOpen ? "hidden" : "";
        return () => { document.body.style.overflow = ""; };
    }, [mobileOpen]);

    return (
        <div className="flex h-screen overflow-hidden bg-slate-100/70">
            <aside className={cn(
                "hidden lg:flex shrink-0 flex-col border-r border-slate-200 bg-white shadow-sm transition-[width] duration-300 ease-in-out overflow-hidden",
                desktopCollapsed ? "w-20" : "w-72",
            )}>
                <Sidebar collapsed={desktopCollapsed} />
            </aside>

            <div aria-hidden="true"
                className={cn("fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity duration-300 lg:hidden",
                    mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none")}
                onClick={() => setMobileOpen(false)} />

            <aside aria-label="Sidebar navigasi"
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
                        <BrandIcon small />
                        <span className="text-sm font-bold text-slate-700">Warehouse Management</span>
                    </div>
                </header>

                <div className="flex-1 overflow-y-auto overflow-x-hidden">
                    <Outlet />
                </div>
            </div>
        </div>
    );
}
