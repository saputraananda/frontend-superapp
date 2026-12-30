import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  HiOutlineFunnel, HiOutlineXMark,
  HiOutlineChevronLeft, HiOutlineChevronRight,
  HiOutlineMagnifyingGlass,
  HiOutlineExclamationTriangle, HiOutlineCheckCircle, HiOutlineDocumentText,
  HiOutlinePencilSquare, HiOutlineTrash, HiOutlinePlus, HiOutlineClock,
  HiOutlineUser, HiOutlineArrowDownTray, HiOutlineChevronDown,
  HiOutlineTruck, HiOutlinePrinter, HiOutlineArrowLeft,
  HiOutlineClipboardDocumentList, HiOutlineBuildingOffice2, HiOutlineChatBubbleLeftEllipsis,
  HiOutlineTableCells, HiOutlineListBullet, HiOutlineArrowsRightLeft,
  HiOutlineArrowUturnLeft, HiOutlineArrowUturnRight
} from "react-icons/hi2";
import { api, BASE_URL } from "../../../lib/api";
import { exportSerahTerimaLinenExcel } from "../utils/exportSerahTerimaLinenExcel";
import exportSerahTerimaLinenPDF from "../utils/exportSerahTerimaLinenPDF";
import { exportRekapCuciLinenSewa } from "../utils/exportRekapCuciLinenSewa";
import { exportSewaLinen } from "../utils/exportSewaLinen";
import { exportRekapKgLinen } from "../utils/exportRekapKgLinen";
import exportSuratJalanKurangKirim from "../utils/exportSuratJalanKurangKirimLinen";
import EmployeeSearchSelect from "./EmployeeSearchSelect";
import KurangKirimDraftCard, { KurangKirimDraftBadge } from "./KurangKirimDraftCard";
import HospitalSearchSelect from "./HospitalSearchSelect";
import RoomStatusSelect from "./RoomStatusSelect";
import ExcelItemGrid from "./ExcelItemGrid";

function cn(...c) { return c.filter(Boolean).join(" "); }

function fmtDate(v) {
  if (!v) return "-";
  const d = new Date(v);
  if (isNaN(d)) return v;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(d);
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function toDateInput(date) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toDatetimeLocalInput(v) {
  if (!v) return "";
  const d = new Date(v);
  if (isNaN(d)) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function getDefaultCutoffSelection(now = new Date()) {
  const cutoffMonth = now.getMonth() + 1;
  const cutoffYear = now.getFullYear();
  // Full calendar month: 1st → last day of selected month
  const start = new Date(cutoffYear, cutoffMonth - 1, 1);
  const end = new Date(cutoffYear, cutoffMonth, 0);
  return {
    cutoffMonth,
    cutoffYear,
    startDate: toDateInput(start),
    endDate: toDateInput(end),
  };
}

const PERIOD_MONTHS = [
  { value: 1, label: "Januari" }, { value: 2, label: "Februari" },
  { value: 3, label: "Maret" }, { value: 4, label: "April" },
  { value: 5, label: "Mei" }, { value: 6, label: "Juni" },
  { value: 7, label: "Juli" }, { value: 8, label: "Agustus" },
  { value: 9, label: "September" }, { value: 10, label: "Oktober" },
  { value: 11, label: "November" }, { value: 12, label: "Desember" },
];

const yearOptions = [2025, 2026, 2027];

function generatePages(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [];
  pages.push(1);
  if (current > 3) pages.push("...");
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) pages.push(i);
  if (current < total - 2) pages.push("...");
  pages.push(total);
  return pages;
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div
      className={cn(
        "fixed bottom-5 right-5 z-[80] flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-xl transition",
        toast.type === "error"
          ? "border-rose-200 bg-rose-50 text-rose-700"
          : "border-emerald-200 bg-emerald-50 text-emerald-700",
      )}
    >
      {toast.type === "error"
        ? <HiOutlineExclamationTriangle className="h-4 w-4 shrink-0" />
        : <HiOutlineCheckCircle className="h-4 w-4 shrink-0" />}
      {toast.message}
    </div>
  );
}

// ─── Format Audit Log Helpers ────────────────────────────────────────────────
function fmtLogDateTime(v) {
  if (!v) return "-";
  const d = new Date(v);
  if (isNaN(d)) return v;

  const dayName = new Intl.DateTimeFormat("id-ID", { weekday: "long" }).format(d);
  const day = d.getDate();
  const month = new Intl.DateTimeFormat("id-ID", { month: "long" }).format(d);
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");

  return `${dayName}, ${day} ${month} ${year}, ${hours}:${minutes} WIB`;
}

// Teks riwayat TTD per unit dari LMS (TTD_UNIT / BATAL_TTD_UNIT)
const roomSignAuditText = (log) => {
  let v = log.new_values;
  if (typeof v === "string") { try { v = JSON.parse(v); } catch { v = null; } }
  if (!v) return "TTD per unit";
  const where = `${v.room_name || "Ruangan"} (${v.stage_label || v.stage || ""})`;
  if (log.action === "BATAL_TTD_UNIT") return `Membuka TTD ${where} untuk diedit (TTD dihapus, wajib TTD ulang)`;
  if (v.signed === "perawat") return `TTD perawat ${where}: ${v.nurse_name || "-"} · menunggu TTD valet`;
  if (v.signed === "valet") return `TTD valet ${where}: ${v.valet_name || "-"} (melengkapi TTD perawat ${v.nurse_name || "-"})`;
  return `TTD ${where}: perawat ${v.nurse_name || "-"} · valet ${v.valet_name || "-"}`;
};

function normalizeAction(log) {
  let action = log.action;
  if (action === "BATAL_TTD_UNIT") return "TTD_UNIT";
  if (action === "CREATE") return "PICKUP_KOTOR";
  if (action === "UPDATE") {
    const oldStatus = log.old_values?.header?.status;
    if (oldStatus === "SELESAI") return "KURANG_KIRIM";
    const newStatus = log.new_values?.header?.status;
    if (newStatus === "SELESAI") return "DELIVERY_BERSIH";
    return "PICKUP_KOTOR";
  }
  return action;
}

function parseJSONMaybe(val) {
  if (!val) return null;
  if (typeof val === "object") return val;
  try {
    return JSON.parse(val);
  } catch {
    return null;
  }
}

function getLogChanges(log, employeeMap) {
  if (log.action === "TTD_UNIT" || log.action === "BATAL_TTD_UNIT") return [roomSignAuditText(log)];
  const changes = [];
  const detailsObj = parseJSONMaybe(log.details || log.change_summary || log.changes);

  if (detailsObj && typeof detailsObj === "object") {
    if (detailsObj.pickup_date) changes.push(`Tanggal Pickup: ${detailsObj.pickup_date}`);
    if (detailsObj.delivery_date) changes.push(`Tanggal Pengantaran: ${detailsObj.delivery_date}`);
    if (detailsObj.notes_pickup) changes.push(`Catatan Pickup: ${detailsObj.notes_pickup}`);
    if (detailsObj.notes_delivery) changes.push(`Catatan Pengantaran: ${detailsObj.notes_delivery}`);
    if (detailsObj.status) changes.push(`Status: ${detailsObj.status}`);

    if (detailsObj.user_pickup) {
      const empId = Number(detailsObj.user_pickup);
      const name = employeeMap.get(empId) || `ID #${empId}`;
      changes.push(`Petugas Pickup: ${name}`);
    }
    if (detailsObj.user_delivery) {
      const empId = Number(detailsObj.user_delivery);
      const name = employeeMap.get(empId) || `ID #${empId}`;
      changes.push(`Petugas Pengantaran: ${name}`);
    }
    if (detailsObj.hospital_staff_pickup) changes.push(`Petugas RS (Pickup): ${detailsObj.hospital_staff_pickup}`);
    if (detailsObj.hospital_staff_delivery) changes.push(`Petugas RS (Pengantaran): ${detailsObj.hospital_staff_delivery}`);

    if (Array.isArray(detailsObj.items)) {
      detailsObj.items.forEach(item => {
        const linenName = item.linen_name || item.name || `Item #${item.hospital_linen_id || ""}`;
        if (item.qty_kotor !== undefined) changes.push(`Linen Kotor ${linenName}: ${item.qty_kotor}`);
        if (item.qty_bersih !== undefined) changes.push(`Linen Bersih ${linenName}: ${item.qty_bersih}`);
      });
    }

    if (Array.isArray(detailsObj.item_changes)) {
      detailsObj.item_changes.forEach(item => {
        const linenName = item.linen_name || `Item #${item.hospital_linen_id || ""}`;
        if (item.old_qty_kotor !== undefined || item.new_qty_kotor !== undefined) {
          changes.push(`Linen Kotor ${linenName}: ${item.old_qty_kotor ?? "-"} -> ${item.new_qty_kotor ?? "-"}`);
        }
        if (item.old_qty_bersih !== undefined || item.new_qty_bersih !== undefined) {
          changes.push(`Linen Bersih ${linenName}: ${item.old_qty_bersih ?? "-"} -> ${item.new_qty_bersih ?? "-"}`);
        }
      });
    }

    if (changes.length > 0) return changes;
  }

  const snapshot = parseJSONMaybe(log.snapshot);
  const oldSnapshot = parseJSONMaybe(log.old_snapshot);

  if (snapshot && oldSnapshot) {
    if (oldSnapshot.pickup_date !== snapshot.pickup_date) {
      changes.push(`Tanggal Pickup: ${oldSnapshot.pickup_date || "-"} -> ${snapshot.pickup_date || "-"}`);
    }
    if (oldSnapshot.delivery_date !== snapshot.delivery_date) {
      changes.push(`Tanggal Pengantaran: ${oldSnapshot.delivery_date || "-"} -> ${snapshot.delivery_date || "-"}`);
    }
    if (oldSnapshot.notes_pickup !== snapshot.notes_pickup) {
      changes.push(`Catatan Pickup: ${oldSnapshot.notes_pickup || "-"} -> ${snapshot.notes_pickup || "-"}`);
    }
    if (oldSnapshot.notes_delivery !== snapshot.notes_delivery) {
      changes.push(`Catatan Pengantaran: ${oldSnapshot.notes_delivery || "-"} -> ${snapshot.notes_delivery || "-"}`);
    }
    if (oldSnapshot.status !== snapshot.status) {
      changes.push(`Status: ${oldSnapshot.status || "-"} -> ${snapshot.status || "-"}`);
    }

    const oldMap = new Map((oldSnapshot.details || []).map(i => [i.hospital_linen_id, i]));
    const newMap = new Map((snapshot.details || []).map(i => [i.hospital_linen_id, i]));

    const allKeys = new Set([...oldMap.keys(), ...newMap.keys()]);
    allKeys.forEach(key => {
      const oldItem = oldMap.get(key) || {};
      const newItem = newMap.get(key) || {};
      const linenName = newItem.hospital_linen_name || oldItem.hospital_linen_name || `Linen #${key}`;

      if (Number(oldItem.qty_kotor || 0) !== Number(newItem.qty_kotor || 0)) {
        changes.push(`Linen Kotor ${linenName}: ${oldItem.qty_kotor || 0} -> ${newItem.qty_kotor || 0}`);
      }
      if (Number(oldItem.qty_bersih || 0) !== Number(newItem.qty_bersih || 0)) {
        changes.push(`Linen Bersih ${linenName}: ${oldItem.qty_bersih || 0} -> ${newItem.qty_bersih || 0}`);
      }
    });

    if (changes.length > 0) return changes;
  }

  if (snapshot && !oldSnapshot && Array.isArray(snapshot.details)) {
    snapshot.details.forEach(item => {
      const linenName = item.hospital_linen_name || `Linen #${item.hospital_linen_id}`;
      const oldKotor = Number(item.old_qty_kotor);
      const newKotor = Number(item.qty_kotor || 0);
      const oldBersih = item.old_qty_bersih !== undefined ? Number(item.old_qty_bersih) : undefined;
      const newBersih = item.qty_bersih !== undefined ? Number(item.qty_bersih) : undefined;

      if (oldKotor !== newKotor) {
        if (oldKotor === 0 || isNaN(oldKotor)) {
          changes.push(`Linen Kotor ${linenName} — menjadi ${newKotor}`);
        } else {
          changes.push(`Linen Kotor ${linenName} ${oldKotor} menjadi ${newKotor}`);
        }
      }

      if (oldBersih !== newBersih) {
        if (oldBersih === null || oldBersih === undefined || oldBersih === 0) {
          changes.push(`Linen Bersih ${linenName} — menjadi ${newBersih}`);
        } else {
          changes.push(`Linen Bersih ${linenName} ${oldBersih} menjadi ${newBersih}`);
        }
      }
    });

    if (changes.length > 0) return changes;
  }

  if (log.description || log.notes) {
    changes.push(log.description || log.notes);
  }

  const action = normalizeAction(log);
  if (changes.length === 0) {
    if (action === "PICKUP_KOTOR") {
      changes.push("Mengubah transaksi kotor");
    } else if (action === "DELIVERY_BERSIH") {
      changes.push("Mengubah transaksi bersih");
    } else {
      changes.push("Menyesuaikan kurang kirim");
    }
  }

  return changes;
}

// Helper to get signature URL
function getSignatureUrl(sig) {
  if (!sig) return null;
  if (sig.startsWith("data:") || sig.startsWith("http://") || sig.startsWith("https://") || sig.startsWith("blob:")) {
    return sig;
  }
  const filename = sig.split("/").pop();
  const base = (BASE_URL || "").replace(/\/$/, "");
  return `${base}/ikm/linen-transactions/signature-proxy?name=${encodeURIComponent(filename)}`;
}

// Helper to render signature verification badge/status
const renderSignatureStatus = (sigPath) => {
  if (sigPath) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] text-slate-455 italic font-medium ml-2 select-none shrink-0">
        <svg className="h-3.5 w-3.5 text-emerald-500 shrink-0" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
        </svg>
        <span className="text-slate-400 font-sans">Tanda Tangan Digital Terverifikasi</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[10px] text-slate-455 italic font-medium ml-2 select-none shrink-0">
      <svg className="h-3.5 w-3.5 text-rose-500 shrink-0" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
      </svg>
      <span className="text-slate-400 font-sans">Tanda Tangan Belum Terverifikasi</span>
    </span>
  );
};

// Kolom: No | Nama | Kotor | Bersih | Selisih | Catatan
const ITEM_GRID = "grid grid-cols-[1.75rem_minmax(0,1fr)_4.5rem_4.5rem_3rem_2rem] items-center gap-2 sm:gap-3 sm:grid-cols-[2rem_minmax(0,1fr)_6rem_6rem_4rem_2rem]";

function EmptyTab({ icon: Icon, title, text }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-10 text-center space-y-2">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-400">
        <Icon className="h-6 w-6" />
      </div>
      <h4 className="text-sm font-bold text-slate-700">{title}</h4>
      <p className="mx-auto max-w-md text-xs text-slate-500">{text}</p>
    </div>
  );
}

