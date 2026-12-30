import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  HiOutlineArrowLeft,
  HiOutlineBars3,
  HiOutlineXMark,
  HiOutlineUser,
  HiOutlineBriefcase,
  HiOutlineSparkles,
  HiOutlineChartBar,
  HiOutlineTag,
  HiOutlineClipboardDocumentCheck,
  HiOutlineMapPin,
  HiOutlineCalendarDays,
  HiOutlineBanknotes,
  HiOutlineClock,
  HiOutlineBuildingStorefront,
  HiOutlineBellAlert,
  HiOutlineArrowsRightLeft,
  HiOutlineDocumentText,
  HiOutlineChatBubbleLeftRight,
  HiOutlineMegaphone,
  HiOutlineTrash,
} from "react-icons/hi2";

function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

const MENU_GROUPS = [
  {
    label: "Menu Karyawan",
    items: [
      {
        to: "/cleanox-management-system",
        icon: HiOutlineUser,
        label: "Data Karyawan",
        description: "Master data karyawan Cleanox",
        end: true,
      },
      {
        to: "/cleanox-management-system/absensi",
        icon: HiOutlineClipboardDocumentCheck,
        label: "Absensi Karyawan",
        description: "Lihat absensi dan foto grooming",
        end: false,
      },
      {
        to: "/cleanox-management-system/lembur",
        icon: HiOutlineClock,
        label: "Approval Lembur",
        description: "Setujui lembur karyawan Cleanox",
        end: false,
      },
      {
        to: "/cleanox-management-system/perizinan",
        icon: HiOutlineCalendarDays,
        label: "Cuti & Perizinan",
        description: "Approve izin, sakit, cuti & plot libur karyawan",
        end: false,
      },
      {
        to: "/cleanox-management-system/report-area-kebersihan",
        icon: HiOutlineMapPin,
        label: "Report Area Kebersihan",
        description: "Laporan kebersihan pagi & sore",
        end: false,
      },
      {
        to: "/cleanox-management-system/kasbon-pinjaman",
        icon: HiOutlineBanknotes,
        label: "Kasbon & Pinjaman",
        description: "Approval kasbon dan pinjaman karyawan",
        end: false,
      },
      {
        to: "/cleanox-management-system/slip-gaji",
        icon: HiOutlineDocumentText,
        label: "Slip Gaji",
        description: "Upload slip gaji karyawan Cleanox",
        end: false,
      },
      {
        to: "/cleanox-management-system/makan-siang",
        icon: HiOutlineBuildingStorefront,
        label: "Uang Makan",
        description: "Pengajuan rapel, transfer Finance & rekap HR",
        end: false,
      },
    ],
  },
  {
    label: "Menu Analisis",
    items: [
      {
        to: "/cleanox-management-system/kpi",
        icon: HiOutlineChartBar,
        label: "KPI Produksi",
        description: "Performa karyawan produksi",
        end: true,
      },
      {
        to: "/cleanox-management-system/target",
        icon: HiOutlineChartBar,
        label: "Target Cleanox",
        description: "Kelola target bulanan Cleanox",
        end: true,
      },
      {
        to: "/cleanox-management-system/pendapatan",
        icon: HiOutlineChartBar,
        label: "Pendapatan",
        description: "Dashboard omzet POS vs target",
        end: true,
      },
      {
        to: "/cleanox-management-system/hapus-nota",
        icon: HiOutlineTrash,
        label: "Hapus Nota",
        description: "Approval & riwayat penghapusan",
        end: true,
      },
      {
        to: "/cleanox-management-system/piutang",
        icon: HiOutlineBanknotes,
        label: "Piutang",
        description: "Receivables POS belum lunas",
        end: true,
      },
      {
        to: "/cleanox-management-system/aging-reminder",
        icon: HiOutlineBellAlert,
        label: "Aging & Reminder Layanan",
        description: "Reminder siklus cuci pelanggan",
        end: true,
      },
      {
        to: "/cleanox-management-system/cross-sell",
        icon: HiOutlineArrowsRightLeft,
        label: "Rekomendasi Cross-Sell",
        description: "Rekomendasi kontak Waschen ke Cleanox",
        end: true,
      },
      {
        to: "/cleanox-management-system/crm",
        icon: HiOutlineChatBubbleLeftRight,
        label: "Dashboard CRM",
        description: "Leads & MQL chatbot iklan Meta",
        end: true,
      },
    ],
  },
  {
    label: "Menu Master",
    items: [
      {
        to: "/cleanox-management-system/category",
        icon: HiOutlineTag,
        label: "Master Kategori",
        description: "Kelola kategori layanan",
        end: true,
      },
      {
        to: "/cleanox-management-system/service",
        icon: HiOutlineBriefcase,
        label: "Master Layanan",
        description: "Kelola layanan & standar jam KPI",
        end: true,
      },
      {
        to: "/cleanox-management-system/aging-services",
        icon: HiOutlineClock,
        label: "Master Layanan Age",
        description: "Atur batas hari siklus aging layanan",
        end: true,
      },
      {
        to: "/cleanox-management-system/ad-codes",
        icon: HiOutlineMegaphone,
        label: "Master Kode Iklan",
        description: "Kode & nama iklan",
        end: true,
      },
    ],
  },
];

