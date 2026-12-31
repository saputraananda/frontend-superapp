import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { api } from "./lib/api";
import MasterDataSuperApp from "./pages/master-data-superapp";
import MasterUser from "./pages/master-data-superapp/components/MasterUser";
import MasterMenu from "./pages/master-data-superapp/components/MasterMenu";
import MasterBank from "./pages/master-data-superapp/components/MasterBank";
import MasterCompany from "./pages/master-data-superapp/components/MasterCompany";
import MasterDepartment from "./pages/master-data-superapp/components/MasterDepartment";
import MasterEducationLevel from "./pages/master-data-superapp/components/MasterEducationLevel";
import MasterEmployeeStatus from "./pages/master-data-superapp/components/MasterEmployeeStatus";
import MasterJobLevel from "./pages/master-data-superapp/components/MasterJobLevel";
import MasterPosition from "./pages/master-data-superapp/components/MasterPosition";
import MasterReligion from "./pages/master-data-superapp/components/MasterReligion";
import MasterSatuan from "./pages/master-data-superapp/components/MasterSatuan";
import VendorPage from "./pages/warehouse-management-system/pages/VendorPage";
import Login from "./pages/auth/Login";
import Portal from "./pages/portal";
import Profile from "./pages/profile";
import Dashboard from "./pages/dashboard-sales";
import ProjectManagement from "./pages/project-management";
import EmployeeSatisfaction from "./pages/employee-satisfaction";
import MasterKaryawan from "./pages/master-karyawan/index";
import DashboardMaster from "./pages/master-karyawan/components/DashboardMaster";
import DataKaryawan from "./pages/master-karyawan/components/DataKaryawan";
import PerizinanAlora from "./pages/master-karyawan/components/PerizinanAlora";
import AttendanceApprovalAlora from "./pages/master-karyawan/components/AttendanceApprovalAlora";
import AttendanceSessionsAlora from "./pages/master-karyawan/components/AttendanceSessionsAlora";
import PlannedLateAlora from "./pages/master-karyawan/components/PlannedLateAlora";
import LemburRoAlora from "./pages/master-karyawan/components/LemburRoAlora";
import ReportAbsensiAlora from "./pages/master-karyawan/components/ReportAbsensiAlora";
import AnnualLeaveAlora from "./pages/master-karyawan/components/AnnualLeaveAlora";
import PayslipAlora from "./pages/master-karyawan/components/PayslipAlora";
import PayrollAlora from "./pages/master-karyawan/components/PayrollAlora";
import ReportBugarAlora from "./pages/master-karyawan/components/ReportBugarAlora";
import PengumumanAlora from "./pages/master-karyawan/components/PengumumanAlora";
import HariLiburAlora from "./pages/master-karyawan/components/HariLiburAlora";
import EmployeeDetail from "./pages/master-karyawan/[id]";
import ProtectedRoute from "./components/ProtectedRoute";
import LoadingScreen from "./components/LoadingScreen";
import MaintenancePage from "./pages/maintenance";
import AsetManagement from "./pages/aset-management";
import MasterRsIkm from "./pages/master-rs-ikm";
import RumahSakitPage from "./pages/master-rs-ikm/components/Dashboard/RumahSakit";
import EkaBSD from "./pages/master-rs-ikm/components/MasterLinen/EkaBSD";
import EkaMTH from "./pages/master-rs-ikm/components/MasterLinen/EkaMTH";
import EkaDepok from "./pages/master-rs-ikm/components/MasterLinen/EkaDepok";
import EkaCilegon from "./pages/master-rs-ikm/components/MasterLinen/EkaCilegon";
import EkaPHJ from "./pages/master-rs-ikm/components/MasterLinen/EkaPHJ";
import EkaCBB from "./pages/master-rs-ikm/components/MasterLinen/EkaCBB";
import EkaBKS from "./pages/master-rs-ikm/components/MasterLinen/EkaBKS";
import PermataCBB from "./pages/master-rs-ikm/components/MasterLinen/PermataCBB";
import RSIABundaJKT from "./pages/master-rs-ikm/components/MasterLinen/RSIABundaJKT";
import RSUBundaJKT from "./pages/master-rs-ikm/components/MasterLinen/RSUBundaJKT";
import RSUBundaMGD from "./pages/master-rs-ikm/components/MasterLinen/RSUBundaMGD";
import EkaGFPIK from "./pages/master-rs-ikm/components/MasterLinen/EkaGFPIK";
import EkaFPluit from "./pages/master-rs-ikm/components/MasterLinen/EkaFPluit";
import ColumbiaBSD from "./pages/master-rs-ikm/components/MasterLinen/ColumbiaBSD";
import RSAtmaJayaJKT from "./pages/master-rs-ikm/components/MasterLinen/RSAtmaJayaJKT";
import AltiusBKS from "./pages/master-rs-ikm/components/MasterLinen/AltiusBKS";
import RSUDTebet from "./pages/master-rs-ikm/components/MasterLinen/RSUDTebet";
import StockOpnamePage from "./pages/master-rs-ikm/components/MasterLinen/StockOpnamePage";
import DataLinenPage from "./pages/master-rs-ikm/components/Dashboard/DataLinen";
import KomplainRsPage from "./pages/master-rs-ikm/components/Dashboard/KomplainRs";
import MasterSize from "./pages/master-rs-ikm/components/MasterData/MasterSize";
import MasterColor from "./pages/master-rs-ikm/components/MasterData/MasterColor";
import MasterMaterial from "./pages/master-rs-ikm/components/MasterData/MasterMaterial";
import MasterUnit from "./pages/master-rs-ikm/components/MasterData/MasterUnit";
import MasterLinenCategory from "./pages/master-rs-ikm/components/MasterData/MasterLinenCategory";
import MasterVendorIKM from "./pages/master-rs-ikm/components/MasterData/MasterVendor";
import MasterRoomsIKM from "./pages/master-rs-ikm/components/MasterData/MasterRoomsIKM";
import AbsensiIKM from "./pages/absensi-ikm";
import AbsensiPage from "./pages/absensi-ikm/components/Absensi";
import PerizinanIKM from "./pages/absensi-ikm/components/PerizinanIKM";
import MasterAbsensi from "./pages/absensi-ikm/components/MasterAbsensi";
import LinenReport from "./pages/absensi-ikm/components/LinenReport";
import RewashLinen from "./pages/absensi-ikm/components/RewashLinen";
import LeaderDailyReport from "./pages/absensi-ikm/components/LeaderDailyReport";
import KasbonPinjaman from "./pages/absensi-ikm/components/KasbonPinjaman";
import AbsensiManajemen from "./pages/absensi-ikm/components/AbsensiManajemen";
import LinenTransactionLayout from "./pages/linen-transaction";
import LinenTransaction from "./pages/linen-transaction/components/LinenTransaction";
import LinenTransactionKomersil from "./pages/linen-transaction/components/LinenTransactionKomersil";
import KurangKirimLinen from "./pages/linen-transaction/components/KurangKirimLinen";
import BastLinenSewa from "./pages/linen-transaction/components/BastLinenSewa";
import KaryawanIKM from "./pages/karyawan-ikm";
import KaryawanIKMDetail from "./pages/karyawan-ikm/[id]";
import ComplaintManagement from "./pages/complaint-management";
import DashboardKomplain from "./pages/complaint-management/components/DashboardKomplain";
import DaftarKomplain from "./pages/complaint-management/components/DaftarKomplain";
import FormKomplain from "./pages/complaint-management/components/FormKomplain";
import PengajuanAlora from "./pages/pengajuan-alora";
import DashboardPengajuan from "./pages/pengajuan-alora/pages/DashboardPengajuan";
import PengajuanBarang from "./pages/pengajuan-alora/pages/PengajuanBarang";
import FormPengajuan from "./pages/pengajuan-alora/pages/FormPengajuan";
import MasterClassification from "./pages/pengajuan-alora/pages/MasterClassification";
import PengajuanIKM from "./pages/pengajuan-ikm";
import DashboardPengajuanIKM from "./pages/pengajuan-ikm/pages/DashboardPengajuanIKM";
import LamanPengajuanIKM from "./pages/pengajuan-ikm/pages/LamanPengajuanIKM";
import FormPengajuanIKM from "./pages/pengajuan-ikm/pages/FormPengajuanIKM";
import MasterKlasifikasiIKM from "./pages/pengajuan-ikm/pages/MasterKlasifikasiIKM";
import DocumentAlora from "./pages/document-alora";
import DashboardDocument from "./pages/document-alora/components/DashboardDocument";
import MasterDocument from "./pages/document-alora/components/MasterDocument";
import TransDocument from "./pages/document-alora/components/TransDocument";
import CsAtNps from "./pages/csat-nps";
import CsAtWaschen from "./pages/csat-nps/components/CsatWaschen";
import CsAtCleanox from "./pages/csat-nps/components/CsatCleanox";
import B2BAlora from "./pages/b2b-alora";
import B2bKoperasiDashboard from "./pages/b2b-alora/B2B-Koperasi-2026/components/b2bKoperasiDashboard";
import B2bKoperasiCustomer from "./pages/b2b-alora/B2B-Koperasi-2026/components/b2bKoperasiCustomer";
import B2bHajiDashboard from "./pages/b2b-alora/B2B-Haji-2025/components/b2bHajiDashboard";
import KnowYourEmployee from "./pages/knowyour-employee";
import EmployeeMood from "./pages/knowyour-employee/components/EmployeeMood";
import DashboardKYE from "./pages/knowyour-employee/components/DashboardKYE";
import AnalisisBurnout from "./pages/knowyour-employee/components/AnalisisBurnout";
import CleanoxManagement from "./pages/cleanox-management";
import EmployeeCleanox from "./pages/cleanox-management/components/EmployeeCleanox";
import AbsensiKaryawanCleanox from "./pages/cleanox-management/components/AbsensiKaryawanCleanox";
import PerizinanCleanox from "./pages/cleanox-management/components/PerizinanCleanox";
import KasbonPinjamanCleanox from "./pages/cleanox-management/components/KasbonPinjamanCleanox";
import SlipGajiCleanox from "./pages/cleanox-management/components/SlipGajiCleanox";
import LemburCleanox from "./pages/cleanox-management/components/LemburCleanox";
import MakanSiangCleanox from "./pages/cleanox-management/components/MakanSiangCleanox";
import MasterAreaKebersihanCleanox from "./pages/cleanox-management/components/MasterAreaKebersihanCleanox";
import MasterService from "./pages/cleanox-management/components/MasterService";
import MasterCategory from "./pages/cleanox-management/components/MasterCategory";
import KpiProduksiCleanox from "./pages/cleanox-management/components/KpiProduksiCleanox";
import TargetCleanox from "./pages/cleanox-management/components/TargetCleanox";
import PendapatanCleanox from "./pages/cleanox-management/components/PendapatanCleanox";
import NotaDeletionCleanox from "./pages/cleanox-management/components/NotaDeletionCleanox";
import PiutangCleanox from "./pages/cleanox-management/components/PiutangCleanox";
import CustomerAgingCleanox from "./pages/cleanox-management/components/CustomerAgingCleanox";
import MasterAgingServices from "./pages/cleanox-management/components/MasterAgingServices";
import CrossSellWaschenCleanox from "./pages/cleanox-management/components/CrossSellWaschenCleanox";
import CrmDashboardCleanox from "./pages/cleanox-management/components/CrmDashboardCleanox";
import MasterAdCodeCleanox from "./pages/cleanox-management/components/MasterAdCodeCleanox";
import EmployeeCleanoxDetail from "./pages/cleanox-management/components/[id]";
import MyWaschen from "./pages/my-waschen";
import RevenueDashboard from "./pages/my-waschen/components/Dashboard/RevenueDashboard";
import ReceivablesDashboard from "./pages/my-waschen/components/Dashboard/ReceivablesDashboard";
import OperationalDashboard from "./pages/my-waschen/components/Dashboard/OperationalDashboard";
import EmployeeWaschen from "./pages/my-waschen/components/HRIS/EmployeeWaschen";
import EmployeeWaschenDetail from "./pages/my-waschen/components/HRIS/[id]";
import CategoryServices from "./pages/my-waschen/components/MasterData/CategoryServices";
import ServicesMaster from "./pages/my-waschen/components/MasterData/Services";
import ServiceSpeed from "./pages/my-waschen/components/MasterData/ServiceSpeed";
import ParfumeMaster from "./pages/my-waschen/components/MasterData/Parfume";
import ItemKgMaster from "./pages/my-waschen/components/MasterData/ItemKg";
import MembershipPackage from "./pages/my-waschen/components/MasterData/MembershipPackage";
import UnitMaster from "./pages/my-waschen/components/MasterData/Unit";
import CustomerPage from "./pages/my-waschen/components/Customers/Customer";
import MembershipPage from "./pages/my-waschen/components/Customers/Membership";
import PaymentMethodMaster from "./pages/my-waschen/components/MasterData/PaymentMethod";
import PettyCashCategoryMaster from "./pages/my-waschen/components/MasterData/PettyCashCategory";
import PromoMaster from "./pages/my-waschen/components/MasterData/Promo";
import StatusWorkMaster from "./pages/my-waschen/components/MasterData/StatusWork";
import CustomerTierMaster from "./pages/my-waschen/components/MasterData/CustomerTier";
import CustomerSourceMaster from "./pages/my-waschen/components/MasterData/CustomerSource";
import MaterialMaster from "./pages/my-waschen/components/MasterData/Material";
import MethodLaundryMaster from "./pages/my-waschen/components/MasterData/MethodLaundry";
import OutletWaschenMaster from "./pages/my-waschen/components/MasterData/Outlet";
import HistoryTransactionPage from "./pages/my-waschen/components/Transaction/History";
import DetailTransactionPage from "./pages/my-waschen/components/Transaction/DetailTransaction";
import PettyCashPage from "./pages/my-waschen/components/Transaction/PettyCash";
import DepositDataPage from "./pages/my-waschen/components/Customers/DepositData";
import DailyReportPage from "./pages/my-waschen/components/Transaction/DailyReport";
import CashDepositPage from "./pages/my-waschen/components/Transaction/CashDeposit";
import NotaSettings from "./pages/my-waschen/components/MasterData/NotaSettings";
import WaschenMaster from "./pages/warehouse-management-system/pages/WaschenMaster";
import WarehouseManagementSystem from "./pages/warehouse-management-system";
import SentralMaster from "./pages/warehouse-management-system/pages/SentralMaster";
import WarehouseAlora from "./pages/warehouse-management-system/pages/WarehouseAlora";
import UnitComingSoon from "./pages/warehouse-management-system/pages/UnitComingSoon";
import WaschenStock from "./pages/warehouse-management-system/pages/WaschenStock";
import WaschenReport from "./pages/warehouse-management-system/pages/WaschenReport";
import AbsensiWaschen from "./pages/my-waschen/components/HRIS/Absensi";
import PerizinanWaschen from "./pages/my-waschen/components/HRIS/Perizinan";
import KasbonWaschen from "./pages/my-waschen/components/HRIS/Kasbon";
import OvertimeWaschen from "./pages/my-waschen/components/HRIS/Overtime";
import JadwalLiburWaschen from "./pages/my-waschen/components/HRIS/JadwalLibur";
import PayrollWaschen from "./pages/my-waschen/components/HRIS/Payroll";
import PaySlipWaschen from "./pages/my-waschen/components/HRIS/PaySlipWaschen";
import DayOffPolicyMaster from "./pages/my-waschen/components/MasterData/DayOffPolicy";
import MasterAbsenShift from "./pages/my-waschen/components/MasterData/MasterAbsenShift";
import TrainingManagementSystem from "./pages/training-system";
import DashboardTraining from "./pages/training-system/pages/DashboardTraining";
import RequestTraining from "./pages/training-system/pages/RequestTraining";
import FormRequestTraining from "./pages/training-system/components/FormRequestTraining";
import TrainingMaster from "./pages/training-system/pages/academy/TrainingMaster";
import TrainingForm from "./pages/training-system/pages/academy/TrainingForm";
import TrainingTypeList from "./pages/training-system/pages/academy/TrainingTypeList";
import TopicList from "./pages/training-system/pages/academy/TopicList";
import SkillMatrixMaster from "./pages/training-system/pages/academy/SkillMatrixMaster";
import LoManagement from "./pages/training-system/pages/academy/LoManagement";
import BatchList from "./pages/training-system/pages/academy/BatchList";
import BatchForm from "./pages/training-system/pages/academy/BatchForm";
import BatchDetail from "./pages/training-system/pages/academy/BatchDetail";
import AcademyDashboard from "./pages/training-system/pages/academy/AcademyDashboard";
import OjtList from "./pages/training-system/pages/academy/OjtList";
import MasterSikap from "./pages/training-system/pages/academy/MasterSikap";
import OjtMaster from "./pages/training-system/pages/academy/OjtMaster";
import OjtTypeList from "./pages/training-system/pages/academy/OjtTypeList";
import OjtBatchForm from "./pages/training-system/pages/academy/OjtBatchForm";
import OjtBatchDetail from "./pages/training-system/pages/academy/OjtBatchDetail";
import OjtDetail from "./pages/training-system/pages/academy/OjtDetail";
import OjtSubskills from "./pages/training-system/pages/academy/OjtSubskills";