// ─── Transaction Edit / Create Modal (React Portal) ───────────────────────────
function FormModal({ open, mode, transactionId, hospitals, onClose, onSubmitSuccess, asPage = false }) {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [auditLogs, setAuditLogs] = useState([]);

  const employeeMap = useMemo(() => {
    return new Map(employees.map(emp => [Number(emp.employee_id), emp.full_name]));
  }, [employees]);

  const categorizedLogs = useMemo(() => {
    const groups = {
      PICKUP_KOTOR: [],
      DELIVERY_BERSIH: [],
      KURANG_KIRIM: [],
      ADMIN: [],
      TTD_UNIT: []
    };

    const sortedLogs = [...auditLogs].sort((a, b) => a.id - b.id);

    sortedLogs.forEach(log => {
      const action = normalizeAction(log);
      const changes = getLogChanges(log, employeeMap);
      changes.forEach(changeText => {
        groups[action]?.push({
          id: `${log.id}-${changeText}`,
          dateStr: fmtLogDateTime(log.created_at),
          fullName: log.full_name || log.username || "System",
          changeText
        });
      });
    });

    return groups;
  }, [auditLogs, employeeMap]);

  // Form Fields
  const [hospitalId, setHospitalId] = useState("");
  const [formNumber, setFormNumber] = useState("");
  const [userPickup, setUserPickup] = useState("");
  const [userDelivery, setUserDelivery] = useState("");
  const [hospitalStaffPickup, setHospitalStaffPickup] = useState("");
  const [hospitalStaffDelivery, setHospitalStaffDelivery] = useState("");
  const [hospitalAssistantPickup, setHospitalAssistantPickup] = useState("");
  const [hospitalAssistantDelivery, setHospitalAssistantDelivery] = useState("");
  const [pickupDate, setPickupDate] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [status, setStatus] = useState("PROSES");
  const [notesPickup, setNotesPickup] = useState("");
  const [notesDelivery, setNotesDelivery] = useState("");
  const [totalKgValet, setTotalKgValet] = useState("");
  const [totalKgAdmin, setTotalKgAdmin] = useState("");
  const [isExpress, setIsExpress] = useState(false);
  const [details, setDetails] = useState([]); // Array of { hospital_linen_id, linen_display_name, ownership_type, qty_kotor, qty_bersih, notes, room_ids }
  const [rooms, setRooms] = useState([]);
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [showAllLinens, setShowAllLinens] = useState(false);
  const [linenSearch, setLinenSearch] = useState("");
  const [linenKind, setLinenKind] = useState("SEWA");
  const [onlyFilled, setOnlyFilled] = useState(false);
  const [itemView, setItemView] = useState(() => localStorage.getItem("lt_item_view") === "excel" ? "excel" : "list");
  const changeItemView = (v) => { setItemView(v); localStorage.setItem("lt_item_view", v); };
  const [frOpen, setFrOpen] = useState(false);
  const [frFind, setFrFind] = useState("");
  const [frReplace, setFrReplace] = useState("");
  const [frCol, setFrCol] = useState("k");
  const [frMsg, setFrMsg] = useState("");
  // ── Undo / Redo (Ctrl+Z / Ctrl+Y) untuk isian item ─────────
  const undoRef = useRef([]);
  const redoRef = useRef([]);
  const undoBatchRef = useRef(false);
  const [undoInfo, setUndoInfo] = useState({ u: 0, r: 0 });
  const syncUndoInfo = () => setUndoInfo({ u: undoRef.current.length, r: redoRef.current.length });
  // Simpan kondisi sebelum perubahan; satu aksi (ketik / tempel / ganti semua) = satu langkah undo
  const pushUndo = (snapshot) => {
    if (undoBatchRef.current) return;
    undoBatchRef.current = true;
    queueMicrotask(() => { undoBatchRef.current = false; });
    undoRef.current.push(snapshot);
    if (undoRef.current.length > 200) undoRef.current.shift();
    redoRef.current = [];
    syncUndoInfo();
  };
  const [openNotes, setOpenNotes] = useState(() => new Set());
  const itemListRef = useRef(null);
  // Enter / ↓ = baris berikutnya, ↑ = baris sebelumnya (kolom yang sama)
  const moveQtyFocus = (e, row, col) => {
    let next = null;
    if (e.key === "Enter" || e.key === "ArrowDown") next = row + 1;
    else if (e.key === "ArrowUp") next = row - 1;
    if (next === null) return;
    e.preventDefault();
    const el = itemListRef.current?.querySelector(`input[data-row="${next}"][data-col="${col}"]`);
    if (el) { el.focus(); el.scrollIntoView({ block: "nearest" }); }
  };
  const [masterLinens, setMasterLinens] = useState([]);

  // Signature States for Verification Indicators
  // TTD Serah Terima per Unit (dari LMS): { required, rooms: [...] }
  const [unitSign, setUnitSign] = useState({ required: false, rooms: [] });
  const [sigValetPickup, setSigValetPickup] = useState(null);
  const [sigHospitalPickup, setSigHospitalPickup] = useState(null);
  const [sigAssistantPickup, setSigAssistantPickup] = useState(null);
  const [sigValetDelivery, setSigValetDelivery] = useState(null);
  const [sigHospitalDelivery, setSigHospitalDelivery] = useState(null);
  const [sigAssistantDelivery, setSigAssistantDelivery] = useState(null);

  // Accordion / Collapsible Section States (Default closed)
  // Tiap bagian sekarang punya tab sendiri, jadi selalu terbuka
  const showAuditLogs = true;
  const showSignatures = true;
  const showUnitSigns = true;

  // Tab Navigation & Kurang Kirim Deliveries State
  const [activeTab, setActiveTab] = useState("info");
  const [kurangKirimDeliveries, setKurangKirimDeliveries] = useState([]);
  const [kurangKirimDraft, setKurangKirimDraft] = useState(null);
  const [selectedDelivery, setSelectedDelivery] = useState(null);

  // Calculate if there is a gap (kurang kirim) between kotor and bersih
  const hasGap = useMemo(() => {
    if (!details || details.length === 0) return false;
    return details.some(d => {
      const kotor = Number(d.qty_kotor || 0);
      const bersih = d.qty_bersih !== null && d.qty_bersih !== "" ? Number(d.qty_bersih) : null;
      if (bersih === null) return kotor > 0;
      return kotor > bersih;
    });
  }, [details]);

  // Set default values when open or mode changes
  useEffect(() => {
    if (!open) return;
    setActiveTab("info");
    setKurangKirimDeliveries([]);
    setKurangKirimDraft(null);
    setSelectedDelivery(null);
    setSelectedRoomId("");
    setShowAllLinens(false);
    setLinenSearch("");
    setLinenKind("SEWA");
    setOnlyFilled(false);
    setFrMsg("");
    undoRef.current = []; redoRef.current = []; setUndoInfo({ u: 0, r: 0 });
    setOpenNotes(new Set());
    setRooms([]);
    setMasterLinens([]);
    if (mode === "create") {
      setHospitalId("");
      setFormNumber("");
      setUserPickup("");
      setUserDelivery("");
      setHospitalStaffPickup("");
      setHospitalStaffDelivery("");
      setHospitalAssistantPickup("");
      setHospitalAssistantDelivery("");
      setPickupDate("");
      setDeliveryDate("");
      setStatus("PROSES");
      setNotesPickup("");
      setNotesDelivery("");
      setTotalKgValet("");
      setTotalKgAdmin("");
      setIsExpress(false);
      setDetails([]);
      setAuditLogs([]);
      setSigValetPickup(null);
      setSigHospitalPickup(null);
      setSigAssistantPickup(null);
      setSigValetDelivery(null);
      setSigHospitalDelivery(null);
      setSigAssistantDelivery(null);
    }
  }, [open, mode]);

  // Load Employees list (For dropdowns)
  useEffect(() => {
    if (!open) return;
    const fetchEmployees = async () => {
      try {
        const res = await api("/ikm/linen-transactions/employees");
        if (res.success) {
          setEmployees((prev) => {
            const byId = new Map((res.data || []).map((e) => [Number(e.employee_id), e]));
            prev.forEach((e) => {
              const key = Number(e.employee_id);
              if (!byId.has(key)) byId.set(key, e);
            });
            return Array.from(byId.values()).sort((a, b) => {
              const aIkm = Number(a.company_id) === 2 ? 0 : 1;
              const bIkm = Number(b.company_id) === 2 ? 0 : 1;
              if (aIkm !== bIkm) return aIkm - bIkm;
              return String(a.full_name || "").localeCompare(String(b.full_name || ""), "id");
            });
          });
        }
      } catch (err) {
        console.error("Gagal memuat karyawan:", err.message);
      }
    };
    fetchEmployees();
  }, [open]);

  // Load Rooms list when selected hospital changes
  useEffect(() => {
    if (!open || !hospitalId) {
      setRooms([]);
      setSelectedRoomId("");
      return;
    }
    const fetchRooms = async () => {
      try {
        const res = await api(`/ikm/linen-transactions/hospitals/${hospitalId}/rooms`);
        if (res.success) {
          setRooms(res.data);
        }
      } catch (err) {
        console.error("Gagal memuat ruangan:", err.message);
      }
    };
    fetchRooms();
  }, [open, hospitalId]);

  // Load Form Data in EDIT mode
  useEffect(() => {
    if (!open || !transactionId || mode === "create") return;

    const loadData = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await api(`/ikm/linen-transactions/${transactionId}`);
        if (res.success) {
          const { header, details, auditLogs, kurangKirimDeliveries, kurangKirimDraft, unitSign: unitSignData } = res.data;
          setUnitSign(unitSignData || { required: false, rooms: [] });
          setHospitalId(header.hospital_id || "");
          setFormNumber(header.form_number || "");
          setUserPickup(header.user_pickup || "");
          setUserDelivery(header.user_delivery || "");
          setHospitalStaffPickup(header.hospital_staff_pickup || "");
          setHospitalStaffDelivery(header.hospital_staff_delivery || "");
          setHospitalAssistantPickup(header.hospital_assistant_pickup || "");
          setHospitalAssistantDelivery(header.hospital_assistant_delivery || "");
          setPickupDate(toDatetimeLocalInput(header.pickup_date));
          setDeliveryDate(toDatetimeLocalInput(header.delivery_date));
          setStatus(header.status || "PROSES");
          setNotesPickup(header.notes_pickup || "");
          setNotesDelivery(header.notes_delivery || "");
          setTotalKgValet(header.total_kg_valet != null && header.total_kg_valet !== "" ? String(header.total_kg_valet) : "");
          setTotalKgAdmin(header.total_kg_admin != null && header.total_kg_admin !== "" ? String(header.total_kg_admin) : "");
          setIsExpress(Number(header.is_express) === 1);
          setDetails(details || []);
          setAuditLogs(auditLogs || []);
          setKurangKirimDeliveries(kurangKirimDeliveries || []);
          setKurangKirimDraft(kurangKirimDraft || null);
          setSigValetPickup(header.signature_valet_pickup || null);
          setSigHospitalPickup(header.signature_hospital_pickup || null);
          setSigAssistantPickup(header.signature_assistant_pickup || null);
          setSigValetDelivery(header.signature_valet_delivery || null);
          setSigHospitalDelivery(header.signature_hospital_delivery || null);
          setSigAssistantDelivery(header.signature_assistant_delivery || null);

          // Pastikan nama petugas (termasuk di luar company_id / sudah exit) tetap bisa ditampilkan di dropdown
          setEmployees((prev) => {
            const byId = new Map(prev.map((e) => [Number(e.employee_id), e]));
            const ensure = (id, name) => {
              if (!id) return;
              const key = Number(id);
              if (!byId.has(key) && name && name !== "-") {
                byId.set(key, { employee_id: key, full_name: name });
              }
            };
            ensure(header.user_pickup, header.pickup_by_name);
            ensure(header.user_delivery, header.delivery_by_name);
            return Array.from(byId.values()).sort((a, b) =>
              String(a.full_name || "").localeCompare(String(b.full_name || ""), "id")
            );
          });
        } else {
          throw new Error(res.message || "Gagal memuat rincian transaksi");
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [open, transactionId, mode]);

  // Fetch active linens when selected hospital changes (In both modes)
  useEffect(() => {
    if (!open || !hospitalId) {
      setMasterLinens([]);
      if (mode === "create") setDetails([]);
      return;
    }

    const loadLinens = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await api(`/ikm/linen-transactions/hospitals/${hospitalId}/linens`);
        if (res.success) {
          setMasterLinens(res.data);
          if (mode === "create") {
            setDetails([]); // Start with empty details in CREATE mode, added as rooms are selected/edited
          }
        } else {
          throw new Error(res.message || "Gagal memuat item linen RS");
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadLinens();
  }, [open, hospitalId, mode]);

  const isNullRoomId = (roomId) => roomId == null || roomId === "";

  const matchDetailRoom = (detailRoomId, targetRoomId) => {
    if (isNullRoomId(targetRoomId)) return isNullRoomId(detailRoomId);
    return Number(detailRoomId) === Number(targetRoomId);
  };

  // Total linen kotor per ruangan di transaksi ini. Badge tetap tampil walau sudah dikirim bersih / transaksi SELESAI,
  // supaya kelihatan ruangan mana saja yang terlibat.
  const roomPendingDelivery = useMemo(() => {
    const map = {};
    if (mode === "create") return map;
    details.forEach((d) => {
      if (isNullRoomId(d.room_id)) return;
      const kotor = Number(d.qty_kotor || 0);
      if (kotor > 0) map[d.room_id] = (map[d.room_id] || 0) + kotor;
    });
    return map;
  }, [details, mode]);

  const handleQtyChange = (hospitalLinenId, field, value) => {
    const targetRoomId = selectedRoomId || null;
    pushUndo(details);

    setDetails(prev => {
      const existingIdx = prev.findIndex(
        d => Number(d.hospital_linen_id) === Number(hospitalLinenId) && matchDetailRoom(d.room_id, targetRoomId)
      );

      const val = value === "" ? "" : Number(value);

      if (existingIdx > -1) {
        const updated = [...prev];
        updated[existingIdx] = { ...updated[existingIdx], [field]: val };
        return updated;
      }

      return [
        ...prev,
        {
          hospital_linen_id: Number(hospitalLinenId),
          room_id: targetRoomId ? Number(targetRoomId) : null,
          qty_kotor: field === "qty_kotor" ? val : 0,
          qty_bersih: field === "qty_bersih" ? val : null,
          notes: ""
        }
      ];
    });
  };

  const handleItemNoteChange = (hospitalLinenId, value) => {
    const targetRoomId = selectedRoomId || null;
    pushUndo(details);

    setDetails(prev => {
      const existingIdx = prev.findIndex(
        d => Number(d.hospital_linen_id) === Number(hospitalLinenId) && matchDetailRoom(d.room_id, targetRoomId)
      );

      if (existingIdx > -1) {
        const updated = [...prev];
        updated[existingIdx] = { ...updated[existingIdx], notes: value };
        return updated;
      }

      return [
        ...prev,
        {
          hospital_linen_id: Number(hospitalLinenId),
          room_id: targetRoomId ? Number(targetRoomId) : null,
          qty_kotor: 0,
          qty_bersih: null,
          notes: value
        }
      ];
    });
  };

  const roomMappedLinens = useMemo(() => {
    if (!selectedRoomId) return [];
    return masterLinens.filter(l => {
      const roomIds = String(l.room_ids || "").split(",");
      return roomIds.includes(String(selectedRoomId));
    });
  }, [masterLinens, selectedRoomId]);

  const roomHasLinenStandard = roomMappedLinens.length > 0;
  // Ruangan tanpa standar mapping otomatis tampil semua linen RS.
  // Ruangan yang sudah punya standar: default khusus ruangan, bisa toggle tampilkan semua.
  const effectiveShowAllLinens = Boolean(selectedRoomId) && (showAllLinens || !roomHasLinenStandard);

  const filteredDetails = useMemo(() => {
    if (!hospitalId || masterLinens.length === 0) return [];

    if (selectedRoomId) {
      const allowedLinens = effectiveShowAllLinens ? masterLinens : roomMappedLinens;
      const mappedIdSet = new Set(roomMappedLinens.map(l => Number(l.hospital_linen_id)));

      return allowedLinens.map(l => {
        const existing = details.find(
          d => Number(d.hospital_linen_id) === Number(l.hospital_linen_id) && matchDetailRoom(d.room_id, selectedRoomId)
        );
        return {
          hospital_linen_id: l.hospital_linen_id,
          linen_display_name: l.linen_display_name,
          ownership_type: l.ownership_type,
          is_commercial: Number(l.is_commercial) === 1,
          room_id: Number(selectedRoomId),
          qty_kotor: existing ? existing.qty_kotor : "",
          qty_bersih: existing ? (existing.qty_bersih ?? "") : "",
          notes: existing ? (existing.notes || "") : "",
          isEditable: true,
          isMappedToRoom: mappedIdSet.has(Number(l.hospital_linen_id))
        };
      });
    }

    // RS punya ruangan + "Semua Ruangan": tampilkan REKAP semua ruangan (baca saja).
    // Linen yang hanya punya data tanpa ruangan (data lama) tetap bisa diedit seperti sebelumnya.
    if (rooms.length > 0) {
      return masterLinens.map(l => {
        const rows = details.filter(d => Number(d.hospital_linen_id) === Number(l.hospital_linen_id));
        const roomRows = rows.filter(d => !isNullRoomId(d.room_id));
        const nullRow = rows.find(d => isNullRoomId(d.room_id));
        const hasBersih = rows.some(d => d.qty_bersih !== null && d.qty_bersih !== "" && d.qty_bersih !== undefined);
        const base = {
          hospital_linen_id: l.hospital_linen_id,
          linen_display_name: l.linen_display_name,
          ownership_type: l.ownership_type,
          is_commercial: Number(l.is_commercial) === 1,
          room_id: null,
          isMappedToRoom: null
        };
        if (roomRows.length === 0) {
          return {
            ...base,
            qty_kotor: nullRow ? nullRow.qty_kotor : "",
            qty_bersih: nullRow ? (nullRow.qty_bersih ?? "") : "",
            notes: nullRow ? (nullRow.notes || "") : "",
            isEditable: true
          };
        }
        return {
          ...base,
          qty_kotor: rows.reduce((a, d) => a + Number(d.qty_kotor || 0), 0),
          qty_bersih: hasBersih ? rows.reduce((a, d) => a + Number(d.qty_bersih || 0), 0) : "",
          notes: rows.map(d => d.notes).filter(Boolean).join(" · "),
          isEditable: false,
          isAggregate: true
        };
      });
    }

    // Tanpa filter ruangan: boleh isi (room_id null) — untuk RS yang tidak punya ruangan
    return masterLinens.map(l => {
      const existing = details.find(
        d => Number(d.hospital_linen_id) === Number(l.hospital_linen_id) && isNullRoomId(d.room_id)
      );

      return {
        hospital_linen_id: l.hospital_linen_id,
        linen_display_name: l.linen_display_name,
        ownership_type: l.ownership_type,
        is_commercial: Number(l.is_commercial) === 1,
        room_id: null,
        qty_kotor: existing ? existing.qty_kotor : "",
        qty_bersih: existing ? (existing.qty_bersih ?? "") : "",
        notes: existing ? (existing.notes || "") : "",
        isEditable: true,
        isMappedToRoom: null
      };
    });
  }, [masterLinens, details, selectedRoomId, hospitalId, effectiveShowAllLinens, roomMappedLinens, rooms]);

  // Pencarian hanya menyaring tampilan; qty tersimpan di `details`, tidak ikut hilang.
  const visibleDetails = useMemo(() => {
    const owned = filteredDetails.filter((d) =>
      linenKind === "SEWA" ? d.ownership_type === "SEWA" : d.ownership_type !== "SEWA"
    );
    const q = linenSearch.trim().toLowerCase();
    if (!q) return owned;
    return owned.filter(d =>
      String(d.linen_display_name || "").toLowerCase().includes(q)
    );
  }, [filteredDetails, linenSearch, linenKind]);

  if (!open) return null;

  const isFilledDetail = (d) => Number(d.qty_kotor || 0) > 0 || Number(d.qty_bersih || 0) > 0;
  const shownDetails = onlyFilled ? visibleDetails.filter(isFilledDetail) : visibleDetails;
  const itemTotals = visibleDetails.reduce((acc, d) => {
    const k = Number(d.qty_kotor || 0);
    const hasB = d.qty_bersih !== null && d.qty_bersih !== "" && d.qty_bersih !== undefined;
    const b = hasB ? Number(d.qty_bersih) : 0;
    acc.kotor += k;
    acc.bersih += b;
    if (hasB) acc.selisih += k - b;
    return acc;
  }, { kotor: 0, bersih: 0, selisih: 0 });
  // ── Mode Excel ─────────────────────────────────────────────
  const setCellValue = (detail, col, value) => {
    if (!detail?.isEditable) return;
    if (col === "n") handleItemNoteChange(detail.hospital_linen_id, value);
    else handleQtyChange(detail.hospital_linen_id, col === "k" ? "qty_kotor" : "qty_bersih", value);
  };
  const fmtSel = (v) => (v > 0 ? `-${v}` : v < 0 ? `+${Math.abs(v)}` : "0");
  const selOf = (d) => (d.qty_bersih !== null && d.qty_bersih !== "" && d.qty_bersih !== undefined ? Number(d.qty_kotor || 0) - Number(d.qty_bersih) : null);
  const selCls = (v) => (v === null ? "text-slate-300" : v > 0 ? "text-rose-600" : v < 0 ? "text-blue-600" : "text-slate-400");
  const excelColumns = [
    { key: "name", label: "Nama Linen", cls: "text-left", text: (d) => d.linen_display_name || "", tdCls: () => "font-medium text-slate-800" },
    { key: "type", label: "Tipe", cls: "w-16 text-center", text: (d) => `${d.ownership_type === "SEWA" ? "Sewa" : "RS"}${d.is_commercial ? " · K" : ""}`, tdCls: () => "text-center text-[10px] font-bold uppercase text-slate-500" },
    { key: "k", label: "Kotor", cls: "w-24 text-center text-orange-600", edit: true, kind: "int", clearValue: 0,
      text: (d) => d.qty_kotor ?? "", value: (d) => d.qty_kotor ?? "", inputCls: "text-orange-700",
      required: (d) => d.isEditable && Boolean(selectedRoomId) && !effectiveShowAllLinens,
      total: itemTotals.kotor, totalCls: "text-orange-700" },
    { key: "b", label: "Bersih", cls: "w-24 text-center text-emerald-700", edit: true, kind: "int", clearValue: "",
      text: (d) => d.qty_bersih ?? "", value: (d) => d.qty_bersih ?? "", inputCls: "text-emerald-700",
      total: itemTotals.bersih, totalCls: "text-emerald-700" },
    { key: "sel", label: "Selisih", cls: "w-20 text-center", text: (d) => { const v = selOf(d); return v === null ? "" : fmtSel(v); },
      tdCls: (d) => cn("text-center font-semibold", selCls(selOf(d))),
      total: fmtSel(itemTotals.selisih), totalCls: cn("text-center", selCls(itemTotals.selisih)) },
    { key: "n", label: "Catatan", cls: "w-[30%] text-left", edit: true, kind: "text", clearValue: "", text: (d) => d.notes || "", value: (d) => d.notes || "" },
  ];

  const doUndo = () => {
    if (!undoRef.current.length) return;
    redoRef.current.push(details);
    setDetails(undoRef.current.pop());
    syncUndoInfo();
    setFrMsg("Perubahan dibatalkan (undo).");
  };
  const doRedo = () => {
    if (!redoRef.current.length) return;
    undoRef.current.push(details);
    setDetails(redoRef.current.pop());
    syncUndoInfo();
    setFrMsg("Perubahan diulang (redo).");
  };
  const onItemsKeyDownCapture = (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === "z" && !e.shiftKey) { e.preventDefault(); doUndo(); }
    else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); doRedo(); }
  };

  const runReplace = () => {
    const find = frFind.trim();
    const repl = frReplace.trim();
    let n = 0;
    shownDetails.forEach((d) => {
      if (!d.isEditable) return;
      if (frCol === "n") {
        const cur = d.notes || "";
        if (find === "" ? cur === "" : cur.toLowerCase().includes(find.toLowerCase())) {
          const next = find === "" ? repl : cur.split(new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi")).join(repl);
          if (next !== cur) { setCellValue(d, "n", next); n++; }
        }
        return;
      }
      const raw = frCol === "k" ? d.qty_kotor : d.qty_bersih;
      const cur = raw === null || raw === undefined || raw === "" ? "" : String(Number(raw));
      const match = find === "" ? (cur === "" || cur === "0") : cur === String(Number(find));
      if (match) {
        if (repl !== "" && !(Number.isFinite(Number(repl)) && Number(repl) >= 0)) return;
        setCellValue(d, frCol, repl === "" ? (frCol === "k" ? 0 : "") : String(Math.round(Number(repl))));
        n++;
      }
    });
    setFrMsg(n ? `${n} sel diganti.` : "Tidak ada sel yang cocok.");
  };


  const selectedHospitalName = hospitals.find(h => Number(h.id) === Number(hospitalId))?.hospital_name || "-";
  const selectedHospitalBillingByKg = Number(hospitals.find(h => Number(h.id) === Number(hospitalId))?.billing_by_kg) === 1;
  const selectedHospitalAllowExpress = Number(hospitals.find(h => Number(h.id) === Number(hospitalId))?.allow_express) === 1;
  const showKgFields = selectedHospitalBillingByKg || totalKgValet !== "" || totalKgAdmin !== "";
  const selectedKgAgreementRaw = hospitals.find(h => Number(h.id) === Number(hospitalId))?.kg_agreement;
  const selectedKgAgreement =
    selectedKgAgreementRaw != null && selectedKgAgreementRaw !== "" ? Number(selectedKgAgreementRaw) : null;
  // Kg ditagihkan = kg aktual, minimal sebesar kg minimum RS; kg aktual = kg valet, kecuali kg admin lebih besar.
  // Kosong selama kg aktual belum diisi.
  const actualKgs = [totalKgValet, totalKgAdmin]
    .filter((v) => v !== "")
    .map(Number)
    .filter(Number.isFinite);
  const kgTotal = actualKgs.length ? Math.max(...actualKgs, selectedKgAgreement ?? 0) : null;
  const fmtKgLabel = (n) => `${n.toLocaleString("id-ID", { maximumFractionDigits: 2 })} Kg`;
  const showExpressField = selectedHospitalAllowExpress || isExpress;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mode !== "create" && !formNumber.trim()) return setError("Nomor Surat wajib diisi.");
    if (!hospitalId) return setError("Silakan pilih Rumah Sakit.");
    if (!userPickup) return setError("Silakan pilih Petugas IKM Pickup.");
    if (!pickupDate) return setError("Silakan masukkan Tanggal Pickup.");

    setSubmitting(true);
    setError("");
    try {
      const payload = {
        hospital_id: Number(hospitalId),
        user_pickup: Number(userPickup),
        user_delivery: userDelivery ? Number(userDelivery) : null,
        hospital_staff_pickup: hospitalStaffPickup || null,
        hospital_staff_delivery: hospitalStaffDelivery || null,
        hospital_assistant_pickup: hospitalAssistantPickup || null,
        hospital_assistant_delivery: hospitalAssistantDelivery || null,
        pickup_date: pickupDate.replace("T", " ") + ":00",
        delivery_date: deliveryDate ? deliveryDate.replace("T", " ") + ":00" : null,
        status,
        notes_pickup: notesPickup || null,
        notes_delivery: notesDelivery || null,
        total_kg_valet: totalKgValet === "" ? null : Number(totalKgValet),
        total_kg_admin: totalKgAdmin === "" ? null : Number(totalKgAdmin),
        is_express: isExpress,
        details: details.map(d => ({
          hospital_linen_id: d.hospital_linen_id,
          room_id: d.room_id ? Number(d.room_id) : null,
          qty_kotor: Number(d.qty_kotor || 0),
          qty_bersih: d.qty_bersih !== "" && d.qty_bersih !== null ? Number(d.qty_bersih) : null,
          notes: d.notes
        }))
      };

      if (mode !== "create") {
        payload.form_number = formNumber;
      }
      let res;
      if (mode === "create") {
        res = await api("/ikm/linen-transactions", {
          method: "POST",
          body: JSON.stringify(payload)
        });
      } else {
        res = await api(`/ikm/linen-transactions/${transactionId}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        });
      }

      if (res.success) {
        onSubmitSuccess(mode === "create" ? "Transaksi berhasil ditambahkan" : "Transaksi berhasil diperbarui");
        onClose();
      } else {
        throw new Error(res.message || "Gagal menyimpan transaksi");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const shell = (
      <div
        className={asPage
          ? "w-full rounded-3xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col"
          : "w-full max-w-5xl rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"}
        onClick={(e) => e.stopPropagation()}
      >

        {/* Header */}
        <div className="shrink-0 flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600">
              <HiOutlineDocumentText className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                {mode === "create" ? "Tambah Transaksi Linen IKM" : "Edit Transaksi Linen IKM"}
              </h3>
              <p className="text-xs text-slate-400">Kelola dan pantau catatan serah terima linen rumah sakit</p>
            </div>
          </div>
          {asPage ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
            >
              <HiOutlineArrowLeft className="h-4 w-4" />
              Kembali
            </button>
          ) : (
            <button onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition">
              <HiOutlineXMark className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="shrink-0 mb-5">
          <div className="grid grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-slate-100/70 p-1 md:flex md:flex-nowrap">
            {[
              { key: "info", label: "Info Transaksi", short: "Info", icon: HiOutlineDocumentText },
              { key: "items", label: "Serah Terima Linen", short: "Serah Terima", icon: HiOutlineClipboardDocumentList, badge: details.length || null },
              ...(mode === "create" ? [] : [
                { key: "ttd", label: "Tanda Tangan Serah Terima", short: "TTD Serah Terima", icon: HiOutlinePencilSquare,
                  badge: `${[sigValetPickup, sigHospitalPickup, sigAssistantPickup, sigValetDelivery, sigHospitalDelivery, sigAssistantDelivery].filter(Boolean).length}/6` },
                { key: "ttdUnit", label: "Tanda Tangan Unit", short: "TTD Unit", icon: HiOutlineBuildingOffice2,
                  badge: unitSign.rooms.length ? `${unitSign.rooms.filter(r => r.signature_nurse_pickup && r.signature_valet_pickup).length}/${unitSign.rooms.length}` : null },
                { key: "suratJalan", label: "Riwayat Surat Jalan", short: "Surat Jalan", icon: HiOutlineTruck, badge: kurangKirimDeliveries.length || null, draft: !!kurangKirimDraft },
                { key: "log", label: "Riwayat Aktivitas", short: "Aktivitas", icon: HiOutlineClock, badge: auditLogs.length || null },
              ]),
            ].map((t) => {
              const active = activeTab === t.key;
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  className={cn(
                    "flex min-w-0 items-center justify-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-all md:flex-1 md:basis-0",
                    active ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:bg-white/60 hover:text-slate-700"
                  )}
                >
                  <Icon className={cn("h-4 w-4 shrink-0", active ? "text-indigo-600" : "text-slate-400")} />
                  <span className="truncate" title={t.label}><span className="2xl:hidden">{t.short || t.label}</span><span className="hidden 2xl:inline">{t.label}</span></span>
                  {t.badge != null && (
                    <span className={cn("shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums", active ? "bg-indigo-100 text-indigo-700" : "bg-slate-200 text-slate-600")}>
                      {t.badge}
                    </span>
                  )}
                  {t.draft && (
                    <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">Draft</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: Info Transaksi Form */}
        {activeTab !== "suratJalan" && (
          <form onSubmit={handleSubmit} className={asPage ? "space-y-5 pb-4" : "flex-1 overflow-y-auto min-h-0 space-y-5 pr-1.5 pb-4"}>
            {error && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-center gap-2">
                <HiOutlineExclamationTriangle className="h-5 w-5 shrink-0" />
                {error}
              </div>
            )}

            {loading && (
              <div className="flex flex-col items-center justify-center py-20 space-y-3">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
                <p className="text-sm text-slate-500">Memuat rincian transaksi...</p>
              </div>
            )}

            {!loading && (
              <div className="space-y-5">

                {activeTab === "info" && (<>
                {/* ── SECTION 1: Info Transaksi ─────────────────────────────── */}
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <div className="flex items-center gap-2.5 bg-slate-50 border-b border-slate-200 px-4 py-2.5">
                    <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
                      <HiOutlineDocumentText className="h-3.5 w-3.5" />
                    </div>
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">Info Transaksi</span>
                  </div>
                  <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4">

                    {/* Hospital */}
                    <label className="text-sm text-slate-600">
                      <span className="mb-1 block text-xs font-semibold text-slate-500">Rumah Sakit <strong className="text-rose-500">*</strong></span>
                      {mode === "create" ? (
                        <select
                          value={hospitalId}
                          onChange={(e) => setHospitalId(e.target.value)}
                          required
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                        >
                          <option value="">Pilih Rumah Sakit</option>
                          {hospitals.map(h => (
                            <option key={h.id} value={h.id}>{h.hospital_name}</option>
                          ))}
                        </select>
                      ) : (
                        <div className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-800">
                          {selectedHospitalName}
                        </div>
                      )}
                    </label>

                    {/* Form Number */}
                    <label className="text-sm text-slate-600">
                      <span className="mb-1 block text-xs font-semibold text-slate-500">Nomor Surat</span>
                      {mode === "create" ? (
                        <div className="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-400 italic select-none">
                          Dibuat otomatis oleh sistem
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={formNumber}
                          disabled
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-mono font-semibold text-slate-700 outline-none"
                        />
                      )}
                    </label>

                    {/* Status */}
                    <label className="text-sm text-slate-600">
                      <span className="mb-1 block text-xs font-semibold text-slate-500">Status</span>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                      >
                        <option value="PROSES">PROSES — Kotor Diterima</option>
                        <option value="SELESAI">SELESAI — Bersih Dikirim</option>
                      </select>
                    </label>
                  </div>
                </div>

                {/* ── SECTION 2: Serah Terima — split dua kolom ────────────── */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                  {/* Pickup card */}
                  <div className="rounded-2xl border border-orange-200 bg-orange-50/30 overflow-hidden">
                    <div className="flex items-center gap-2.5 bg-orange-50 border-b border-orange-200 px-4 py-2.5">
                      <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
                        <HiOutlineUser className="h-3.5 w-3.5" />
                      </div>
                      <span className="text-xs font-bold text-orange-700 uppercase tracking-wide">Linen Kotor — Pickup</span>
                    </div>
                    <div className="p-4 space-y-3">
                      <label className="block text-sm text-slate-600">
                        <span className="mb-1 flex items-center text-xs font-semibold text-slate-500">
                          <span>Petugas IKM <strong className="text-rose-500">*</strong></span>
                          {mode !== "create" && renderSignatureStatus(sigValetPickup)}
                        </span>
                        <EmployeeSearchSelect
                          value={userPickup}
                          onChange={setUserPickup}
                          employees={employees}
                          placeholder="Cari / pilih Petugas IKM"
                          required
                          accent="orange"
                        />
                      </label>
                      <label className="block text-sm text-slate-600">
                        <span className="mb-1 flex items-center text-xs font-semibold text-slate-500">
                          <span>Petugas RS</span>
                          {mode !== "create" && renderSignatureStatus(sigHospitalPickup)}
                        </span>
                        <input
                          type="text"
                          value={hospitalStaffPickup}
                          onChange={(e) => setHospitalStaffPickup(e.target.value)}
                          placeholder="Nama petugas RS saat pickup..."
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                        />
                      </label>
                      <label className="block text-sm text-slate-600">
                        <span className="mb-1 flex items-center text-xs font-semibold text-slate-500">
                          <span>Perawat RS</span>
                          {mode !== "create" && renderSignatureStatus(sigAssistantPickup)}
                        </span>
                        <input
                          type="text"
                          value={hospitalAssistantPickup}
                          onChange={(e) => setHospitalAssistantPickup(e.target.value)}
                          placeholder="Nama perawat RS saat pickup..."
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                        />
                      </label>
                      <label className="block text-sm text-slate-600">
                        <span className="mb-1 block text-xs font-semibold text-slate-500">Tanggal Pickup <strong className="text-rose-500">*</strong></span>
                        <input
                          type="datetime-local"
                          required
                          value={pickupDate}
                          onChange={(e) => setPickupDate(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Delivery card */}
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/30 overflow-hidden">
                    <div className="flex items-center gap-2.5 bg-emerald-50 border-b border-emerald-200 px-4 py-2.5">
                      <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                        <HiOutlineUser className="h-3.5 w-3.5" />
                      </div>
                      <span className="text-xs font-bold text-emerald-700 uppercase tracking-wide">Linen Bersih — Pengiriman</span>
                    </div>
                    <div className="p-4 space-y-3">
                      <label className="block text-sm text-slate-600">
                        <span className="mb-1 flex items-center text-xs font-semibold text-slate-500">
                          <span>Petugas IKM</span>
                          {mode !== "create" && renderSignatureStatus(sigValetDelivery)}
                        </span>
                        <EmployeeSearchSelect
                          value={userDelivery}
                          onChange={setUserDelivery}
                          employees={employees}
                          placeholder="Cari / pilih Petugas IKM (Opsional)"
                          accent="emerald"
                          allowClear
                        />
                      </label>
                      <label className="block text-sm text-slate-600">
                        <span className="mb-1 flex items-center text-xs font-semibold text-slate-500">
                          <span>Petugas RS</span>
                          {mode !== "create" && renderSignatureStatus(sigHospitalDelivery)}
                        </span>
                        <input
                          type="text"
                          value={hospitalStaffDelivery}
                          onChange={(e) => setHospitalStaffDelivery(e.target.value)}
                          placeholder="Nama petugas RS saat delivery..."
                          className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                        />
                      </label>
                      <label className="block text-sm text-slate-600">
                        <span className="mb-1 flex items-center text-xs font-semibold text-slate-500">
                          <span>Perawat RS</span>
                          {mode !== "create" && renderSignatureStatus(sigAssistantDelivery)}
                        </span>
                        <input
                          type="text"
                          value={hospitalAssistantDelivery}
                          onChange={(e) => setHospitalAssistantDelivery(e.target.value)}
                          placeholder="Nama perawat RS saat delivery..."
                          className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                        />
                      </label>
                      <label className="block text-sm text-slate-600">
                        <span className="mb-1 block text-xs font-semibold text-slate-500">Tanggal Pengantaran</span>
                        <input
                          type="datetime-local"
                          value={deliveryDate}
                          onChange={(e) => setDeliveryDate(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* ── SECTION 3: Catatan ────────────────────────────────────── */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block text-sm text-slate-600">
                    <span className="mb-1 block text-xs font-semibold text-slate-500">Catatan Pickup</span>
                    <textarea
                      value={notesPickup}
                      onChange={(e) => setNotesPickup(e.target.value)}
                      placeholder="Tulis catatan saat pickup..."
                      rows={2}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 resize-y"
                    />
                  </label>
                  <label className="block text-sm text-slate-600">
                    <span className="mb-1 block text-xs font-semibold text-slate-500">Catatan Delivery</span>
                    <textarea
                      value={notesDelivery}
                      onChange={(e) => setNotesDelivery(e.target.value)}
                      placeholder="Tulis catatan saat delivery..."
                      rows={2}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 resize-y"
                    />
                  </label>
                </div>

                {(showKgFields || showExpressField) && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 space-y-3">
                    <p className="text-xs font-bold text-amber-900 uppercase tracking-wide">Kilogram &amp; Express</p>
                    <div className={cn("grid grid-cols-1 gap-3", showKgFields && showExpressField ? "md:grid-cols-3" : "md:grid-cols-2")}>
                      {showKgFields && (
                        <>
                          <label className="block text-sm text-slate-600">
                            <span className="mb-1 block text-xs font-semibold text-slate-500">Perhitungan Valet bersama RS</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={totalKgValet}
                              onChange={(e) => setTotalKgValet(e.target.value)}
                              placeholder="Opsional"
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
                            />
                          </label>
                          <label className="block text-sm text-slate-600">
                            <span className="mb-1 block text-xs font-semibold text-slate-500">Perhitungan Admin IKM</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={totalKgAdmin}
                              onChange={(e) => setTotalKgAdmin(e.target.value)}
                              placeholder="Opsional — tidak terlihat di Sistem Linen Valet dan RS"
                              className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                            />
                          </label>
                        </>
                      )}
                      {showExpressField && (
                        <label className="flex items-center gap-2 mt-6 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={isExpress}
                            onChange={(e) => setIsExpress(e.target.checked)}
                            className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                          />
                          <span className="text-sm font-semibold text-slate-700">Express (harga digandakan)</span>
                        </label>
                      )}
                    </div>
                    {showKgFields && totalKgValet !== "" && totalKgAdmin !== "" && Number(totalKgValet) !== Number(totalKgAdmin) && (
                      <p className="text-xs font-semibold text-rose-600">
                        Selisih kg: {(Number(totalKgAdmin) - Number(totalKgValet)).toLocaleString("id-ID", { maximumFractionDigits: 2 })}
                        {" "}(Admin − Valet)
                      </p>
                    )}
                    {selectedHospitalBillingByKg && (
                      <div className="grid grid-cols-2 gap-3 rounded-xl border border-amber-200 bg-white px-3 py-2.5">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Kg Minimum</p>
                          <p className="text-sm font-semibold text-slate-700">
                            {selectedKgAgreement != null ? fmtKgLabel(selectedKgAgreement) : "Tidak ada"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Total Kg Ditagihkan</p>
                          <p className="text-sm font-bold text-amber-900">
                            {kgTotal != null ? fmtKgLabel(kgTotal) : "—"}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                </>)}

                {activeTab === "items" && (<div onKeyDownCapture={onItemsKeyDownCapture} tabIndex={-1} className="outline-none">
                {/* ── SECTION 4: Serah Terima Linen (input item) ───────────────── */}
                {!hospitalId ? (
                  <EmptyTab icon={HiOutlineClipboardDocumentList} title="Pilih Rumah Sakit dulu" text="Pilih Rumah Sakit di tab Info Transaksi untuk menampilkan daftar linen." />
                ) : (
                <div className="rounded-2xl border border-slate-200 bg-white">
                  {/* Toolbar */}
                  <div className="space-y-3 rounded-t-2xl border-b border-slate-100 bg-slate-50/60 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex rounded-xl border border-slate-200 bg-white p-0.5">
                        {[["SEWA", "Linen Sewa"], ["CUCI", "Linen RS"]].map(([k, lbl]) => {
                          const n = filteredDetails.filter((d) => k === "SEWA" ? d.ownership_type === "SEWA" : d.ownership_type !== "SEWA").length;
                          return (
                            <button
                              key={k}
                              type="button"
                              onClick={() => setLinenKind(k)}
                              className={cn(
                                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                                linenKind === k ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-50"
                              )}
                            >
                              {lbl}
                              <span className={cn("rounded-full px-1.5 text-[10px] font-bold", linenKind === k ? "bg-white/20" : "bg-slate-100 text-slate-500")}>{n}</span>
                            </button>
                          );
                        })}
                      </div>
                      <RoomStatusSelect
                        value={selectedRoomId}
                        onChange={(id) => {
                          setSelectedRoomId(id);
                          setShowAllLinens(false);
                        }}
                        rooms={rooms}
                        roomStatus={roomPendingDelivery}
                      />
                      <div className="relative min-w-[12rem] flex-1">
                        <HiOutlineMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={linenSearch}
                          onChange={(e) => setLinenSearch(e.target.value)}
                          placeholder="Cari nama linen..."
                          className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-8 text-xs text-slate-700 outline-none placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                        />
                        {linenSearch && (
                          <button
                            type="button"
                            onClick={() => setLinenSearch("")}
                            title="Hapus pencarian"
                            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                          >
                            <HiOutlineXMark className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      <div className="flex rounded-xl border border-slate-200 bg-white p-0.5">
                        {[[false, "Semua"], [true, "Terisi"]].map(([v, lbl]) => (
                          <button
                            key={lbl}
                            type="button"
                            onClick={() => setOnlyFilled(v)}
                            className={cn(
                              "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                              onlyFilled === v ? "bg-slate-800 text-white" : "text-slate-600 hover:bg-slate-50"
                            )}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex rounded-xl border border-slate-200 bg-white p-0.5">
                        {[["list", "Daftar", HiOutlineListBullet], ["excel", "Excel", HiOutlineTableCells]].map(([v, lbl, Ic]) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => changeItemView(v)}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                              itemView === v ? (v === "excel" ? "bg-emerald-600 text-white" : "bg-slate-800 text-white") : "text-slate-600 hover:bg-slate-50"
                            )}
                          >
                            <Ic className="h-4 w-4" />
                            {lbl}
                          </button>
                        ))}
                      </div>
                      {itemView === "excel" && (
                        <button
                          type="button"
                          onClick={() => { setFrOpen((o) => !o); setFrMsg(""); }}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition",
                            frOpen ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          )}
                        >
                          <HiOutlineArrowsRightLeft className="h-4 w-4" />
                          Cari &amp; Ganti
                        </button>
                      )}
                      <div className="flex rounded-xl border border-slate-200 bg-white p-0.5">
                        <button type="button" onClick={doUndo} disabled={!undoInfo.u} title="Urungkan (Ctrl+Z)" className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40">
                          <HiOutlineArrowUturnLeft className="h-4 w-4" /> Undo
                        </button>
                        <button type="button" onClick={doRedo} disabled={!undoInfo.r} title="Ulangi (Ctrl+Y)" className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40">
                          <HiOutlineArrowUturnRight className="h-4 w-4" /> Redo
                        </button>
                      </div>
                      {frMsg && <span className="text-[11px] font-semibold text-emerald-700">{frMsg}</span>}
                    </div>
                    {itemView === "excel" && frOpen && (
                      <div className="flex flex-wrap items-end gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                        <label className="space-y-1">
                          <span className="block text-[10px] font-bold uppercase text-slate-500">Kolom</span>
                          <select value={frCol} onChange={(e) => setFrCol(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none focus:border-emerald-400">
                            <option value="k">Kotor</option>
                            <option value="b">Bersih</option>
                            <option value="n">Catatan</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="block text-[10px] font-bold uppercase text-slate-500">Cari</span>
                          <input value={frFind} onChange={(e) => setFrFind(e.target.value)} placeholder={frCol === "n" ? "teks (kosong = sel kosong)" : "angka (kosong = 0/kosong)"} className="w-44 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none focus:border-emerald-400" />
                        </label>
                        <label className="space-y-1">
                          <span className="block text-[10px] font-bold uppercase text-slate-500">Ganti dengan</span>
                          <input value={frReplace} onChange={(e) => setFrReplace(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); runReplace(); } }} placeholder={frCol === "n" ? "teks baru" : "angka baru"} className="w-44 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs outline-none focus:border-emerald-400" />
                        </label>
                        <button type="button" onClick={runReplace} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700">
                          Ganti Semua
                        </button>
                        <span className="text-[11px] text-slate-500">Berlaku untuk baris yang sedang tampil (ikut filter &amp; pencarian).</span>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span>
                          {!selectedRoomId
                            ? (rooms.length ? "Rekap semua ruangan — linen yang sudah diisi per ruangan hanya bisa diubah dari ruangannya" : "Semua linen RS")
                            : !roomHasLinenStandard ? "Menampilkan semua linen RS"
                              : effectiveShowAllLinens ? "Semua linen RS" : "Linen khusus ruangan ini"}
                        </span>
                        {selectedRoomId && roomHasLinenStandard && (
                          <label className="inline-flex cursor-pointer select-none items-center gap-1.5 text-slate-600">
                            <input
                              type="checkbox"
                              checked={showAllLinens}
                              onChange={(e) => setShowAllLinens(e.target.checked)}
                              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            Tampilkan semua linen
                          </label>
                        )}
                        <span className="hidden text-slate-400 md:inline">
                          {itemView === "excel"
                            ? "Tips: ← ↑ → ↓ pindah sel · Enter turun · Ctrl+V tempel blok dari Excel"
                            : "Tips: tekan Enter / ↑ ↓ untuk pindah baris"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                        <span className="rounded-lg bg-orange-50 px-2 py-1 text-orange-700">Kotor {itemTotals.kotor}</span>
                        <span className="rounded-lg bg-emerald-50 px-2 py-1 text-emerald-700">Bersih {itemTotals.bersih}</span>
                        <span className={cn("rounded-lg px-2 py-1", itemTotals.selisih > 0 ? "bg-rose-50 text-rose-700" : itemTotals.selisih < 0 ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-500")}>
                          {itemTotals.selisih > 0 ? `Kurang ${itemTotals.selisih}` : itemTotals.selisih < 0 ? `Lebih ${Math.abs(itemTotals.selisih)}` : "Selisih 0"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {itemView === "excel" ? (
                    <ExcelItemGrid
                      rows={shownDetails}
                      columns={excelColumns}
                      onSet={setCellValue}
                      rowKey={(d) => d.id || d.hospital_linen_id}
                      isRowEditable={(d) => !!d.isEditable}
                      emptyText={linenSearch.trim() ? `Tidak ada linen yang cocok dengan "${linenSearch.trim()}".` : onlyFilled ? "Belum ada linen yang diisi." : "Tidak ada baris."}
                      onInfo={setFrMsg}
                    />
                  ) : (<>
                  {/* Header kolom */}
                  <div className={cn(ITEM_GRID, "sticky top-0 z-10 border-b border-slate-100 bg-white/95 px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 backdrop-blur")}>
                    <span className="text-center">No</span>
                    <span>Nama Linen</span>
                    <span className="text-center text-orange-500">Kotor</span>
                    <span className="text-center text-emerald-600">Bersih</span>
                    <span className="text-center">Selisih</span>
                    <span className="text-center">Ket</span>
                  </div>

                  {/* Baris item */}
                  <div ref={itemListRef} className="divide-y divide-slate-100">
                    {shownDetails.map((detail, index) => {
                      const kotor = Number(detail.qty_kotor || 0);
                      const bersih = detail.qty_bersih !== null && detail.qty_bersih !== "" && detail.qty_bersih !== undefined ? Number(detail.qty_bersih) : null;
                      const selisih = bersih !== null ? kotor - bersih : null;
                      const filled = kotor > 0 || (bersih !== null && bersih > 0);
                      const key = detail.hospital_linen_id;
                      const noteOpen = openNotes.has(key) || !!detail.notes;
                      const qtyCls = (tone) => cn(
                        "h-8 w-full rounded-lg border text-center text-sm font-bold tabular-nums outline-none transition [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
                        !detail.isEditable
                          ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500"
                          : tone === "k"
                            ? "border-slate-200 bg-white text-orange-700 placeholder:text-slate-300 focus:border-orange-400 focus:bg-orange-50/40 focus:ring-2 focus:ring-orange-100"
                            : "border-slate-200 bg-white text-emerald-700 placeholder:text-slate-300 focus:border-emerald-400 focus:bg-emerald-50/40 focus:ring-2 focus:ring-emerald-100"
                      );
                      return (
                        <div key={detail.id || key} className={cn("border-l-2 px-4 py-1.5 transition-colors", filled ? "border-l-indigo-400 bg-indigo-50/40" : "border-l-transparent hover:bg-slate-50")}>
                          <div className={ITEM_GRID}>
                            <span className="text-center text-xs tabular-nums text-slate-400">{index + 1}</span>
                            <div className="flex min-w-0 items-center gap-2">
                              <p className={cn("truncate text-sm", filled ? "font-semibold text-slate-900" : "font-medium text-slate-700")} title={detail.linen_display_name}>
                                {detail.linen_display_name}
                              </p>
                              <div className="flex shrink-0 items-center gap-1">
                                <span className={cn(
                                  "rounded px-1.5 text-[9px] font-bold uppercase",
                                  detail.ownership_type === "SEWA" ? "bg-purple-50 text-purple-700" : "bg-teal-50 text-teal-700"
                                )}>
                                  {detail.ownership_type === "SEWA" ? "Sewa" : "RS"}
                                </span>
                                {detail.is_commercial && <span className="rounded bg-amber-50 px-1.5 text-[9px] font-bold uppercase text-amber-700">Komersil</span>}
                                {effectiveShowAllLinens && detail.isMappedToRoom === false && <span className="text-[10px] text-slate-400">luar standar</span>}
                              </div>
                            </div>
                            <input
                              type="number"
                              min="0"
                              inputMode="numeric"
                              data-row={index}
                              data-col="k"
                              disabled={!detail.isEditable}
                              required={detail.isEditable && Boolean(selectedRoomId) && !effectiveShowAllLinens}
                              placeholder="—"
                              value={detail.qty_kotor}
                              onFocus={(e) => e.target.select()}
                              onWheel={(e) => e.currentTarget.blur()}
                              onKeyDown={(e) => moveQtyFocus(e, index, "k")}
                              onChange={(e) => handleQtyChange(key, "qty_kotor", e.target.value)}
                              className={qtyCls("k")}
                            />
                            <input
                              type="number"
                              min="0"
                              inputMode="numeric"
                              data-row={index}
                              data-col="b"
                              disabled={!detail.isEditable}
                              placeholder="—"
                              value={detail.qty_bersih ?? ""}
                              onFocus={(e) => e.target.select()}
                              onWheel={(e) => e.currentTarget.blur()}
                              onKeyDown={(e) => moveQtyFocus(e, index, "b")}
                              onChange={(e) => handleQtyChange(key, "qty_bersih", e.target.value)}
                              className={qtyCls("b")}
                            />
                            <span className={cn(
                              "text-center text-xs font-bold tabular-nums",
                              selisih === null ? "text-slate-300"
                                : selisih > 0 ? "text-rose-600"
                                  : selisih < 0 ? "text-blue-600" : "text-slate-400"
                            )}>
                              {selisih === null ? "—" : selisih > 0 ? `-${selisih}` : selisih < 0 ? `+${Math.abs(selisih)}` : "0"}
                            </span>
                            <button
                              type="button"
                              disabled={!detail.isEditable && !detail.notes}
                              onClick={() => setOpenNotes((prev) => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; })}
                              title={detail.notes ? "Lihat catatan" : "Tambah catatan"}
                              className={cn(
                                "mx-auto flex h-8 w-8 items-center justify-center rounded-lg transition disabled:opacity-30",
                                detail.notes ? "bg-amber-50 text-amber-600" : "text-slate-300 hover:bg-slate-100 hover:text-slate-500"
                              )}
                            >
                              <HiOutlineChatBubbleLeftEllipsis className="h-4 w-4" />
                            </button>
                          </div>
                          {noteOpen && (
                            <div className={cn(ITEM_GRID, "mt-1.5")}>
                              <span />
                              <input
                                type="text"
                                disabled={!detail.isEditable}
                                value={detail.notes || ""}
                                onChange={(e) => handleItemNoteChange(key, e.target.value)}
                                placeholder="Catatan item..."
                                className="col-span-4 w-full rounded-lg border border-amber-200 bg-amber-50/40 px-3 py-1.5 text-xs text-slate-700 outline-none placeholder:text-slate-400 focus:border-amber-400 focus:ring-2 focus:ring-amber-100 disabled:cursor-not-allowed disabled:bg-slate-100"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {shownDetails.length === 0 && (
                      <div className="px-4 py-10 text-center text-sm italic text-slate-400">
                        {linenSearch.trim()
                          ? `Tidak ada linen yang cocok dengan "${linenSearch.trim()}".`
                          : onlyFilled
                            ? "Belum ada linen yang diisi."
                            : selectedRoomId
                              ? "Tidak ada item linen aktif untuk ruangan ini."
                              : "Rumah sakit ini belum dikonfigurasi memiliki item linen aktif."}
                      </div>
                    )}
                  </div>
                  </>)}
                </div>
                )}

                </div>)}

                {activeTab === "ttd" && (<>
                {/* ── SECTION 6: Tanda Tangan Serah Terima ─────────────────────────── */}
                {mode !== "create" && (
                  <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <div
                    className={cn(
                      "flex items-center justify-between bg-slate-50 px-4 py-2.5 ",
                      showSignatures && "border-b border-slate-200"
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
                        <HiOutlinePencilSquare className="h-3.5 w-3.5" />
                      </div>
                      <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">Tanda Tangan Serah Terima</span>
                      <span className="rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold px-2 py-0.5">
                        {[sigValetPickup, sigHospitalPickup, sigAssistantPickup, sigValetDelivery, sigHospitalDelivery, sigAssistantDelivery].filter(Boolean).length} / 6 Terverifikasi
                      </span>
                    </div>
                  </div>

                  {showSignatures && (
                    <div className="p-4 space-y-5 animate-fade-in bg-white">
                      
                      {/* Proses 1: Pengambilan Linen Kotor */}
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 border-b border-amber-100 pb-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-amber-100 text-amber-700 font-bold text-xs">1</span>
                          <h4 className="text-xs font-bold text-amber-800 uppercase tracking-wide">Pengambilan Linen Kotor</h4>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          
                          {/* 1. Petugas IKM */}
                          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-2 text-center flex flex-col justify-between">
                            <div>
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Petugas IKM</span>
                              <span className="text-xs font-bold text-slate-800 block truncate mt-0.5">
                                {userPickup ? employeeMap.get(Number(userPickup)) || `Karyawan #${userPickup}` : "—"}
                              </span>
                            </div>
                            <div className="h-24 w-full rounded-lg border border-slate-200 bg-white flex items-center justify-center overflow-hidden p-1 shadow-inner">
                              {sigValetPickup ? (
                                <img src={getSignatureUrl(sigValetPickup)} alt="TTD Petugas IKM Pickup" className="max-h-full max-w-full object-contain" />
                              ) : (
                                <span className="text-[11px] text-slate-400 italic">Belum Tanda Tangan</span>
                              )}
                            </div>
                            <div className="flex justify-center">
                              {renderSignatureStatus(sigValetPickup)}
                            </div>
                          </div>

                          {/* 2. Petugas RS */}
                          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-2 text-center flex flex-col justify-between">
                            <div>
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Petugas RS</span>
                              <span className="text-xs font-bold text-slate-800 block truncate mt-0.5">
                                {hospitalStaffPickup || "—"}
                              </span>
                            </div>
                            <div className="h-24 w-full rounded-lg border border-slate-200 bg-white flex items-center justify-center overflow-hidden p-1 shadow-inner">
                              {sigHospitalPickup ? (
                                <img src={getSignatureUrl(sigHospitalPickup)} alt="TTD Petugas RS Pickup" className="max-h-full max-w-full object-contain" />
                              ) : (
                                <span className="text-[11px] text-slate-400 italic">Belum Tanda Tangan</span>
                              )}
                            </div>
                            <div className="flex justify-center">
                              {renderSignatureStatus(sigHospitalPickup)}
                            </div>
                          </div>

                          {/* 3. Perawat RS */}
                          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-2 text-center flex flex-col justify-between">
                            <div>
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Perawat RS</span>
                              <span className="text-xs font-bold text-slate-800 block truncate mt-0.5">
                                {hospitalAssistantPickup || "—"}
                              </span>
                            </div>
                            <div className="h-24 w-full rounded-lg border border-slate-200 bg-white flex items-center justify-center overflow-hidden p-1 shadow-inner">
                              {sigAssistantPickup ? (
                                <img src={getSignatureUrl(sigAssistantPickup)} alt="TTD Perawat RS Pickup" className="max-h-full max-w-full object-contain" />
                              ) : (
                                <span className="text-[11px] text-slate-400 italic">Belum Tanda Tangan</span>
                              )}
                            </div>
                            <div className="flex justify-center">
                              {renderSignatureStatus(sigAssistantPickup)}
                            </div>
                          </div>

                        </div>
                      </div>

                      {/* Proses 2: Pengiriman Linen Bersih */}
                      <div className="space-y-3 pt-2">
                        <div className="flex items-center gap-2 border-b border-emerald-100 pb-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-emerald-100 text-emerald-700 font-bold text-xs">2</span>
                          <h4 className="text-xs font-bold text-emerald-800 uppercase tracking-wide">Pengiriman Linen Bersih</h4>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          
                          {/* 1. Petugas IKM */}
                          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-2 text-center flex flex-col justify-between">
                            <div>
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Petugas IKM</span>
                              <span className="text-xs font-bold text-slate-800 block truncate mt-0.5">
                                {userDelivery ? employeeMap.get(Number(userDelivery)) || `Karyawan #${userDelivery}` : "—"}
                              </span>
                            </div>
                            <div className="h-24 w-full rounded-lg border border-slate-200 bg-white flex items-center justify-center overflow-hidden p-1 shadow-inner">
                              {sigValetDelivery ? (
                                <img src={getSignatureUrl(sigValetDelivery)} alt="TTD Petugas IKM Delivery" className="max-h-full max-w-full object-contain" />
                              ) : (
                                <span className="text-[11px] text-slate-400 italic">Belum Tanda Tangan</span>
                              )}
                            </div>
                            <div className="flex justify-center">
                              {renderSignatureStatus(sigValetDelivery)}
                            </div>
                          </div>

                          {/* 2. Petugas RS */}
                          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-2 text-center flex flex-col justify-between">
                            <div>
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Petugas RS</span>
                              <span className="text-xs font-bold text-slate-800 block truncate mt-0.5">
                                {hospitalStaffDelivery || "—"}
                              </span>
                            </div>
                            <div className="h-24 w-full rounded-lg border border-slate-200 bg-white flex items-center justify-center overflow-hidden p-1 shadow-inner">
                              {sigHospitalDelivery ? (
                                <img src={getSignatureUrl(sigHospitalDelivery)} alt="TTD Petugas RS Delivery" className="max-h-full max-w-full object-contain" />
                              ) : (
                                <span className="text-[11px] text-slate-400 italic">Belum Tanda Tangan</span>
                              )}
                            </div>
                            <div className="flex justify-center">
                              {renderSignatureStatus(sigHospitalDelivery)}
                            </div>
                          </div>

                          {/* 3. Perawat RS */}
                          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-2 text-center flex flex-col justify-between">
                            <div>
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Perawat RS</span>
                              <span className="text-xs font-bold text-slate-800 block truncate mt-0.5">
                                {hospitalAssistantDelivery || "—"}
                              </span>
                            </div>
                            <div className="h-24 w-full rounded-lg border border-slate-200 bg-white flex items-center justify-center overflow-hidden p-1 shadow-inner">
                              {sigAssistantDelivery ? (
                                <img src={getSignatureUrl(sigAssistantDelivery)} alt="TTD Perawat RS Delivery" className="max-h-full max-w-full object-contain" />
                              ) : (
                                <span className="text-[11px] text-slate-400 italic">Belum Tanda Tangan</span>
                              )}
                            </div>
                            <div className="flex justify-center">
                              {renderSignatureStatus(sigAssistantDelivery)}
                            </div>
                          </div>

                        </div>
                      </div>

                    </div>
                  )}
                </div>
              )}

                </>)}

                {activeTab === "ttdUnit" && (<>
                {unitSign.rooms.length === 0 && (
                  <EmptyTab icon={HiOutlinePencilSquare} title="Belum ada TTD per unit" text="TTD per ruangan dari Linen Monitoring System akan tampil di sini." />
                )}
                {/* ── TTD Serah Terima per Unit (ruangan) ─────────────────────── */}
                {mode !== "create" && unitSign.rooms.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                    <div
                      className={cn(
                        "flex items-center justify-between bg-slate-50 px-4 py-2.5 ",
                        showUnitSigns && "border-b border-slate-200"
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
                          <HiOutlinePencilSquare className="h-3.5 w-3.5" />
                        </div>
                        <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">TTD Serah Terima per Unit</span>
                        <span className="rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold px-2 py-0.5">
                          {unitSign.rooms.filter(r => r.signature_valet_pickup && r.signature_nurse_pickup).length} / {unitSign.rooms.length} Pickup
                        </span>
                        <span className="rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-0.5">
                          {unitSign.rooms.filter(r => r.signature_valet_delivery && r.signature_nurse_delivery).length} / {unitSign.rooms.length} Delivery
                        </span>
                      </div>
                    </div>
                    {showUnitSigns && (
                    <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-3">
                      {unitSign.rooms.map((r) => (
                        <div key={r.room_id} className="rounded-xl border border-slate-200 p-3 space-y-2">
                          <p className="text-sm font-bold text-slate-800">{r.room_name}</p>
                          <div className="grid grid-cols-2 gap-2">
                            {[
                              ["Pickup (Kotor)", r.nurse_name_pickup, r.signature_valet_pickup, r.signature_nurse_pickup, r.signed_pickup_at],
                              ["Delivery (Bersih)", r.nurse_name_delivery, r.signature_valet_delivery, r.signature_nurse_delivery, r.signed_delivery_at],
                            ].map(([label, nurse, sigValet, sigNurse, at]) => (
                              <div key={label} className={`rounded-lg border p-2 space-y-1.5 ${sigNurse && sigValet ? "border-emerald-200 bg-emerald-50/40" : "border-slate-200 bg-slate-50"}`}>
                                <p className="text-[10px] font-bold uppercase text-slate-500">{label}</p>
                                {sigNurse && sigValet ? (
                                  <>
                                    <div className="grid grid-cols-2 gap-1.5">
                                      {[["Valet", sigValet], ["Perawat", sigNurse]].map(([who, sig]) => (
                                        <div key={who} className="flex flex-col items-center rounded border border-slate-200 bg-white p-1">
                                          <span className="text-[9px] font-bold uppercase text-slate-400">{who}</span>
                                          <img src={getSignatureUrl(sig)} alt={`TTD ${who}`} className="h-9 object-contain" />
                                        </div>
                                      ))}
                                    </div>
                                    <p className="text-[11px] font-semibold text-slate-700 truncate">{nurse}</p>
                                    {at && <p className="text-[10px] text-slate-400">{new Date(at).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>}
                                  </>
                                ) : (
                                  <p className="text-[11px] italic text-slate-400">Belum TTD</p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    )}
                  </div>
                )}

                </>)}

                {activeTab === "log" && (<>
                {auditLogs.length === 0 && (
                  <EmptyTab icon={HiOutlineClock} title="Belum ada aktivitas" text="Perubahan pada transaksi ini akan tercatat di sini." />
                )}
                {/* ── SECTION 5: Riwayat Audit ─────────────────────────────── */}
                {mode !== "create" && auditLogs.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/50 overflow-hidden">
                    <div
                      className={cn(
                        "flex items-center justify-between bg-slate-50 px-4 py-2.5 ",
                        showAuditLogs && "border-b border-slate-200"
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-200 text-slate-600">
                          <HiOutlineClock className="h-3.5 w-3.5" />
                        </div>
                        <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">Riwayat Perubahan</span>
                        <span className="rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold px-2 py-0.5">{auditLogs.length}</span>
                      </div>
                    </div>
                    {showAuditLogs && (
                      <div className="p-4 space-y-4 divide-y divide-slate-100 bg-white animate-fade-in">
                        {/* Render Group: TTD per Unit (dari LMS) */}
                        {categorizedLogs.TTD_UNIT.length > 0 && (
                          <div className="space-y-2">
                            <h4 className="text-[10px] font-bold text-teal-700 uppercase tracking-wider">TTD per Unit</h4>
                            <div className="space-y-1.5 pl-1">
                              {categorizedLogs.TTD_UNIT.map((item) => (
                                <div key={item.id} className="text-[11px] flex flex-wrap items-center gap-1.5 leading-relaxed">
                                  <span className="text-slate-400 font-medium">{item.dateStr}</span>
                                  <span className="text-slate-300 font-bold">•</span>
                                  <span className="text-slate-700 font-bold">{item.fullName}</span>
                                  <span className="text-slate-300 font-bold">•</span>
                                  <span className="text-slate-600 font-medium">{item.changeText}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Render Group 1: PICKUP_KOTOR */}
                        {categorizedLogs.PICKUP_KOTOR.length > 0 && (
                          <div className="space-y-2">
                            <h4 className="text-[10px] font-bold text-teal-700 uppercase tracking-wider">Pickup Linen Kotor</h4>
                            <div className="space-y-1.5 pl-1">
                              {categorizedLogs.PICKUP_KOTOR.map((item) => (
                                <div key={item.id} className="text-[11px] flex flex-wrap items-center gap-1.5 leading-relaxed">
                                  <span className="text-slate-400 font-medium">{item.dateStr}</span>
                                  <span className="text-slate-300 font-bold">•</span>
                                  <span className="text-slate-700 font-bold">{item.fullName}</span>
                                  <span className="text-slate-300 font-bold">•</span>
                                  <span className="text-slate-600 font-medium">{item.changeText}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Render Group 2: DELIVERY_BERSIH */}
                        {categorizedLogs.DELIVERY_BERSIH.length > 0 && (
                          <div className="space-y-2 pt-4 first:pt-0">
                            <h4 className="text-[10px] font-bold text-teal-700 uppercase tracking-wider">Pengantaran Linen Bersih</h4>
                            <div className="space-y-1.5 pl-1">
                              {categorizedLogs.DELIVERY_BERSIH.map((item) => (
                                <div key={item.id} className="text-[11px] flex flex-wrap items-center gap-1.5 leading-relaxed">
                                  <span className="text-slate-400 font-medium">{item.dateStr}</span>
                                  <span className="text-slate-300 font-bold">•</span>
                                  <span className="text-slate-700 font-bold">{item.fullName}</span>
                                  <span className="text-slate-300 font-bold">•</span>
                                  <span className="text-slate-600 font-medium">{item.changeText}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Render Group 3: KURANG_KIRIM */}
                        {categorizedLogs.KURANG_KIRIM.length > 0 && (
                          <div className="space-y-2 pt-4 first:pt-0">
                            <h4 className="text-[10px] font-bold text-rose-600 uppercase tracking-wider">Linen Kurang Kirim</h4>
                            <div className="space-y-1.5 pl-1">
                              {categorizedLogs.KURANG_KIRIM.map((item) => (
                                <div key={item.id} className="text-[11px] flex flex-wrap items-center gap-1.5 leading-relaxed">
                                  <span className="text-slate-400 font-medium">{item.dateStr}</span>
                                  <span className="text-slate-300 font-bold">•</span>
                                  <span className="text-slate-700 font-bold">{item.fullName}</span>
                                  <span className="text-slate-300 font-bold">•</span>
                                  <span className="text-slate-600 font-medium">{item.changeText}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Render Group 4: ADMIN */}
                        {categorizedLogs.ADMIN.length > 0 && (
                          <div className="space-y-2 pt-4 first:pt-0">
                            <h4 className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">Perubahan Oleh Admin</h4>
                            <div className="space-y-1.5 pl-1">
                              {categorizedLogs.ADMIN.map((item) => (
                                <div key={item.id} className="text-[11px] flex flex-wrap items-center gap-1.5 leading-relaxed">
                                  <span className="text-slate-400 font-medium">{item.dateStr}</span>
                                  <span className="text-slate-300 font-bold">•</span>
                                  <span className="text-slate-700 font-bold">{item.fullName}</span>
                                  <span className="text-slate-300 font-bold">•</span>
                                  <span className="text-slate-600 font-medium">{item.changeText}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                </>)}

              </div>
            )}

          </form>
        )}

        {/* TAB 2: Riwayat Surat Jalan */}
        {activeTab === "suratJalan" && (
          <div className={asPage ? "space-y-4 pb-4" : "flex-1 overflow-y-auto min-h-0 space-y-4 pr-1.5 pb-4"}>
            {loading && (
              <div className="flex flex-col items-center justify-center py-20 space-y-3">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
                <p className="text-sm text-slate-500">Memuat riwayat surat jalan...</p>
              </div>
            )}

            {!loading && !selectedDelivery && <KurangKirimDraftCard draft={kurangKirimDraft} />}

            {!loading && (
              kurangKirimDeliveries.length > 0 ? (
                selectedDelivery ? (
                  /* Detail View of Selected Surat Jalan */
                  <div className="space-y-4 animate-fade-in">
                    <button
                      type="button"
                      onClick={() => setSelectedDelivery(null)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 transition bg-indigo-50 border border-indigo-100 rounded-xl px-3 py-1.5"
                    >
                      <HiOutlineChevronLeft className="h-4 w-4" />
                      <span>Kembali ke Daftar Surat Jalan</span>
                    </button>

                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 font-bold shrink-0">
                            <HiOutlineTruck className="h-5 w-5" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-slate-800">
                              Surat Jalan: <span className="font-mono text-indigo-600">{selectedDelivery.surat_jalan_number || "—"}</span>
                            </h4>
                            <p className="text-[11px] text-slate-400">
                              Tanggal Pengiriman: <span className="font-semibold text-slate-600">{fmtLogDateTime(selectedDelivery.delivery_date)}</span>
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => exportSuratJalanKurangKirim(selectedDelivery, selectedDelivery.details || [])}
                          className="rounded-xl bg-indigo-50 border border-indigo-200 px-3.5 py-2 text-xs font-bold text-indigo-600 hover:bg-indigo-100 transition inline-flex items-center gap-1.5 shadow-sm"
                        >
                          <HiOutlinePrinter className="h-4 w-4" />
                          <span>Cetak Surat Jalan</span>
                        </button>
                      </div>

                      {/* Info Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs bg-slate-50/70 p-3 rounded-xl border border-slate-100">
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase font-semibold block">Petugas Valet</span>
                          <span className="font-semibold text-slate-700">{selectedDelivery.valet_name || "-"}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase font-semibold block">Penerima RS / Staff</span>
                          <span className="font-semibold text-slate-700">{selectedDelivery.recipient_name || selectedDelivery.hospital_staff || "-"}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase font-semibold block">No. Kendaraan</span>
                          <span className="font-semibold text-slate-700">{selectedDelivery.vehicle_number || "-"}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase font-semibold block">Catatan</span>
                          <span className="font-semibold text-slate-700">{selectedDelivery.notes || "-"}</span>
                        </div>
                      </div>

                      {/* Items Table */}
                      {selectedDelivery.details && selectedDelivery.details.length > 0 && (
                        <div className="overflow-x-auto rounded-xl border border-slate-200">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200">
                              <tr>
                                <th className="px-3 py-2 text-center text-[10px] font-bold text-slate-500 uppercase w-10">No</th>
                                <th className="px-3 py-2 font-bold text-slate-500 uppercase">Nama Linen</th>
                                <th className="px-3 py-2 text-center font-bold text-slate-500 uppercase w-24">Jumlah (Pcs)</th>
                                <th className="px-3 py-2 text-center font-bold text-slate-500 uppercase w-28">Berat (Gram)</th>
                                <th className="px-3 py-2 font-bold text-slate-500 uppercase">Catatan</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                              {selectedDelivery.details.map((item, idx) => {
                                const qty = item.qty_delivered || 0;
                                const grammage = parseFloat(item.grammage || 0);
                                const weight = item.total_weight || (grammage * qty);
                                const linenName = item.hospital_linen_name || [item.linen_name, item.size_name, item.color_name, item.material_name].filter(Boolean).join(" ") || `Linen #${item.hospital_linen_id}`;
                                return (
                                  <tr key={item.id || idx} className="hover:bg-slate-50/50">
                                    <td className="px-3 py-2 text-center text-slate-400 tabular-nums">{idx + 1}</td>
                                    <td className="px-3 py-2 font-semibold text-slate-800">{linenName}</td>
                                    <td className="px-3 py-2 text-center font-bold text-emerald-600 tabular-nums">{qty}</td>
                                    <td className="px-3 py-2 text-center font-semibold text-slate-600 tabular-nums">{weight > 0 ? weight.toLocaleString("id-ID") : "—"}</td>
                                    <td className="px-3 py-2 text-slate-500 italic">{item.notes || "—"}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Summary List View of Compact Cards */
                  <div className="space-y-3">
                    {kurangKirimDeliveries.map((delivery, index) => {
                      const totalPcs = delivery.details ? delivery.details.reduce((sum, item) => sum + Number(item.qty_delivered || 0), 0) : 0;
                      return (
                        <div
                          key={delivery.id || index}
                          onClick={() => setSelectedDelivery(delivery)}
                          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-indigo-300 hover:shadow-md transition cursor-pointer flex flex-wrap items-center justify-between gap-3 group"
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 font-bold group-hover:bg-indigo-600 group-hover:text-white transition">
                              <HiOutlineTruck className="h-5 w-5" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-xs font-bold text-slate-800">
                                  Surat Jalan: <span className="font-mono text-indigo-600">{delivery.surat_jalan_number || "—"}</span>
                                </h4>
                                {totalPcs > 0 && (
                                  <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2 py-0.5">
                                    {totalPcs} Pcs
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                Tanggal: <span className="font-semibold text-slate-600">{fmtLogDateTime(delivery.delivery_date)}</span> • Valet: <span className="font-semibold text-slate-700">{delivery.valet_name || "-"}</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                exportSuratJalanKurangKirim(delivery, delivery.details || []);
                              }}
                              className="rounded-xl bg-slate-100 border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-600 transition inline-flex items-center gap-1 shadow-sm"
                            >
                              <HiOutlinePrinter className="h-3.5 w-3.5" />
                              <span>Cetak</span>
                            </button>
                            <div className="flex items-center text-xs font-bold text-indigo-600 group-hover:translate-x-0.5 transition pl-1">
                              <span>Detail</span>
                              <HiOutlineChevronRight className="h-4 w-4 ml-0.5" />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : hasGap ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-8 text-center space-y-2">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 border border-amber-200">
                    <HiOutlineClock className="h-6 w-6" />
                  </div>
                  <h4 className="text-sm font-bold text-amber-900">Pengiriman Linen akan segera di proses oleh Team Valet</h4>
                  <p className="text-xs text-amber-700 max-w-md mx-auto">
                    Terdapat selisih kotor dan bersih (kurang kirim) pada transaksi ini, namun surat jalan pengiriman kurang kirim belum diterbitkan oleh tim valet.
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-8 text-center space-y-2">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 border border-emerald-200">
                    <HiOutlineCheckCircle className="h-6 w-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800">Tidak ada proses kurang kirim dalam transaksi ini</h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Jumlah linen bersih telah lengkap memenuhi jumlah linen kotor (tidak ada selisih kurang kirim).
                  </p>
                </div>
              )
            )}
          </div>
        )}

        {/* Footer */}
        <div className={cn(
          "pt-4 border-t border-slate-100 flex items-center justify-end gap-3 shrink-0",
          asPage && "sticky bottom-0 z-20 -mx-6 -mb-6 rounded-b-3xl bg-white/95 px-6 pb-5 backdrop-blur"
        )}>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition"
          >
            {asPage ? "Kembali" : "Tutup"}
          </button>
          {!submitting && (
            <button
              type="button"
              disabled={submitting || loading || !hospitalId}
              onClick={handleSubmit}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 transition disabled:opacity-50 inline-flex items-center gap-1.5 shadow-sm"
            >
              {submitting && <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />}
              Simpan
            </button>
          )}
        </div>
      </div>
  );

  if (asPage) return shell;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      {shell}
    </div>,
    document.body
  );
}

// ─── Delete Confirmation Modal (React Portal) ────────────────────────────────
function DeleteModal({ open, transaction, onClose, onDeleteConfirm, onError }) {
  const [deleting, setDeleting] = useState(false);

  if (!open || !transaction) return null;

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      const res = await api(`/ikm/linen-transactions/${transaction.id}`, { method: "DELETE" });
      if (res.success) {
        onDeleteConfirm("Transaksi berhasil dihapus");
        onClose();
      } else {
        throw new Error(res.message || "Gagal menghapus transaksi");
      }
    } catch (err) {
      if (onError) onError(err.message || "Gagal menghapus transaksi");
    } finally {
      setDeleting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-50 border border-rose-100 text-rose-600">
            <HiOutlineExclamationTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-800">Konfirmasi Hapus Transaksi</h3>
            <p className="text-xs text-slate-500 mt-1">
              Apakah Anda yakin ingin menghapus transaksi linen untuk rumah sakit <strong className="text-slate-800">{transaction.hospital_name}</strong>?
              Tindakan ini permanen dan akan menghapus semua rincian item beserta data audit log terkait.
            </p>
          </div>
        </div>
        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirm}
            className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 transition disabled:opacity-50 inline-flex items-center gap-1"
          >
            {deleting && <div className="h-3 w-3 animate-spin rounded-full border border-white border-t-transparent" />}
            Hapus
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ─── Page Component ───────────────────────────────────────────────────────────
export default function LinenTransaction() {
  const navigate = useNavigate();
  const { id: editIdParam } = useParams();
  const location = useLocation();
  const { pathname } = location;
  const isCreatePage = pathname === "/serah-terima-linen/tambah";
  const editId = editIdParam || (isCreatePage ? "new" : undefined);
  const rootRef = useRef(null);
  const listScrollRef = useRef(0);
  const scrollBox = () => rootRef.current?.parentElement;

  // Edit transaksi = halaman sendiri (/serah-terima-linen/:id/edit). Daftar tetap ter-mount (hanya disembunyikan)
  // supaya filter, halaman, & posisi scroll tidak hilang saat kembali.
  const openEditPage = (id) => {
    listScrollRef.current = scrollBox()?.scrollTop || 0;
    navigate(id ? `/serah-terima-linen/${id}/edit` : "/serah-terima-linen/tambah");
  };
  // Dibuka dari halaman lain (mis. Kurang Kirim Linen) → kembali ke halaman itu, bukan ke daftar
  const closeEditPage = () => (location.state?.from ? navigate(-1) : navigate("/serah-terima-linen"));

  useEffect(() => {
    const box = scrollBox();
    if (!box) return;
    box.scrollTop = editId ? 0 : listScrollRef.current;
  }, [editId]);
  const [data, setData] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  const handleDownloadExcel = async (rowId) => {
    setDownloadingId(rowId);
    try {
      const res = await api(`/ikm/linen-transactions/${rowId}`);
      if (res.success) {
        await exportSerahTerimaLinenExcel(res.data);
        showToast("success", "File Excel berhasil diunduh");
      } else {
        throw new Error(res.message || "Gagal memuat rincian transaksi");
      }
    } catch (err) {
      showToast("error", "Gagal mengunduh Excel: " + err.message);
    } finally {
      setDownloadingId(null);
    }
  };

  const [downloadingPdfId, setDownloadingPdfId] = useState(null);
  const handleDownloadPdf = async (rowId) => {
    setDownloadingPdfId(rowId);
    try {
      const res = await api(`/ikm/linen-transactions/${rowId}`);
      if (!res.success) throw new Error(res.message || "Gagal memuat rincian transaksi");
      if (!exportSerahTerimaLinenPDF(res.data)) {
        showToast("error", "Gagal membuka PDF. Izinkan pop-up browser.");
      }
    } catch (err) {
      showToast("error", "Gagal mengunduh PDF: " + err.message);
    } finally {
      setDownloadingPdfId(null);
    }
  };

  // Filters State
  const defaultCutoff = getDefaultCutoffSelection();
  const [periodMode, setPeriodMode] = useState("cutoff");
  const [cutoffMonth, setCutoffMonth] = useState(defaultCutoff.cutoffMonth);
  const [cutoffYear, setCutoffYear] = useState(defaultCutoff.cutoffYear);
  const [customStartDate, setCustomStartDate] = useState(defaultCutoff.startDate);
  const [customEndDate, setCustomEndDate] = useState(defaultCutoff.endDate);

  const [hospitalFilter, setHospitalFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [kurangKirimOnly, setKurangKirimOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit] = useState(25);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 0 });

  // Modals Controller State

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Dynamic cutoff / active range dates
  const activePeriod = useMemo(() => {
    if (periodMode === "today") {
      const today = todayISO();
      return { startDate: today, endDate: today };
    }
    if (periodMode === "custom") {
      return { startDate: customStartDate, endDate: customEndDate };
    }
    // Full calendar month (1 → last day)
    const start = new Date(cutoffYear, cutoffMonth - 1, 1);
    const end = new Date(cutoffYear, cutoffMonth, 0);
    return {
      startDate: toDateInput(start),
      endDate: toDateInput(end),
    };
  }, [periodMode, cutoffMonth, cutoffYear, customStartDate, customEndDate]);

  // Trigger Toast
  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  };

  // Set Document Title
  useEffect(() => {
    document.title = "Serah Terima Linen IKM | Alora Group Indonesia";
  }, []);

  const [downloadDropdownOpen, setDownloadDropdownOpen] = useState(false);
  const [exportingRekap, setExportingRekap] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDownloadDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleExportRekap = async (ownershipType) => {
    setDownloadDropdownOpen(false);
    setExportingRekap(true);
    try {
      const q = new URLSearchParams();
      if (activePeriod.startDate) q.append("startDate", activePeriod.startDate);
      if (activePeriod.endDate) q.append("endDate", activePeriod.endDate);
      if (hospitalFilter) q.append("hospital_id", hospitalFilter);
      q.append("ownership_type", ownershipType);

      const res = await api(`/ikm/linen-transactions/rekap/cuci?${q.toString()}`);
      if (res.success) {
        await exportRekapCuciLinenSewa(res, activePeriod.startDate, activePeriod.endDate, ownershipType);
        showToast("success", `File rekap ${ownershipType === "SEWA" ? "Linen Sewa" : "Linen RS"} berhasil diunduh`);
      } else {
        throw new Error(res.message || "Gagal mengambil data rekap");
      }
    } catch (err) {
      showToast("error", err.message || "Gagal mengunduh Rekap");
    } finally {
      setExportingRekap(false);
    }
  };

  const handleExportRekapSewa = async () => {
    setDownloadDropdownOpen(false);
    setExportingRekap(true);
    try {
      const q = new URLSearchParams();
      if (activePeriod.startDate) q.append("startDate", activePeriod.startDate);
      if (activePeriod.endDate) q.append("endDate", activePeriod.endDate);
      if (hospitalFilter) q.append("hospital_id", hospitalFilter);

      const res = await api(`/ikm/linen-transactions/rekap/sewa?${q.toString()}`);
      if (res.success) {
        await exportSewaLinen(res, activePeriod.startDate, activePeriod.endDate);
        showToast("success", "File rekap sewa linen berhasil diunduh");
      } else {
        throw new Error(res.message || "Gagal mengambil data rekap sewa");
      }
    } catch (err) {
      showToast("error", err.message || "Gagal mengunduh Rekap Sewa Linen");
    } finally {
      setExportingRekap(false);
    }
  };

  const handleExportRekapKg = async () => {
    setDownloadDropdownOpen(false);
    if (!hospitalFilter) {
      showToast("error", "Pilih satu rumah sakit untuk export KG");
      return;
    }
    setExportingRekap(true);
    try {
      const q = new URLSearchParams();
      if (activePeriod.startDate) q.append("startDate", activePeriod.startDate);
      if (activePeriod.endDate) q.append("endDate", activePeriod.endDate);
      q.append("hospital_id", hospitalFilter);

      const res = await api(`/ikm/linen-transactions/rekap/kg?${q.toString()}`);
      if (res.success) {
        await exportRekapKgLinen(res, activePeriod.startDate, activePeriod.endDate);
        showToast("success", "File rekap kilogram berhasil diunduh");
      } else {
        throw new Error(res.message || "Gagal mengambil data rekap KG");
      }
    } catch (err) {
      showToast("error", "Gagal mengunduh Rekap KG: " + err.message);
    } finally {
      setExportingRekap(false);
    }
  };

  // Fetch Hospitals
  useEffect(() => {
    const loadHospitals = async () => {
      try {
        const res = await api("/ikm/linen-transactions/hospitals");
        if (res.success) {
          setHospitals(res.data);
        }
      } catch {
        showToast("error", "Gagal memuat daftar rumah sakit");
      }
    };
    loadHospitals();
  }, []);

  // Fetch Rooms when Hospital selection changes (Cascading)
  useEffect(() => {
    setRoomFilter("");
    setRooms([]);
    if (!hospitalFilter) return;

    const loadRooms = async () => {
      try {
        const res = await api(`/ikm/linen-transactions/hospitals/${hospitalFilter}/rooms`);
        if (res.success) {
          setRooms(res.data);
        }
      } catch {
        showToast("error", "Gagal memuat ruangan rumah sakit");
      }
    };
    loadRooms();
  }, [hospitalFilter]);

  // Load Transactions List
  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (activePeriod.startDate) q.append("startDate", activePeriod.startDate);
      if (activePeriod.endDate) q.append("endDate", activePeriod.endDate);
      if (hospitalFilter) q.append("hospital_id", hospitalFilter);
      if (roomFilter) q.append("room_id", roomFilter);
      if (kurangKirimOnly) q.append("kurang_kirim_only", "true");
      if (search?.trim()) q.append("search", search.trim());
      q.append("page", String(page));
      q.append("limit", String(limit));

      const res = await api(`/ikm/linen-transactions?${q.toString()}`);
      if (res.success) {
        setData(res.data);
        setPagination(res.pagination || { page, limit, total: res.data.length, totalPages: 1 });
      } else {
        throw new Error(res.message || "Gagal memuat transaksi");
      }
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setLoading(false);
    }
  }, [activePeriod, hospitalFilter, roomFilter, kurangKirimOnly, search, page, limit]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    loadTransactions();
  };

  const handleTriggerCreate = () => openEditPage(null);

  const handleActionSuccess = (message) => {
    showToast("success", message);
    loadTransactions();
  };

  return (
    <main ref={rootRef} className="min-h-screen bg-indigo-50 py-6 sm:py-10">
      <div className="mx-auto max-w-screen-2xl px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Toast Notification */}
        <Toast toast={toast} />

        {/* Halaman Edit Transaksi */}
        {editId && (
          <FormModal
            key={editId}
            asPage
            open
            mode={isCreatePage ? "create" : "edit"}
            transactionId={isCreatePage ? null : Number(editId)}
            hospitals={hospitals}
            onClose={closeEditPage}
            onSubmitSuccess={handleActionSuccess}
          />
        )}

        <div className={editId ? "hidden" : "space-y-6"}>

        {/* Delete Confirmation Modal */}
        <DeleteModal
          open={deleteModalOpen}
          transaction={deleteTarget}
          onClose={() => {
            setDeleteModalOpen(false);
            setDeleteTarget(null);
          }}
          onDeleteConfirm={handleActionSuccess}
          onError={(msg) => showToast("error", msg)}
        />

        {/* Header Banner */}
        <section className="relative rounded-3xl border border-[#1ea59e]/30 bg-gradient-to-br from-[#126776] via-[#157f8a] to-[#1ea59e] p-5 shadow-sm sm:p-6">
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -left-20 bottom-0 h-56 w-56 rounded-full bg-[#1ea59e]/20 blur-3xl" />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10 border border-white/15">
                <HiOutlineDocumentText className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white sm:text-2xl font-sans">Serah Terima Linen</h1>
                <p className="text-sm text-white/70">Monitoring data penerimaan linen kotor &amp; pengiriman linen bersih</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {/* Download Dropdown */}
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setDownloadDropdownOpen(!downloadDropdownOpen)}
                  disabled={exportingRekap}
                  className="inline-flex items-center gap-2 rounded-xl bg-white/15 border border-white/25 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/25 transition shadow-sm shrink-0"
                >
                  <HiOutlineArrowDownTray className="h-4 w-4" />
                  {exportingRekap ? "Mengekspor..." : "Unduh Rekap"}
                  <HiOutlineChevronDown className="h-4 w-4 opacity-70" />
                </button>

                {downloadDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 origin-top-right rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl ring-1 ring-black/5 z-30 animate-in fade-in slide-in-from-top-1 duration-150">
                    <button
                      onClick={() => handleExportRekap("SEWA")}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition font-semibold"
                    >
                      <HiOutlineDocumentText className="h-4 w-4 text-blue-500" />
                      Rekap Cuci Linen Sewa
                    </button>
                    <button
                      onClick={handleExportRekapSewa}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition font-semibold"
                    >
                      <HiOutlineDocumentText className="h-4 w-4 text-teal-600" />
                      Rekap Sewa Linen
                    </button>
                    <button
                      onClick={() => handleExportRekap("MILIK_RS")}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition font-semibold"
                    >
                      <HiOutlineDocumentText className="h-4 w-4 text-emerald-500" />
                      Rekap Cuci Linen RS
                    </button>
                    {Number(hospitals.find((h) => String(h.id) === String(hospitalFilter))?.billing_by_kg) === 1 && (
                      <button
                        onClick={handleExportRekapKg}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-slate-700 hover:bg-amber-50 hover:text-amber-900 transition font-semibold"
                      >
                        <HiOutlineDocumentText className="h-4 w-4 text-amber-500" />
                        Rekap Kilogram
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Tambah Transaksi Trigger */}
              <button
                onClick={handleTriggerCreate}
                className="inline-flex items-center gap-2 rounded-xl bg-white/15 border border-white/25 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/25 transition shadow-sm shrink-0"
              >
                <HiOutlinePlus className="h-4 w-4" /> Tambah Transaksi
              </button>
            </div>
          </div>
        </section>

        {/* Filter Panel */}
        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
            <HiOutlineFunnel className="h-4 w-4 text-slate-400" />
            Filter
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {/* Period Mode Selector */}
            <label className="text-sm text-slate-600">
              <span className="mb-1 block text-xs font-semibold text-slate-500">Mode Periode</span>
              <select
                value={periodMode}
                onChange={(e) => { setPeriodMode(e.target.value); setPage(1); }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
              >
                <option value="cutoff">Periode Bulan</option>
                <option value="today">Hari Ini</option>
                <option value="custom">Custom Tanggal</option>
              </select>
            </label>

            {/* Sub-Filters depending on Period Mode */}
            {periodMode === "cutoff" && (
              <label className="text-sm text-slate-600">
                <span className="mb-1 block text-xs font-semibold text-slate-500">Bulan</span>
                <select
                  value={cutoffMonth}
                  onChange={(e) => { setCutoffMonth(Number(e.target.value)); setPage(1); }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                >
                  {PERIOD_MONTHS.map((m) => (<option key={m.value} value={m.value}>{m.label}</option>))}
                </select>
              </label>
            )}
            {periodMode === "custom" && (
              <label className="text-sm text-slate-600">
                <span className="mb-1 block text-xs font-semibold text-slate-500">Tanggal Mulai</span>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => { setCustomStartDate(e.target.value); setPage(1); }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                />
              </label>
            )}
            {periodMode === "today" && <div />}

            {periodMode === "cutoff" && (
              <label className="text-sm text-slate-600">
                <span className="mb-1 block text-xs font-semibold text-slate-500">Tahun</span>
                <select
                  value={cutoffYear}
                  onChange={(e) => { setCutoffYear(Number(e.target.value)); setPage(1); }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                >
                  {yearOptions.map((y) => (<option key={y} value={y}>{y}</option>))}
                </select>
              </label>
            )}
            {periodMode === "custom" && (
              <label className="text-sm text-slate-600">
                <span className="mb-1 block text-xs font-semibold text-slate-500">Tanggal Akhir</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => { setCustomEndDate(e.target.value); setPage(1); }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                />
              </label>
            )}
            {periodMode === "today" && <div />}
          </div>

          <div className="relative z-30 mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Hospital Filter — searchable, opens downward */}
            <div className="text-sm text-slate-600">
              <span className="mb-1 block text-xs font-semibold text-slate-500">Rumah Sakit</span>
              <HospitalSearchSelect
                value={hospitalFilter}
                onChange={(id) => { setHospitalFilter(id); setPage(1); }}
                hospitals={hospitals}
                placeholder="Semua Rumah Sakit"
              />
            </div>

            {/* Cascading Room Filter */}
            <label className="text-sm text-slate-600">
              <span className="mb-1 block text-xs font-semibold text-slate-500">Ruangan / Unit</span>
              <select
                value={roomFilter}
                disabled={!hospitalFilter}
                onChange={(e) => { setRoomFilter(e.target.value); setPage(1); }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200 disabled:bg-slate-50 disabled:text-slate-400"
              >
                <option value="">
                  {!hospitalFilter ? "Pilih RS Terlebih Dahulu" : "Semua Ruangan (Nilai Total)"}
                </option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>{r.room_name}</option>
                ))}
              </select>
            </label>
          </div>

          {/* Active Period Info Banner */}
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-2 text-xs text-blue-700">
            <span className="font-semibold">Periode aktif:</span>
            <span>{fmtDate(activePeriod.startDate)} — {fmtDate(activePeriod.endDate)}</span>
          </div>

          {/* Search, Action Filters & Page Size */}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <form onSubmit={handleSearchSubmit} className="flex gap-2 flex-1 max-w-md">
              <div className="relative flex-1">
                <HiOutlineMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari RS, tanggal, status, nomor form..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cari
              </button>
            </form>

            <div className="flex items-center gap-4">
              <label className="inline-flex items-center gap-2 cursor-pointer bg-slate-50 hover:bg-slate-100 transition px-3.5 py-2.5 rounded-xl border border-slate-200 select-none">
                <input
                  type="checkbox"
                  checked={kurangKirimOnly}
                  onChange={(e) => { setKurangKirimOnly(e.target.checked); setPage(1); }}
                  className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4 border-slate-300"
                />
                <span className="text-xs font-semibold text-slate-700">Hanya Linen Kurang Kirim</span>
              </label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Per halaman:</span>
                <select
                  value={limit}
                  disabled
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
                >
                  <option value="25">25</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* Data Table Section */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <HiOutlineDocumentText className="h-5 w-5 text-blue-500" />
              <h2 className="text-base font-bold text-slate-800">Daftar Transaksi Linen</h2>
            </div>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 text-xs font-semibold text-slate-500">
              {pagination.total.toLocaleString("id-ID")} data
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap w-16">No</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">No Surat</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">Rumah Sakit</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">Pickup</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">Pengantaran</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">Linen Kotor</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">Linen Bersih</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">Kurang Kirim</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">Lebih Kirim</th>
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {loading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={idx} className="border-t border-slate-100 animate-pulse">
                      {Array.from({ length: 10 }).map((_, i) => (
                        <td key={i} className="px-4 py-3.5"><div className="h-3.5 rounded bg-slate-200 w-full" /></td>
                      ))}
                    </tr>
                  ))
                ) : data.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-12 text-center text-sm text-slate-400">
                      Tidak ada data transaksi linen yang ditemukan.
                    </td>
                  </tr>
                ) : (
                  data.map((row, idx) => {
                    const number = (page - 1) * limit + idx + 1;
                    // null = formulir belum selesai (belum dihitung, sama seperti LMS Kurang Kirim)
                    const kurang = row.kurang_kirim == null ? null : Number(row.kurang_kirim);
                    const lebih = row.lebih_kirim == null ? null : Number(row.lebih_kirim);
                    return (
                      <tr
                        key={row.id}
                        onClick={() => openEditPage(row.id)}
                        className="border-t border-slate-100 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <td className="px-4 py-3.5 text-center text-xs font-medium text-slate-400 tabular-nums">{number}</td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-slate-700 whitespace-nowrap">{row.form_number || "—"}</td>
                        <td className="px-4 py-3.5 text-xs font-bold text-slate-800">{row.hospital_name}</td>
                        <td className="px-4 py-3.5 text-center text-xs text-slate-500">{fmtDate(row.pickup_date)}</td>
                        <td className="px-4 py-3.5 text-center text-xs text-slate-500">{fmtDate(row.delivery_date) || "-"}</td>
                        <td className="px-4 py-3.5 text-center text-xs font-medium text-slate-700 tabular-nums">{row.total_kotor}</td>
                        <td className="px-4 py-3.5 text-center text-xs font-medium text-slate-700 tabular-nums">{row.total_bersih}</td>
                        <td className={cn(
                          "px-4 py-3.5 text-center text-xs font-bold tabular-nums",
                          kurang > 0 ? "text-rose-600 bg-rose-50/30" : "text-slate-400"
                        )}>
                          {kurang == null ? "—" : kurang}
                          <KurangKirimDraftBadge draft={row.kurang_kirim_draft} />
                        </td>
                        <td className={cn(
                          "px-4 py-3.5 text-center text-xs font-bold tabular-nums",
                          lebih > 0 ? "text-blue-600 bg-blue-50/30" : "text-slate-400"
                        )}>
                          {lebih == null ? "—" : lebih}
                        </td>

                        {/* Aksi options */}
                        <td className="px-4 py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1.5 justify-center">
                            <button
                              type="button"
                              onClick={() => openEditPage(row.id)}
                              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-indigo-300 hover:text-indigo-600 transition"
                              title="Edit"
                            >
                              <HiOutlinePencilSquare className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={downloadingId === row.id}
                              onClick={() => handleDownloadExcel(row.id)}
                              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-emerald-300 hover:text-emerald-600 transition disabled:opacity-50"
                              title="Unduh Excel"
                            >
                              {downloadingId === row.id ? (
                                <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
                              ) : (
                                <HiOutlineArrowDownTray className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={downloadingPdfId === row.id}
                              onClick={() => handleDownloadPdf(row.id)}
                              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-rose-300 hover:text-rose-600 transition disabled:opacity-50"
                              title="Cetak PDF"
                            >
                              {downloadingPdfId === row.id ? (
                                <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-rose-500 border-t-transparent" />
                              ) : (
                                <HiOutlinePrinter className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteTarget(row);
                                setDeleteModalOpen(true);
                              }}
                              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-rose-300 hover:text-rose-600 transition"
                              title="Hapus"
                            >
                              <HiOutlineTrash className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination controls */}
          {!loading && pagination.totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-100 px-5 py-4 bg-slate-50/50 gap-4 text-xs font-semibold text-slate-500">
              <div>
                Menampilkan <span className="font-bold text-slate-800">{data.length}</span> dari{" "}
                <span className="font-bold text-slate-800">{pagination.total}</span> data
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 transition"
                >
                  <HiOutlineChevronLeft className="h-4 w-4" />
                </button>

                {generatePages(page, pagination.totalPages).map((p, idx) => (
                  <button
                    key={idx}
                    onClick={() => typeof p === "number" && setPage(p)}
                    disabled={p === "..."}
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-xl border transition",
                      p === page
                        ? "border-blue-600 bg-blue-600 text-white font-bold"
                        : p === "..."
                          ? "border-transparent bg-transparent cursor-default"
                          : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
                    )}
                  >
                    {p}
                  </button>
                ))}

                <button
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  disabled={page === pagination.totalPages}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 transition"
                >
                  <HiOutlineChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </section>
        </div>
      </div>
    </main>
  );
}