const ALL_MENU_ITEMS = MENU_GROUPS.flatMap((g) => g.items);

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
            ? "bg-[#1b3459] text-white shadow-md shadow-[#1b3459]/30"
            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
        )
      }
    >
      {({ isActive }) => (
        <>
          <div
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition",
              isActive
                ? "bg-white/20 text-white"
                : "border border-slate-200 bg-white text-slate-400 group-hover:border-slate-300 group-hover:text-slate-600",
            )}
          >
            <Icon className="h-4 w-4" />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1 overflow-hidden">
              <p className="truncate text-sm font-semibold leading-none">{label}</p>
              <p
                className={cn(
                  "mt-0.5 truncate text-[11px] leading-none",
                  isActive ? "text-[#97bd3f] font-medium" : "text-slate-400",
                )}
              >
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
  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Brand header */}
      <div
        className={cn(
          "flex items-center border-b border-slate-100 py-4",
          collapsed ? "justify-center px-2" : onClose ? "justify-between gap-3 px-5" : "px-5",
        )}
      >
        {!collapsed && (
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1b3459] to-[#12233c] shadow-md">
              <HiOutlineSparkles className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-800 leading-tight">Cleanox System</p>
              <p className="truncate text-[11px] text-slate-400">Unit Bisnis Cleanox</p>
            </div>
          </div>
        )}
        {collapsed && (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1b3459] to-[#12233c] shadow-md">
            <HiOutlineSparkles className="h-5 w-5 text-white" />
          </div>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="flex shrink-0 items-center justify-center rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition lg:hidden"
            aria-label="Tutup sidebar"
          >
            <HiOutlineXMark className="h-5 w-5" />
          </button>
        )}
      </div>

      {collapsed && <div className="pt-3" />}
      {!collapsed && <div className="pt-3" />}

      {/* Navigation groups */}
      <nav className={cn("flex-1 overflow-y-auto space-y-4 py-2", collapsed ? "px-1.5" : "px-3")}>
        {MENU_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavItem key={item.to} {...item} onClose={onClose} collapsed={collapsed} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer: back to portal */}
      <div className={cn("border-t border-slate-100 py-3", collapsed ? "px-1.5" : "px-3")}>
        <button
          type="button"
          title={collapsed ? "Kembali ke Portal" : undefined}
          onClick={() => {
            if (onClose) onClose();
            navigate("/portal");
          }}
          className={cn(
            "group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800",
            collapsed && "justify-center px-2",
          )}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 transition group-hover:text-slate-600">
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
    ALL_MENU_ITEMS.find((m) => !m.end && pathname.startsWith(m.to)) ??
    ALL_MENU_ITEMS.find((m) => m.end && pathname === m.to);

  const label = active?.label ?? "Cleanox System";
  const description = active?.description ?? "Kelola unit bisnis Cleanox";
  const Icon = active?.icon ?? HiOutlineSparkles;

  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#97bd3f]/10 border border-[#97bd3f]/20 text-[#1b3459] shrink-0">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <p className="text-sm font-semibold leading-tight text-slate-800">{label}</p>
        <p className="text-[11px] leading-tight text-slate-400">{description}</p>
      </div>
    </div>
  );
}

export default function CleanoxManagement() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setCollapsed] = useState(false);
  const drawerRef = useRef(null);

  // Keyboard: Escape to close mobile menu
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Body scroll lock
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  // Set page title
  useEffect(() => {
    document.title = "Cleanox System | Alora Group Indonesia";
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden lg:flex shrink-0 flex-col border-r border-slate-200 bg-white shadow-sm transition-[width] duration-300 ease-in-out overflow-hidden",
          desktopCollapsed ? "w-20" : "w-64",
        )}
      >
        <Sidebar collapsed={desktopCollapsed} />
      </aside>

      {/* Mobile overlay */}
      <div
        aria-hidden="true"
        className={cn(
          "fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity duration-300 lg:hidden",
          mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none",
        )}
        onClick={() => setMobileOpen(false)}
      />

      {/* Mobile drawer */}
      <aside
        ref={drawerRef}
        aria-label="Sidebar navigasi"
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-72 flex flex-col border-r border-slate-200 bg-white shadow-2xl transition-transform duration-300 ease-in-out lg:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <Sidebar onClose={() => setMobileOpen(false)} />
      </aside>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Desktop topbar */}
        <header className="hidden lg:flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-700"
              aria-label={desktopCollapsed ? "Buka sidebar" : "Tutup sidebar"}
            >
              <HiOutlineBars3 className="h-5 w-5" />
            </button>
            <ActiveMenuTitle />
          </div>
        </header>

        {/* Mobile topbar */}
        <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 transition hover:bg-slate-50 hover:text-slate-700 active:scale-95"
            aria-label="Buka menu navigasi"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <HiOutlineXMark className="h-5 w-5" /> : <HiOutlineBars3 className="h-5 w-5" />}
          </button>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#1b3459] to-[#12233c]">
              <HiOutlineSparkles className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="text-sm font-bold text-slate-700">Cleanox System</span>
          </div>
        </header>

        {/* Outlet: render child routes */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden relative z-10">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