// Project Management V2 Imports
import ProjectManagementV2 from "./pages/project-management-v2";
import AssignedToMe from "./pages/project-management-v2/pages/MyTasks/AssignedToMe";
import PersonalTaskList from "./pages/project-management-v2/pages/MyTasks/PersonalTaskList";
import Workspaces from "./pages/project-management-v2/pages/Workspaces/Workspaces";
import WorkspaceDetail from "./pages/project-management-v2/pages/Workspaces/WorkspaceDetail";
import PersonalChat from "./pages/project-management-v2/pages/DirectMessages/PersonalChat";
import ImageZoomRoot from "./components/ImageZoom.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [appRoles, setAppRoles] = useState({});
  const [authChecked, setAuthChecked] = useState(false);
  const [rolesLoaded, setRolesLoaded] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const d = await api("/auth/me");
        setUser(d.user);
        localStorage.setItem("user", JSON.stringify(d.user));
      } catch {
        setUser(null);
        localStorage.removeItem("user");
      } finally {
        setAuthChecked(true);
      }
    };

    checkAuth();
  }, []);

  // Otorisasi hanya bisa diambil setelah ada sesi; fetch ulang tiap user berubah
  // (login/logout), bukan sekali saat mount.
  useEffect(() => {
    if (!user) {
      setAppRoles({});
      setRolesLoaded(true);
      return;
    }
    let cancelled = false;
    setRolesLoaded(false);
    (async () => {
      try {
        const data = await api("/apps/authorization");
        if (cancelled) return;
        const mapping = {};
        data.forEach((app) => {
          mapping[app.path] = app.authorization
            ? app.authorization.split(",").map((r) => r.trim())
            : [];
        });
        setAppRoles(mapping);
      } catch {
        if (!cancelled) setAppRoles({});
      } finally {
        if (!cancelled) setRolesLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (authChecked && rolesLoaded) {
      setLoading(false);
    }
  }, [authChecked, rolesLoaded]);

  const handleLogin = (userData) => {
    setUser(userData);
    localStorage.setItem("user", JSON.stringify(userData));
  };

  const handleLogout = async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch (err) {
      console.error("Logout error:", err);
    }
    setUser(null);
    localStorage.removeItem("user");
    window.location.href = "/login";
  };

  if (loading) return <LoadingScreen />;

  return (
    <BrowserRouter>
      {/* Klik gambar besar di modal / pratinjau mana pun → penampil zoom */}
      <ImageZoomRoot />
      <Routes>
        {/* ── Master Data SuperApp ── */}
        <Route
          path="/master-data-superapp"
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/master-data-superapp"]}>
              <MasterDataSuperApp />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/master-data-superapp/master-user" replace />} />
          <Route path="master-user" element={<MasterUser />} />
          <Route path="master-menu" element={<MasterMenu />} />
          <Route path="master-bank" element={<MasterBank />} />
          <Route path="master-company" element={<MasterCompany />} />
          <Route path="master-department" element={<MasterDepartment />} />
          <Route path="master-education-level" element={<MasterEducationLevel />} />
          <Route path="master-employee-status" element={<MasterEmployeeStatus />} />
          <Route path="master-job-level" element={<MasterJobLevel />} />
          {/* Master Outlet pindah ke My Waschen > Master Outlet (sumber tunggal myWaschen.mst_outlet) */}
          <Route path="master-outlet" element={<Navigate to="/my-waschen/master/outlets" replace />} />
          <Route path="master-position" element={<MasterPosition />} />
          <Route path="master-religion" element={<MasterReligion />} />
          <Route path="master-satuan" element={<MasterSatuan />} />
          <Route path="master-vendor" element={<Navigate to="/warehouse-management-system/vendor" replace />} />
        </Route>

        {/* ── Legacy redirects ── */}
        <Route path="/add-user" element={<Navigate to="/master-data-superapp/master-user" replace />} />
        <Route path="/add-menu" element={<Navigate to="/master-data-superapp/master-menu" replace />} />

        {/* ── Login ── */}
        <Route
          path="/login"
          element={user ? <Navigate to="/portal" /> : <Login onLogin={handleLogin} />}
        />

        {/* ── Halaman Utama ── */}
        <Route
          path="/portal/*"
          element={
            <ProtectedRoute user={user}>
              <Portal user={user} onLogout={handleLogout} />
            </ProtectedRoute>
          }
        />

        {/* ── Profile ── */}
        <Route
          path="/profile/*"
          element={
            <ProtectedRoute user={user}>
              <Profile />
            </ProtectedRoute>
          }
        />

        {/* ── Sales Dashboard ── */}
        <Route
          path="/dashboard/*"
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/dashboard"]}>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        {/* ── Project Management ── */}
        <Route
          path="/projectmanagement/*"
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/projectmanagement"]}>
              <ProjectManagement />
            </ProtectedRoute>
          }
        />

        {/* ── Employee Satisfaction ── */}
        <Route
          path="/employeesatisfaction/*"
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/employeesatisfaction"]}>
              <EmployeeSatisfaction />
            </ProtectedRoute>
          }
        />

        {/* ── Master Karyawan ── */}
        <Route
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/master-karyawan"]}>
              <MasterKaryawan />
            </ProtectedRoute>
          }
        >
          <Route path="/master-karyawan" element={<DashboardMaster />} />
          <Route path="/master-karyawan/list" element={<DataKaryawan />} />
          <Route path="/master-karyawan/perizinan" element={<PerizinanAlora />} />
          <Route path="/master-karyawan/attendance-approval" element={<AttendanceApprovalAlora />} />
          <Route path="/master-karyawan/attendance-sessions" element={<AttendanceSessionsAlora />} />
          <Route path="/master-karyawan/planned-late" element={<PlannedLateAlora />} />
          <Route path="/master-karyawan/lembur-ro-legacy" element={<LemburRoAlora />} />
          <Route path="/master-karyawan/lembur-ro" element={<LemburRoAlora />} />
          <Route path="/master-karyawan/pengumuman" element={<PengumumanAlora />} />
          <Route path="/master-karyawan/hari-libur" element={<HariLiburAlora />} />
          <Route path="/master-karyawan/report-absensi" element={<ReportAbsensiAlora />} />
          <Route path="/master-karyawan/annual-leave" element={<AnnualLeaveAlora />} />
          <Route path="/master-karyawan/slip-gaji" element={<PayslipAlora />} />
          <Route path="/master-karyawan/payroll" element={<PayrollAlora />} />
          <Route path="/master-karyawan/report-bugar" element={<ReportBugarAlora />} />
        </Route>

        <Route
          path="/master-karyawan/:id"
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/master-karyawan"]}>
              <EmployeeDetail />
            </ProtectedRoute>
          }
        />

        {/* ── Maintenance ── */}
        <Route
          path="/maintenance"
          element={
            <ProtectedRoute user={user}>
              <MaintenancePage user={user} onLogout={handleLogout} />
            </ProtectedRoute>
          }
        />

        {/* ── Aset Management ── */}
        <Route
          path="/aset-management"
          element={
            <ProtectedRoute user={user}>
              <AsetManagement user={user} onLogout={handleLogout} />
            </ProtectedRoute>
          }
        />

        <Route
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/rumah-sakit-ikm"]}>
              <MasterRsIkm />
            </ProtectedRoute>
          }
        >
          <Route path="/rumah-sakit-ikm" element={<RumahSakitPage />} />
          <Route path="/linen-ikm" element={<DataLinenPage />} />
          <Route path="/komplain-rs-ikm" element={<KomplainRsPage />} />
          <Route path="/eka-bsd-linen" element={<EkaBSD />} />
          <Route path="/eka-bsd-stock-opname" element={<StockOpnamePage key="eka-bsd-opname" hospitalId={2} hospitalName="Eka Hospital BSD (Bumi Serpong Damai)" />} />
          <Route path="/eka-mth-linen" element={<EkaMTH />} />
          <Route path="/eka-mth-stock-opname" element={<StockOpnamePage key="eka-mth-opname" hospitalId={5} hospitalName="Eka Hospital MTH (MT Haryono)" />} />
          <Route path="/eka-depok-linen" element={<EkaDepok />} />
          <Route path="/eka-depok-stock-opname" element={<StockOpnamePage key="eka-depok-opname" hospitalId={4} hospitalName="Eka Hospital Depok" />} />
          <Route path="/eka-cilegon-linen" element={<EkaCilegon />} />
          <Route path="/eka-cilegon-stock-opname" element={<StockOpnamePage key="eka-cilegon-opname" hospitalId={9} hospitalName="Eka Hospital Cilegon" />} />
          <Route path="/eka-phj-linen" element={<EkaPHJ />} />
          <Route path="/eka-phj-stock-opname" element={<StockOpnamePage key="eka-phj-opname" hospitalId={7} hospitalName="Eka Hospital Permata Hijau" />} />
          <Route path="/eka-cbb-linen" element={<EkaCBB />} />
          <Route path="/eka-cbb-stock-opname" element={<StockOpnamePage key="eka-cbb-opname" hospitalId={3} hospitalName="Eka Hospital Cibubur" />} />
          <Route path="/eka-bks-linen" element={<EkaBKS />} />
          <Route path="/eka-bks-stock-opname" element={<StockOpnamePage key="eka-bks-opname" hospitalId={1} hospitalName="Eka Hospital Bekasi" />} />
          <Route path="/eka-gfpik-linen" element={<EkaGFPIK />} />
          <Route path="/eka-gfpik-stock-opname" element={<StockOpnamePage key="eka-gfpik-opname" hospitalId={8} hospitalName="Eka Hospital Grand Family PIK (Pantai Indah Kapuk)" />} />
          <Route path="/eka-fpluit-linen" element={<EkaFPluit />} />
          <Route path="/eka-fpluit-stock-opname" element={<StockOpnamePage key="eka-fpluit-opname" hospitalId={6} hospitalName="Eka Hospital Family Pluit" />} />
          <Route path="/permata-cbb-linen" element={<PermataCBB />} />
          <Route path="/permata-cbb-stock-opname" element={<StockOpnamePage key="permata-cbb-opname" hospitalId={14} hospitalName="RS Permata Cibubur" />} />
          <Route path="/rsia-bunda-jkt-linen" element={<RSIABundaJKT />} />
          <Route path="/rsia-bunda-jkt-stock-opname" element={<StockOpnamePage key="rsia-bunda-jkt-opname" hospitalId={10} hospitalName="Bunda - RSIA Bunda Jakarta" />} />
          <Route path="/rsu-bunda-jkt-linen" element={<RSUBundaJKT />} />
          <Route path="/rsu-bunda-jkt-stock-opname" element={<StockOpnamePage key="rsu-bunda-jkt-opname" hospitalId={11} hospitalName="Bunda - RSU Bunda Jakarta" />} />
          <Route path="/rsu-bunda-mgd-linen" element={<RSUBundaMGD />} />
          <Route path="/rsu-bunda-mgd-stock-opname" element={<StockOpnamePage key="rsu-bunda-mgd-opname" hospitalId={12} hospitalName="Bunda - RSU Bunda Margonda" />} />
          <Route path="/eka-gfpik-linen" element={<EkaGFPIK />} />
          <Route path="/eka-fpluit-linen" element={<EkaFPluit />} />
          <Route path="/columbia-bsd-linen" element={<ColumbiaBSD />} />
          <Route path="/columbia-bsd-stock-opname" element={<StockOpnamePage key="columbia-bsd-opname" hospitalId={15} hospitalName="RS Columbia BSD (Bumi Serpong Damai)" />} />
          <Route path="/atma-jaya-jkt-linen" element={<RSAtmaJayaJKT />} />
          <Route path="/atma-jaya-jkt-stock-opname" element={<StockOpnamePage key="atma-jaya-jkt-opname" hospitalId={16} hospitalName="Atma Jaya Hospital" />} />
          <Route path="/altius-bks-linen" element={<AltiusBKS />} />
          <Route path="/altius-bks-stock-opname" element={<StockOpnamePage key="altius-bks-opname" hospitalId={17} hospitalName="Altius Hospitals Harapan Indah" />} />
          <Route path="/rsud-tebet-linen" element={<RSUDTebet />} />
          <Route path="/rsud-tebet-stock-opname" element={<StockOpnamePage key="rsud-tebet-opname" hospitalId={18} hospitalName="RSUD Tebet" />} />
          <Route path="/master-data-ikm/size" element={<MasterSize />} />
          <Route path="/master-data-ikm/color" element={<MasterColor />} />
          <Route path="/master-data-ikm/material" element={<MasterMaterial />} />
          <Route path="/master-data-ikm/unit" element={<MasterUnit />} />
          <Route path="/master-data-ikm/category" element={<MasterLinenCategory />} />
          <Route path="/master-data-ikm/vendor" element={<MasterVendorIKM />} />
          <Route path="/master-data-ikm/rooms" element={<MasterRoomsIKM />} />
        </Route>

        {/* Target Waschen pindah ke My Waschen > Master Outlet (tab Outlet & Target Sales / Target Customer) */}
        <Route path="/target-waschen/*" element={<Navigate to="/my-waschen/master/outlets" replace />} />

        {/* ── IKM Suite (with sidebar) ── */}
        <Route
          element={
            <ProtectedRoute
              user={user}
              allowedRoles={appRoles["/absensi-IKM"] || appRoles["/absensi-ikm"]}
            >
              <AbsensiIKM />
            </ProtectedRoute>
          }
        >
          <Route path="/absensi-IKM" element={<AbsensiPage user={user} onLogout={handleLogout} />} />
          <Route path="/absensi-ikm" element={<AbsensiPage user={user} onLogout={handleLogout} />} />
          <Route path="/perizinan-ikm" element={<PerizinanIKM user={user} onLogout={handleLogout} />} />
          <Route path="/master-absensi" element={<MasterAbsensi />} />
          <Route path="/linen-report-ikm" element={<LinenReport />} />
          <Route path="/linen-rewash-ikm" element={<RewashLinen />} />
          <Route path="/leader-daily-report" element={<LeaderDailyReport />} />
          <Route path="/kasbon-pinjaman" element={<KasbonPinjaman />} />
          <Route path="/absensi-manajemen-ikm" element={<AbsensiManajemen />} />
        </Route>

        {/* ── Serah Terima Linen (menu portal terpisah) ── */}
        <Route
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/serah-terima-linen"]}>
              <LinenTransactionLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/serah-terima-linen" element={<LinenTransaction />} />
          <Route path="/serah-terima-linen/:id/edit" element={<LinenTransaction />} />
          <Route path="/serah-terima-linen/tambah" element={<LinenTransaction />} />
          <Route path="/serah-terima-linen/komersil" element={<LinenTransactionKomersil />} />
          <Route path="/serah-terima-linen/komersil/:id/edit" element={<LinenTransactionKomersil />} />
          <Route path="/serah-terima-linen/kurang-kirim" element={<KurangKirimLinen />} />
          <Route path="/serah-terima-linen/bast" element={<BastLinenSewa />} />
        </Route>

        {/* Redirect path lama → menu baru */}
        <Route path="/transaksi-linen-ikm" element={<Navigate to="/serah-terima-linen" replace />} />
        <Route path="/transaksi-linen-komersil-ikm" element={<Navigate to="/serah-terima-linen/komersil" replace />} />

        {/* ── Karyawan IKM ── */}
        <Route
          path="/karyawan-IKM"
          element={
            <ProtectedRoute
              user={user}
              allowedRoles={appRoles["/karyawan-IKM"] || appRoles["/karyawan-ikm"]}
            >
              <KaryawanIKM user={user} onLogout={handleLogout} />
            </ProtectedRoute>
          }
        />

        <Route
          path="/karyawan-ikm"
          element={
            <ProtectedRoute
              user={user}
              allowedRoles={appRoles["/karyawan-IKM"] || appRoles["/karyawan-ikm"]}
            >
              <KaryawanIKM user={user} onLogout={handleLogout} />
            </ProtectedRoute>
          }
        />

        <Route
          path="/karyawan-IKM/:id"
          element={
            <ProtectedRoute
              user={user}
              allowedRoles={appRoles["/karyawan-IKM"] || appRoles["/karyawan-ikm"]}
            >
              <KaryawanIKMDetail />
            </ProtectedRoute>
          }
        />

        <Route
          path="/karyawan-ikm/:id"
          element={
            <ProtectedRoute
              user={user}
              allowedRoles={appRoles["/karyawan-IKM"] || appRoles["/karyawan-ikm"]}
            >
              <KaryawanIKMDetail />
            </ProtectedRoute>
          }
        />

        {/* Operational Control dihapus 2026-12-23 — link lama ke Portal */}
        <Route path="/operational-alora-group" element={<Navigate to="/portal" replace />} />
        <Route path="/quality-check-oc" element={<Navigate to="/portal" replace />} />
        <Route path="/chemical-treatment-oc" element={<Navigate to="/portal" replace />} />

        <Route path="/" element={<Navigate to={user ? "/portal" : "/login"} />} />
        <Route path="*" element={<Navigate to={user ? "/portal" : "/login"} />} />

        {/* ── Complaint Management System ── */}
        <Route
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/complaint-management-system"]}>
              <ComplaintManagement />
            </ProtectedRoute>
          }
        >
          <Route path="/complaint-management-system" element={<DashboardKomplain />} />
          <Route path="/complaint-list" element={<DaftarKomplain />} />
          <Route path="/complaint-form" element={<FormKomplain />} />
        </Route>

        {/* ── Pengajuan Alora ── */}
        <Route
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/pengajuan-alora"]}>
              <PengajuanAlora />
            </ProtectedRoute>
          }
        >
          <Route path="/pengajuan-alora" element={<DashboardPengajuan />} />
          <Route path="/pengajuan-alora/list" element={<PengajuanBarang />} />
          <Route path="/pengajuan-alora/form" element={<FormPengajuan />} />
          <Route path="/pengajuan-alora/master-klasifikasi" element={<MasterClassification />} />
        </Route>

        {/* ── Pengajuan IKM (tema biru tua) ── */}
        <Route
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/pengajuan-ikm"]}>
              <PengajuanIKM />
            </ProtectedRoute>
          }
        >
          <Route path="/pengajuan-ikm" element={<DashboardPengajuanIKM />} />
          <Route path="/pengajuan-ikm/list" element={<LamanPengajuanIKM />} />
          <Route path="/pengajuan-ikm/form" element={<FormPengajuanIKM />} />
          <Route path="/pengajuan-ikm/master-klasifikasi" element={<MasterKlasifikasiIKM />} />
        </Route>

        {/* ── Document Alora ── */}
        <Route
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/document-alora"]}>
              <DocumentAlora />
            </ProtectedRoute>
          }
        >
          <Route path="/document-alora/dashboard" element={<DashboardDocument />} />
          <Route path="/document-alora/master" element={<MasterDocument />} />
          <Route path="/document-alora" element={<Navigate to="/document-alora/dashboard" replace />} />
          <Route path="/document-alora/transactions" element={<TransDocument />} />
        </Route>

        {/* ── CSAT & NPS — Result of Our Work ── */}
        <Route
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/result-of-our-work"]}>
              <CsAtNps />
            </ProtectedRoute>
          }
        >
          <Route path="/result-of-our-work" element={<Navigate to="/result-of-our-work/waschen" replace />} />
          <Route path="/result-of-our-work/waschen" element={<CsAtWaschen />} />
          <Route path="/result-of-our-work/cleanox" element={<CsAtCleanox />} />
        </Route>

        {/* ── B2B Alora Group ── */}
        <Route
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/event-b2b-alora"]}>
              <B2BAlora />
            </ProtectedRoute>
          }
        >
          <Route path="/event-b2b-alora" element={<B2bKoperasiDashboard />} />
          <Route path="/event-b2b-alora/customer" element={<B2bKoperasiCustomer />} />
          <Route path="/event-b2b-alora/haji" element={<B2bHajiDashboard />} />
        </Route>

        {/* ── Know Your Employee ── */}
        <Route
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/know-your-employee"]}>
              <KnowYourEmployee />
            </ProtectedRoute>
          }
        >
          <Route path="/know-your-employee" element={<EmployeeMood />} />
          <Route path="/know-your-employee/dashboard" element={<DashboardKYE />} />
          <Route path="/know-your-employee/burnout" element={<AnalisisBurnout />} />
        </Route>

        {/* ── Cleanox Management System ── */}
        <Route
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/cleanox-management-system"]}>
              <CleanoxManagement />
            </ProtectedRoute>
          }
        >
          <Route path="/cleanox-management-system" element={<EmployeeCleanox />} />
          <Route path="/cleanox-management-system/absensi" element={<AbsensiKaryawanCleanox />} />
          <Route path="/cleanox-management-system/absensi/:employeeId" element={<Navigate to="/cleanox-management-system/absensi" replace />} />
          <Route path="/cleanox-management-system/lembur" element={<LemburCleanox />} />
          <Route path="/cleanox-management-system/perizinan" element={<PerizinanCleanox />} />
          <Route path="/cleanox-management-system/kasbon-pinjaman" element={<KasbonPinjamanCleanox />} />
          <Route path="/cleanox-management-system/slip-gaji" element={<SlipGajiCleanox />} />
          <Route path="/cleanox-management-system/makan-siang" element={<MakanSiangCleanox />} />
          <Route path="/cleanox-management-system/report-area-kebersihan" element={<MasterAreaKebersihanCleanox />} />
          <Route path="/cleanox-management-system/report-area-kebersihan/:employeeId" element={<Navigate to="/cleanox-management-system/report-area-kebersihan" replace />} />
          <Route path="/cleanox-management-system/master-area" element={<Navigate to="/cleanox-management-system/report-area-kebersihan" replace />} />
          <Route path="/cleanox-management-system/master-area/:employeeId" element={<Navigate to="/cleanox-management-system/report-area-kebersihan" replace />} />
          <Route path="/cleanox-management-system/service" element={<MasterService />} />
          <Route path="/cleanox-management-system/layanan" element={<Navigate to="/cleanox-management-system/service" replace />} />
          <Route path="/cleanox-management-system/master-layanan" element={<Navigate to="/cleanox-management-system/service" replace />} />
          <Route path="/cleanox-management-system/category" element={<MasterCategory />} />
          <Route path="/cleanox-management-system/target" element={<TargetCleanox />} />
          <Route path="/cleanox-management-system/kpi" element={<KpiProduksiCleanox />} />
          <Route path="/cleanox-management-system/pendapatan" element={<PendapatanCleanox />} />
          <Route path="/cleanox-management-system/hapus-nota" element={<NotaDeletionCleanox />} />
          <Route path="/cleanox-management-system/riwayat-transaksi" element={<Navigate to="/cleanox-management-system/pendapatan" replace />} />
          <Route path="/cleanox-management-system/piutang" element={<PiutangCleanox />} />
          <Route path="/cleanox-management-system/aging-reminder" element={<CustomerAgingCleanox />} />
          <Route path="/cleanox-management-system/aging-services" element={<MasterAgingServices />} />
          <Route path="/cleanox-management-system/cross-sell" element={<CrossSellWaschenCleanox />} />
          <Route path="/cleanox-management-system/crm" element={<CrmDashboardCleanox />} />
          <Route path="/cleanox-management-system/ad-codes" element={<MasterAdCodeCleanox />} />
          <Route path="/cleanox-management-system/:id" element={<EmployeeCleanoxDetail />} />
        </Route>

        {/* ── My Waschen POS ── */}
        <Route
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/my-waschen"]}>
              <MyWaschen />
            </ProtectedRoute>
          }
        >
          <Route path="/my-waschen" element={<RevenueDashboard />} />
          <Route path="/my-waschen/dashboard/revenue" element={<Navigate to="/my-waschen" replace />} />
          <Route path="/my-waschen/dashboard/piutang" element={<ReceivablesDashboard />} />
          <Route path="/my-waschen/dashboard/operasional" element={<OperationalDashboard />} />
          <Route path="/my-waschen/employees" element={<EmployeeWaschen />} />
          <Route path="/my-waschen/employees/:id" element={<EmployeeWaschenDetail />} />
          <Route path="/my-waschen/hris/absensi" element={<AbsensiWaschen />} />
          <Route path="/my-waschen/hris/perizinan" element={<PerizinanWaschen />} />
          <Route path="/my-waschen/hris/kasbon" element={<KasbonWaschen />} />
          <Route path="/my-waschen/hris/overtime" element={<OvertimeWaschen />} />
          <Route path="/my-waschen/hris/jadwal-libur" element={<JadwalLiburWaschen />} />
          <Route path="/my-waschen/hris/payroll" element={<PayrollWaschen />} />
          <Route path="/my-waschen/hris/slip-gaji" element={<PaySlipWaschen />} />
          <Route path="/my-waschen/master/category-services" element={<CategoryServices />} />
          <Route path="/my-waschen/master/services" element={<ServicesMaster />} />
          <Route path="/my-waschen/master/service-speeds" element={<ServiceSpeed />} />
          <Route path="/my-waschen/master/parfumes" element={<ParfumeMaster />} />
          <Route path="/my-waschen/master/item-kg" element={<ItemKgMaster />} />
          <Route path="/my-waschen/master/membership-packages" element={<MembershipPackage />} />
          <Route path="/my-waschen/master/units" element={<UnitMaster />} />
          <Route path="/my-waschen/customers" element={<CustomerPage />} />
          <Route path="/my-waschen/memberships" element={<MembershipPage />} />
          <Route path="/my-waschen/master/customers" element={<CustomerPage />} />
          <Route path="/my-waschen/master/payment-methods" element={<PaymentMethodMaster />} />
          <Route path="/my-waschen/master/petty-cash-categories" element={<PettyCashCategoryMaster />} />
          <Route path="/my-waschen/master/promos" element={<PromoMaster />} />
          <Route path="/my-waschen/master/work-statuses" element={<StatusWorkMaster />} />
          <Route path="/my-waschen/master/customer-tiers" element={<CustomerTierMaster />} />
          <Route path="/my-waschen/master/customer-sources" element={<CustomerSourceMaster />} />
          <Route path="/my-waschen/master/materials" element={<MaterialMaster />} />
          <Route path="/my-waschen/master/method-laundries" element={<MethodLaundryMaster />} />
          <Route path="/my-waschen/master/outlets" element={<OutletWaschenMaster />} />
          <Route path="/my-waschen/transactions" element={<HistoryTransactionPage />} />
          <Route path="/my-waschen/transactions/:id" element={<DetailTransactionPage />} />
          {/* URL lama menu Drop Point / Event B2B — drop point kini outlet biasa, pakai menu umum */}
          <Route path="/my-waschen/drop-point" element={<Navigate to="/my-waschen" replace />} />
          <Route path="/my-waschen/drop-point/customers" element={<Navigate to="/my-waschen/customers" replace />} />
          <Route path="/my-waschen/drop-point/transactions" element={<Navigate to="/my-waschen/transactions" replace />} />
          <Route path="/my-waschen/event" element={<Navigate to="/my-waschen" replace />} />
          <Route path="/my-waschen/event/customers" element={<Navigate to="/my-waschen/customers" replace />} />
          <Route path="/my-waschen/event/transactions" element={<Navigate to="/my-waschen/transactions" replace />} />
          <Route path="/my-waschen/daily-report" element={<DailyReportPage />} />
          <Route path="/my-waschen/cash-deposit" element={<CashDepositPage />} />
          <Route path="/my-waschen/petty-cash" element={<PettyCashPage />} />
          <Route path="/my-waschen/deposits" element={<DepositDataPage />} />
          <Route path="/my-waschen/deposit-requests" element={<DepositDataPage />} />
          <Route path="/my-waschen/master/nota-settings" element={<NotaSettings />} />
          <Route path="/my-waschen/master/day-off-policy" element={<DayOffPolicyMaster />} />
          <Route path="/my-waschen/master/absen-shift" element={<MasterAbsenShift />} />
          {/* Inventory pindah ke aplikasi Warehouse Management System — URL lama diarahkan */}
          <Route path="/my-waschen/inventory/dashboard" element={<Navigate to="/warehouse-management-system/waschen/laporan" replace />} />
          <Route path="/my-waschen/inventory" element={<Navigate to="/warehouse-management-system/waschen" replace />} />
        </Route>

        {/* Warehouse Management System — aplikasi Portal (agent/WarehouseWaschen.md) */}
        <Route element={<ProtectedRoute user={user} allowedRoles={appRoles["/warehouse-management-system"]}><WarehouseManagementSystem /></ProtectedRoute>}>
          <Route path="/warehouse-management-system" element={<Navigate to="/warehouse-management-system/warehouse-alora" replace />} />
          <Route path="/warehouse-management-system/warehouse-alora" element={<WarehouseAlora />} />
          <Route path="/warehouse-management-system/item-gudang" element={<SentralMaster />} />
          <Route path="/warehouse-management-system/master-vendor" element={<Navigate to="/warehouse-management-system/vendor" replace />} />
          <Route path="/warehouse-management-system/vendor" element={<VendorPage unit="alora" />} />
          <Route path="/warehouse-management-system/waschen/vendor" element={<VendorPage unit="waschen" />} />
          <Route path="/warehouse-management-system/ikm/vendor" element={<VendorPage unit="ikm" />} />
          <Route path="/warehouse-management-system/cleanox/vendor" element={<VendorPage unit="cleanox" />} />
          <Route path="/warehouse-management-system/waschen" element={<WaschenStock />} />
          <Route path="/warehouse-management-system/waschen/laporan" element={<WaschenReport />} />
          <Route path="/warehouse-management-system/waschen/master" element={<WaschenMaster />} />
          <Route path="/warehouse-management-system/waschen/dashboard" element={<Navigate to="/warehouse-management-system/waschen/laporan" replace />} />
          <Route path="/warehouse-management-system/ikm" element={<UnitComingSoon title="PT Intersolusi Karya Mandiri" page="Stok Outlet" tone="ikm" />} />
          <Route path="/warehouse-management-system/ikm/laporan" element={<UnitComingSoon title="PT Intersolusi Karya Mandiri" page="Laporan Periode" tone="ikm" />} />
          <Route path="/warehouse-management-system/ikm/master" element={<UnitComingSoon title="PT Intersolusi Karya Mandiri" page="Master Item" tone="ikm" />} />
          <Route path="/warehouse-management-system/cleanox" element={<UnitComingSoon title="PT Cleanox Alora Indonesia" page="Stok Outlet" tone="cleanox" />} />
          <Route path="/warehouse-management-system/cleanox/laporan" element={<UnitComingSoon title="PT Cleanox Alora Indonesia" page="Laporan Periode" tone="cleanox" />} />
          <Route path="/warehouse-management-system/cleanox/master" element={<UnitComingSoon title="PT Cleanox Alora Indonesia" page="Master Item" tone="cleanox" />} />
        </Route>

        {/* ── Training Management System ── */}
        <Route
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/training-management-system"]}>
              <TrainingManagementSystem />
            </ProtectedRoute>
          }
        >
          <Route path="/training-management-system" element={<DashboardTraining />} />
          <Route path="/training-management-system/request" element={<RequestTraining />} />
          <Route path="/training-management-system/request/form" element={<FormRequestTraining />} />
          <Route path="/training-management-system/academy/trainings" element={<TrainingMaster mode="training" />} />
          <Route path="/training-management-system/academy/trainings/master/:masterId" element={<TrainingTypeList mode="training" />} />
          <Route path="/training-management-system/academy/trainings/:id" element={<TrainingForm />} />
          <Route path="/training-management-system/academy/topics" element={<TrainingMaster mode="topic" />} />
          <Route path="/training-management-system/academy/topics/master/:masterId" element={<TrainingTypeList mode="topic" />} />
          <Route path="/training-management-system/academy/topics/jenis/:trainingId" element={<TopicList />} />
          <Route path="/training-management-system/academy/skill-matrix" element={<SkillMatrixMaster />} />
          <Route path="/training-management-system/academy/lo" element={<LoManagement />} />
          <Route path="/training-management-system/academy/dashboard" element={<AcademyDashboard />} />
          <Route path="/training-management-system/academy/batches" element={<TrainingMaster mode="batch" />} />
          <Route path="/training-management-system/academy/batches/master/:masterId" element={<TrainingTypeList mode="batch" />} />
          <Route path="/training-management-system/academy/batches/type/:trainingId" element={<BatchList />} />
          <Route path="/training-management-system/academy/batches/new" element={<BatchForm />} />
          <Route path="/training-management-system/academy/batches/:id" element={<BatchDetail />} />
          <Route path="/training-management-system/academy/batches/:id/edit" element={<BatchForm />} />
          <Route path="/training-management-system/academy/ojt" element={<OjtMaster mode="batch" />} />
          <Route path="/training-management-system/academy/ojt/master/:masterId" element={<OjtTypeList mode="batch" />} />
          <Route path="/training-management-system/academy/ojt/type/:typeId" element={<OjtList />} />
          <Route path="/training-management-system/academy/ojt/batch/new" element={<OjtBatchForm />} />
          <Route path="/training-management-system/academy/ojt/batch/:id" element={<OjtBatchDetail />} />
          <Route path="/training-management-system/academy/ojt/batch/:id/edit" element={<OjtBatchForm />} />
          <Route path="/training-management-system/academy/ojt/:id" element={<OjtDetail />} />
          <Route path="/training-management-system/academy/master-sikap" element={<MasterSikap />} />
          <Route path="/training-management-system/academy/ojt-master" element={<OjtMaster mode="master" />} />
          <Route path="/training-management-system/academy/ojt-master/master/:masterId" element={<OjtTypeList mode="master" />} />
          <Route path="/training-management-system/academy/ojt-master/jenis/:id" element={<OjtSubskills />} />

        </Route>

        {/* ── Project Management V2 ── */}
        <Route
          element={
            <ProtectedRoute user={user} allowedRoles={appRoles["/project-management-v2"]}>
              <ProjectManagementV2 />
            </ProtectedRoute>
          }
        >
          <Route path="/project-management-v2" element={<Navigate to="/project-management-v2/assigned-to-me" replace />} />
          <Route path="/project-management-v2/assigned-to-me" element={<AssignedToMe />} />
          <Route path="/project-management-v2/personal-list" element={<PersonalTaskList />} />
          <Route path="/project-management-v2/tasks" element={<Workspaces />} />
          <Route path="/project-management-v2/workspaces" element={<Workspaces />} />
          <Route path="/project-management-v2/workspaces/:workspaceId" element={<WorkspaceDetail />} />
          <Route path="/project-management-v2/workspaces/:workspaceId/sub/:subId" element={<WorkspaceDetail />} />
          <Route path="/project-management-v2/chat" element={<PersonalChat />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}