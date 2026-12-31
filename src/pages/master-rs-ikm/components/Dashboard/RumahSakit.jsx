import { useCallback, useEffect, useState } from "react";
import { api } from "../../../../lib/api";
import { showError, showConfirm } from "../../../../utils/alert";
import {
	HiOutlineBuildingOffice2,
	HiOutlineCheck,
	HiOutlineCheckCircle,
	HiOutlineExclamationCircle,
	HiOutlineMapPin,
	HiOutlinePencilSquare,
	HiOutlinePlus,
	HiOutlineTrash,
	HiOutlineEye,
	HiOutlineXMark,
	HiOutlineArchiveBox,
	HiOutlineStar,
	HiOutlineMagnifyingGlass,
} from "react-icons/hi2";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import UnitUsersPanel from "./UnitUsersPanel";

// ── Fix leaflet default icon paths (broken by webpack/vite) ──────────────
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
	iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
	iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
	shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

// ── Custom pin icons ─────────────────────────────────────────────────────
const hospitalIcon = L.divIcon({
	className: "",
	html: `<div style="width:32px;height:40px;position:relative">
		<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 40" style="width:100%;height:100%">
			<path d="M16 0C7.163 0 0 7.163 0 16c0 10.627 14.5 24 16 24S32 26.627 32 16C32 7.163 24.837 0 16 0z" fill="#dc2626"/>
			<circle cx="16" cy="15" r="9" fill="white"/>
			<rect x="14.5" y="9" width="3" height="12" rx="1.5" fill="#dc2626"/>
			<rect x="10" y="13.5" width="12" height="3" rx="1.5" fill="#dc2626"/>
		</svg>
	</div>`,
	iconSize: [32, 40],
	iconAnchor: [16, 40],
	popupAnchor: [0, -42],
});

// offsets (lat,lng) so cars don't overlap hospital pins
const CAR_OFFSETS = [
	[0.008,  0.012],
	[-0.010, 0.008],
	[0.012, -0.009],
	[-0.007,-0.013],
	[0.006,  0.015],
	[0.015,  0.003],
	[-0.014, 0.011],
	[0.009, -0.016],
	[-0.003, 0.018],
	[0.017, -0.005],
	[-0.016,-0.007],
	[0.004,  0.020],
	[-0.012, 0.016],
	[0.018,  0.009],
	[-0.005,-0.018],
];

const CAR_PLATES = [
	"B 1234 TUX",
	"B 1235 PCX",
	"B 1236 KWN",
	"B 1237 ZXL",
	"B 1238 RQT",
	"B 1239 MQR",
	"B 1240 VNX",
	"B 1241 DKP",
	"B 1242 FBT",
	"B 1243 GWS",
	"B 1244 HLZ",
	"B 1245 JCY",
	"B 1246 NXV",
	"B 1247 QBR",
	"B 1248 SFM",
];

const carIcon = L.divIcon({
	className: "",
	html: `<div style="width:36px;height:36px;display:flex;align-items:center;justify-content:center;background:#ffffff;border-radius:7px;box-shadow:0 2px 7px rgba(0,0,0,.35);border:1.5px solid #dc2626;">
		<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="width:22px;height:22px">
			<rect x="1" y="3" width="15" height="12" rx="1"/>
			<path d="M16 8h4l3 5v3h-7V8z"/>
			<circle cx="5.5" cy="18.5" r="2"/>
			<circle cx="18.5" cy="18.5" r="2"/>
		</svg>
	</div>`,
	iconSize: [36, 36],
	iconAnchor: [18, 18],
	popupAnchor: [0, -20],
});

const userLocationIcon = L.divIcon({
	className: "",
	html: `<div style="width:28px;height:28px;display:flex;align-items:center;justify-content:center;background:rgba(239, 68, 68, 0.3);border-radius:50%;position:relative;animation:ping 2s cubic-bezier(0, 0, 0.2, 1) infinite;">
		<div style="width:14px;height:14px;background:#ef4444;border-radius:50%;border:2px solid white;box-shadow:0 2px 4px rgba(0,0,0,0.3);position:absolute;"></div>
	</div>`,
	iconSize: [28, 28],
	iconAnchor: [14, 14],
	popupAnchor: [0, -14],
});

// ── Helpers ──────────────────────────────────────────────────────────────
function centroid(hospitals) {
	const valid = hospitals.filter(
		(h) => h.latitude !== null && h.longitude !== null,
	);
	if (valid.length === 0) return [-2.5, 117.5];
	const lat = valid.reduce((s, h) => s + parseFloat(h.latitude), 0) / valid.length;
	const lng = valid.reduce((s, h) => s + parseFloat(h.longitude), 0) / valid.length;
	return [lat, lng];
}

const EMPTY_FORM = {
	hospital_name: "",
	hospital_id: "",
	company_name: "",
	address: "",
	latitude: "",
	longitude: "",
	username: "",
	password: "",
	username_unit: "",
	password_unit: "",
	password_to_valet: "",
	billing_by_kg: false,
	allow_express: false,
	require_unit_signature: false,
	price_per_kg: "",
	express_price_per_kg: "",
	kg_agreement: "",
	rooms: [],
};

// Harga ditampilkan dengan pemisah ribuan (id-ID), disimpan sebagai angka polos
const toPriceInput = (v) => {
	if (v == null || v === "") return "";
	const n = Number(v);
	return Number.isFinite(n) ? n.toLocaleString("id-ID") : "";
};

const parsePriceInput = (v) => {
	const digits = String(v ?? "").replace(/\D/g, "");
	return digits === "" ? "" : digits;
};

const formatPriceInput = (v) => {
	const digits = parsePriceInput(v);
	return digits === "" ? "" : Number(digits).toLocaleString("id-ID");
};

// ── Toast ────────────────────────────────────────────────────────────────
function Toast({ message, type, onClose }) {
	useEffect(() => {
		const t = setTimeout(onClose, 3500);
		return () => clearTimeout(t);
	}, [onClose]);
	return (
		<div
			className={`fixed bottom-6 right-6 z-[9999] flex items-center gap-3 rounded-2xl px-5 py-3.5 shadow-2xl text-sm font-semibold text-white transition ${type === "error" ? "bg-red-600" : "bg-emerald-600"}`}
		>
			{type === "error" ? <HiOutlineExclamationCircle className="h-5 w-5 shrink-0" /> : <HiOutlineCheckCircle className="h-5 w-5 shrink-0" />}
			{message}
			<button type="button" onClick={onClose} className="ml-2 rounded p-0.5 hover:bg-white/20">
				<HiOutlineXMark className="h-4 w-4" />
			</button>
		</div>
	);
}

// ── Modal ────────────────────────────────────────────────────────────────
function Modal({ open, title, onClose, className = "max-w-lg", children }) {
	useEffect(() => {
		const handler = (e) => { if (e.key === "Escape") onClose(); };
		if (open) document.addEventListener("keydown", handler);
		return () => document.removeEventListener("keydown", handler);
	}, [open, onClose]);

	if (!open) return null;
	return (
		<div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
			<div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} aria-hidden />
			<div className={`relative w-full ${className} max-h-[85vh] flex flex-col rounded-2xl bg-white shadow-2xl overflow-hidden`}>
				<div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 shrink-0">
					<h3 className="text-base font-bold text-slate-800">{title}</h3>
					<button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition">
						<HiOutlineXMark className="h-5 w-5" />
					</button>
				</div>
				<div className="px-6 py-5 overflow-y-auto flex-1">{children}</div>
			</div>
		</div>
	);
}

// ── Tab bar (Data RS / User Unit) ─────────────────────────────────────────
function TabBar({ tab, onChange }) {
	const tabs = [["data", "Data Rumah Sakit"], ["users", "User Unit"]];
	return (
		<div className="mb-4 flex gap-1 border-b border-slate-200">
			{tabs.map(([key, label]) => (
				<button
					key={key}
					type="button"
					onClick={() => onChange(key)}
					className={`-mb-px border-b-2 px-4 py-2 text-xs font-semibold transition ${tab === key ? "border-red-600 text-red-600" : "border-transparent text-slate-500 hover:text-slate-700"}`}
				>
					{label}
				</button>
			))}
		</div>
	);
}

// ── Map Controller ───────────────────────────────────────────────────────
function MapController({ target }) {
	const map = useMap();
	useEffect(() => {
		if (target) {
			map.flyTo([target.lat, target.lng], target.zoom || 15, { animate: true });
		}
	}, [target, map]);
	return null;
}

// ── Form ─────────────────────────────────────────────────────────────────
function HospitalForm({ initial, onSubmit, onClose, loading, onRefresh }) {
	const [form, setForm] = useState(() => {
		if (!initial) return EMPTY_FORM;
		return {
			...initial,
			rooms: Array.isArray(initial.rooms)
				? initial.rooms.map((r) => (typeof r === "string" ? { room_name: r, is_gudang_linen: 0, is_special_unit: 0 } : { id: r.id, room_name: r.room_name, is_gudang_linen: r.is_gudang_linen || 0, is_special_unit: r.is_special_unit || 0 }))
				: [],
			username: initial.username ?? "",
			password: initial.password ?? "",
			username_unit: initial.username_unit ?? "",
			password_unit: initial.password_unit ?? "",
			password_to_valet: initial.password_to_valet ?? "",
			billing_by_kg: Boolean(Number(initial.billing_by_kg)),
			allow_express: Boolean(Number(initial.allow_express)),
			require_unit_signature: Boolean(Number(initial.require_unit_signature)),
			price_per_kg: toPriceInput(initial.price_per_kg),
			express_price_per_kg: toPriceInput(initial.express_price_per_kg),
			kg_agreement: initial.kg_agreement != null && initial.kg_agreement !== "" ? String(Number(initial.kg_agreement)) : "",
		};
	});
	const [tab, setTab] = useState("data");
	const [newRoom, setNewRoom] = useState("");
	const [editingIdx, setEditingIdx] = useState(null);
	const [editingRoom, setEditingRoom] = useState("");
	const [priceLogs, setPriceLogs] = useState([]);
	const [loadingPriceLogs, setLoadingPriceLogs] = useState(false);

	useEffect(() => {
		if (!initial?.id) {
			setPriceLogs([]);
			return;
		}
		let cancelled = false;
		const loadLogs = async () => {
			setLoadingPriceLogs(true);
			try {
				const res = await api(`/ikm/master-rs/hospitals/${initial.id}/kg-price-logs`);
				if (!cancelled && res?.success) setPriceLogs(res.data || []);
			} catch {
				if (!cancelled) setPriceLogs([]);
			} finally {
				if (!cancelled) setLoadingPriceLogs(false);
			}
		};
		loadLogs();
		return () => { cancelled = true; };
	}, [initial?.id]);

	const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

	const fmtRp = (v) => {
		if (v == null || v === "") return "—";
		return Number(v).toLocaleString("id-ID");
	};

	const fmtPct = (v) => {
		if (v == null || v === "") return "—";
		const n = Number(v);
		const sign = n > 0 ? "+" : "";
		return `${sign}${n.toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`;
	};

	const fmtLogDate = (v) => {
		if (!v) return "—";
		const d = new Date(v);
		if (Number.isNaN(d.getTime())) return String(v);
		return new Intl.DateTimeFormat("id-ID", {
			day: "2-digit",
			month: "short",
			year: "numeric",
			hour: "2-digit",
			minute: "2-digit",
		}).format(d);
	};

	const toggleGudangLinen = async (idx) => {
		const roomObj = form.rooms[idx];
		const currentStatus = roomObj.is_gudang_linen === 1 || roomObj.is_gudang_linen === true;
		const nextStatus = !currentStatus;

		const updatedRooms = form.rooms.map((r, i) => {
			if (i === idx) {
				return { ...r, is_gudang_linen: nextStatus ? 1 : 0 };
			}
			return nextStatus ? { ...r, is_gudang_linen: 0 } : r;
		});

		if (roomObj?.id) {
			try {
				await api(`/ikm/master-rs/hospitals/rooms/${roomObj.id}`, {
					method: "PUT",
					body: JSON.stringify({ 
						room_name: roomObj.room_name, 
						is_gudang_linen: nextStatus ? 1 : 0,
						is_special_unit: roomObj.is_special_unit ? 1 : 0
					}),
				});

				if (nextStatus) {
					const otherActiveRooms = form.rooms.filter((r, i) => i !== idx && (r.is_gudang_linen === 1 || r.is_gudang_linen === true));
					for (const otherRoom of otherActiveRooms) {
						if (otherRoom.id) {
							await api(`/ikm/master-rs/hospitals/rooms/${otherRoom.id}`, {
								method: "PUT",
								body: JSON.stringify({ 
									room_name: otherRoom.room_name, 
									is_gudang_linen: 0,
									is_special_unit: otherRoom.is_special_unit ? 1 : 0
								}),
							});
						}
					}
				}

				setForm((f) => ({ ...f, rooms: updatedRooms }));
				if (onRefresh) onRefresh();
			} catch (e) {
				showError("Gagal memperbarui status Gudang Linen: " + e.message);
			}
		} else {
			setForm((f) => ({ ...f, rooms: updatedRooms }));
		}
	};

	const toggleSpecialUnit = async (idx) => {
		const roomObj = form.rooms[idx];
		const currentStatus = roomObj.is_special_unit === 1 || roomObj.is_special_unit === true;
		const nextStatus = !currentStatus;

		const updatedRooms = form.rooms.map((r, i) => (i === idx ? { ...r, is_special_unit: nextStatus ? 1 : 0 } : r));

		if (roomObj?.id) {
			try {
				await api(`/ikm/master-rs/hospitals/rooms/${roomObj.id}`, {
					method: "PUT",
					body: JSON.stringify({ 
						room_name: roomObj.room_name, 
						is_gudang_linen: roomObj.is_gudang_linen ? 1 : 0,
						is_special_unit: nextStatus ? 1 : 0 
					}),
				});

				setForm((f) => ({ ...f, rooms: updatedRooms }));
				if (onRefresh) onRefresh();
			} catch (e) {
				showError("Gagal memperbarui status Unit Khusus: " + e.message);
			}
		} else {
			setForm((f) => ({ ...f, rooms: updatedRooms }));
		}
	};

	const addRoom = async () => {
		const val = newRoom.trim();
		if (!val) return;
		if (form.rooms.some((r) => r.room_name.toLowerCase() === val.toLowerCase())) return;

		if (initial?.id) {
			try {
				const res = await api(`/ikm/master-rs/hospitals/${initial.id}/rooms`, {
					method: "POST",
					body: JSON.stringify({ room_name: val, is_gudang_linen: 0, is_special_unit: 0 }),
				});
				setForm((f) => ({ ...f, rooms: [...f.rooms, { id: res.id, room_name: val, is_gudang_linen: 0, is_special_unit: 0 }] }));
				if (onRefresh) onRefresh();
			} catch (e) {
				showError("Gagal menambahkan ruangan: " + e.message);
			}
		} else {
			setForm((f) => ({ ...f, rooms: [...f.rooms, { room_name: val, is_gudang_linen: 0, is_special_unit: 0 }] }));
		}
		setNewRoom("");
	};

	const startEdit = (idx, roomObj) => {
		setEditingIdx(idx);
		setEditingRoom(roomObj.room_name);
	};

	const saveEdit = async (idx) => {
		const val = editingRoom.trim();
		if (!val) return;
		if (form.rooms.some((r, i) => i !== idx && r.room_name.toLowerCase() === val.toLowerCase())) {
			showError("Nama ruangan sudah digunakan!");
			return;
		}

		const roomObj = form.rooms[idx];
		if (roomObj?.id) {
			try {
				await api(`/ikm/master-rs/hospitals/rooms/${roomObj.id}`, {
					method: "PUT",
					body: JSON.stringify({ room_name: val, is_gudang_linen: roomObj.is_gudang_linen ? 1 : 0, is_special_unit: roomObj.is_special_unit ? 1 : 0 }),
				});
				setForm((f) => ({
					...f,
					rooms: f.rooms.map((r, i) => (i === idx ? { ...r, room_name: val } : r)),
				}));
				if (onRefresh) onRefresh();
			} catch (e) {
				showError("Gagal mengupdate ruangan: " + e.message);
			}
		} else {
			setForm((f) => ({
				...f,
				rooms: f.rooms.map((r, i) => (i === idx ? { ...r, room_name: val } : r)),
			}));
		}
		setEditingIdx(null);
		setEditingRoom("");
	};

	const cancelEdit = () => {
		setEditingIdx(null);
		setEditingRoom("");
	};

	const removeRoom = async (idx) => {
		const roomObj = form.rooms[idx];
		if (roomObj?.id) {
			const confirmDel = await showConfirm(
				"Hapus Ruangan",
				`Apakah Anda yakin ingin menghapus ruangan "${roomObj.room_name}"? Tindakan ini akan menghapus data stok linen di dalam ruangan tersebut secara permanen.`,
				"Ya, Hapus"
			);
			if (!confirmDel) return;
			try {
				await api(`/ikm/master-rs/hospitals/rooms/${roomObj.id}`, {
					method: "DELETE",
				});
				setForm((f) => ({ ...f, rooms: f.rooms.filter((_, i) => i !== idx) }));
				if (onRefresh) onRefresh();
			} catch (e) {
				showError("Gagal menghapus ruangan: " + e.message);
			}
		} else {
			setForm((f) => ({ ...f, rooms: f.rooms.filter((_, i) => i !== idx) }));
		}
	};

	const handleSubmit = (e) => {
		e.preventDefault();
		onSubmit({
			...form,
			price_per_kg: parsePriceInput(form.price_per_kg),
			express_price_per_kg: parsePriceInput(form.express_price_per_kg),
			kg_agreement: form.kg_agreement === "" ? null : Number(form.kg_agreement),
		});
	};

	const inputCls =
		"w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-red-400 focus:bg-white focus:ring-2 focus:ring-red-100 placeholder:text-slate-400";
	const labelCls = "block text-xs font-semibold text-slate-600 mb-1";

	return (
		<form onSubmit={handleSubmit} className="relative space-y-4">
			{initial?.id && <TabBar tab={tab} onChange={setTab} />}
			<div className={`grid grid-cols-1 md:grid-cols-2 gap-6 ${tab === "data" ? "" : "hidden"}`}>
				{/* Kiri: Data Rumah Sakit */}
				<div className="space-y-4">
					<div>
						<label className={labelCls}>Nama Rumah Sakit <span className="text-red-500">*</span></label>
						<input required className={inputCls} value={form.hospital_name} onChange={set("hospital_name")} placeholder="RS Mitra Husada" />
					</div>
					<div className="grid grid-cols-2 gap-4">
						<div>
							<label className={labelCls}>Hospital ID</label>
							<input className={inputCls} value={form.hospital_id} onChange={set("hospital_id")} placeholder="RSU-001" />
						</div>
						<div>
							<label className={labelCls}>Nama Perusahaan</label>
							<input className={inputCls} value={form.company_name} onChange={set("company_name")} placeholder="PT ..." />
						</div>
					</div>
					<div>
						<label className={labelCls}>Alamat</label>
						<textarea rows={4} className={inputCls} value={form.address} onChange={set("address")} placeholder="Jl. ..." />
					</div>
					<div className="grid grid-cols-2 gap-4">
						<div>
							<label className={labelCls}>Latitude</label>
							<input type="number" step="any" className={inputCls} value={form.latitude} onChange={set("latitude")} placeholder="-6.2088" />
						</div>
						<div>
							<label className={labelCls}>Longitude</label>
							<input type="number" step="any" className={inputCls} value={form.longitude} onChange={set("longitude")} placeholder="106.8456" />
						</div>
					</div>
					<div className="grid grid-cols-2 gap-4">
						<div>
							<label className={labelCls}>Username</label>
							<input className={inputCls} value={form.username} onChange={set("username")} placeholder="username_rs" />
						</div>
						<div>
							<label className={labelCls}>Password</label>
							<input type="text" className={inputCls} value={form.password} onChange={set("password")} placeholder="••••••••" />
						</div>
					</div>
					<div className="grid grid-cols-2 gap-4">
						<div>
							<label className={labelCls}>Username Unit</label>
							<input className={inputCls} value={form.username_unit} onChange={set("username_unit")} placeholder="username_unit" />
						</div>
						<div>
							<label className={labelCls}>Password Unit</label>
							<input type="text" className={inputCls} value={form.password_unit} onChange={set("password_unit")} placeholder="••••••••" />
						</div>
					</div>
					<div className="grid grid-cols-2 gap-4">
						<div>
							<label className={labelCls}>Password Valet</label>
							<input type="text" className={inputCls} value={form.password_to_valet} onChange={set("password_to_valet")} placeholder="••••••••" />
						</div>
					</div>
					<div className="grid grid-cols-2 gap-4">
						<div>
							<label className={labelCls}>Perhitungan Kilogram</label>
							<label className="flex items-center gap-2 h-[42px] px-3 rounded-xl border border-slate-200 bg-white cursor-pointer select-none">
								<input
									type="checkbox"
									checked={Boolean(form.billing_by_kg)}
									onChange={(e) => setForm((f) => ({ ...f, billing_by_kg: e.target.checked }))}
									className="h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
								/>
								<span className="text-sm text-slate-700">Aktifkan</span>
							</label>
						</div>
						<div>
							<label className={labelCls}>Layanan Express</label>
							<label className="flex items-center gap-2 h-[42px] px-3 rounded-xl border border-slate-200 bg-white cursor-pointer select-none">
								<input
									type="checkbox"
									checked={Boolean(form.allow_express)}
									onChange={(e) => setForm((f) => ({ ...f, allow_express: e.target.checked }))}
									className="h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
								/>
								<span className="text-sm text-slate-700">Aktifkan</span>
							</label>
						</div>
					</div>
					<div>
						<label className={labelCls}>Wajib TTD per Unit</label>
						<label className="flex items-center gap-2 min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white cursor-pointer select-none">
							<input
								type="checkbox"
								checked={Boolean(form.require_unit_signature)}
								onChange={(e) => setForm((f) => ({ ...f, require_unit_signature: e.target.checked }))}
								className="h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
							/>
							<span className="text-sm text-slate-700">
								Aktifkan — tiap ruangan yang menurunkan linen kotor wajib TTD Valet + Perawat Unit (pickup &amp; delivery) sebelum TTD Tim Linen RS. Gudang Linen dikecualikan; hanya berlaku untuk formulir baru.
							</span>
						</label>
					</div>

					{Boolean(form.billing_by_kg) && (
						<div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 space-y-3">
							<div>
								<label className={labelCls}>
									Harga Reguler per Kilogram (Rp) <span className="text-red-500">*</span>
								</label>
								<input
									required
									type="text"
									inputMode="numeric"
									className={inputCls}
									value={form.price_per_kg}
									onChange={(e) =>
										setForm((f) => ({ ...f, price_per_kg: formatPriceInput(e.target.value) }))
									}
									placeholder="Contoh: 7.700"
								/>
								<p className="mt-1 text-[11px] text-slate-500">
									Tarif layanan non-express. Dipakai di rekap biaya laundry kilogram. Perubahan harga akan tercatat di histori.
								</p>
							</div>

							<div>
								<label className={labelCls}>Harga Express per Kilogram (Rp)</label>
								<input
									type="text"
									inputMode="numeric"
									className={inputCls}
									value={form.express_price_per_kg}
									onChange={(e) =>
										setForm((f) => ({ ...f, express_price_per_kg: formatPriceInput(e.target.value) }))
									}
									placeholder={
										parsePriceInput(form.price_per_kg)
											? `Kosongkan untuk 2x otomatis (${(Number(parsePriceInput(form.price_per_kg)) * 2).toLocaleString("id-ID")})`
											: "Kosongkan untuk 2x harga reguler"
									}
								/>
								<p className="mt-1 text-[11px] text-slate-500">
									Isi hanya jika tarif express RS ini bukan 2x harga reguler. Kosongkan = otomatis 2x.
								</p>
							</div>

							<div>
								<label className={labelCls}>Kg Minimum per Serah Terima</label>
								<input
									type="number"
									min="0"
									step="0.01"
									className={inputCls}
									value={form.kg_agreement}
									onChange={set("kg_agreement")}
									placeholder="Kosongkan jika tidak ada minimum"
								/>
								<p className="mt-1 text-[11px] text-slate-500">
									Kalau kg aktual di bawah angka ini, yang ditagih angka minimum. Kalau lebih, ditagih sesuai kg aktual. Berlaku untuk semua transaksi RS ini, termasuk transaksi lama.
								</p>
							</div>

							{initial?.id && (
								<div>
									<p className="text-xs font-semibold text-slate-600 mb-2">Histori Perubahan Harga</p>
									{loadingPriceLogs ? (
										<p className="text-[11px] text-slate-400">Memuat histori...</p>
									) : priceLogs.length === 0 ? (
										<p className="text-[11px] text-slate-400">Belum ada perubahan harga.</p>
									) : (
										<div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
											{priceLogs.map((log) => {
												const pct = log.change_percent != null ? Number(log.change_percent) : null;
												const pctCls =
													pct == null
														? "text-slate-500"
														: pct > 0
															? "text-emerald-700"
															: pct < 0
																? "text-rose-600"
																: "text-slate-600";
												return (
													<div key={log.id} className="px-3 py-2 text-[11px]">
														<div className="flex items-center justify-between gap-2">
															<span className="font-semibold text-slate-700">
																{log.price_type === "EXPRESS" ? "Express" : "Reguler"}:{" "}
																{fmtRp(log.old_price)} → {fmtRp(log.new_price)}
															</span>
															<span className={`font-bold ${pctCls}`}>{fmtPct(log.change_percent)}</span>
														</div>
														<div className="mt-0.5 text-slate-500">
															{log.full_name || log.username || "—"} · {fmtLogDate(log.created_at)}
														</div>
													</div>
												);
											})}
										</div>
									)}
								</div>
							)}
						</div>
					)}
				</div>

				{/* Kanan: Daftar Ruangan */}
				<div className="flex flex-col border-t md:border-t-0 md:border-l border-slate-100 pt-4 md:pt-0 md:pl-6">
					<label className="block text-xs font-semibold text-slate-600 mb-2">Daftar Ruangan Rumah Sakit</label>

					<div className="flex gap-2 mb-3 shrink-0">
						<input
							type="text"
							value={newRoom}
							onChange={(e) => setNewRoom(e.target.value)}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									addRoom();
								}
							}}
							placeholder="Nama ruangan (cth: Melati 1, UGD)"
							className={inputCls}
						/>
						<button
							type="button"
							onClick={addRoom}
							className="inline-flex items-center justify-center h-10 w-10 shrink-0 rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition active:scale-95"
							title="Tambah Ruangan"
						>
							<HiOutlinePlus className="h-5 w-5" />
						</button>
					</div>

					<div className="flex-1 overflow-y-auto min-h-[430px] max-h-[510px] pr-1 space-y-2">
						{form.rooms.length === 0 ? (
							<div className="flex flex-col items-center justify-center py-10 text-slate-400">
								<HiOutlineBuildingOffice2 className="h-8 w-8 text-slate-300 mb-1" />
								<p className="text-xs">Belum ada ruangan ditambahkan</p>
							</div>
						) : (
							form.rooms.map((room, idx) => (
								<div
									key={idx}
									className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm text-sm text-slate-700 hover:border-slate-350 transition min-h-[50px]"
								>
									{editingIdx === idx ? (
										<div className="flex items-center gap-2 w-full">
											<input
												type="text"
												value={editingRoom}
												onChange={(e) => setEditingRoom(e.target.value)}
												className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs outline-none focus:border-red-400 font-semibold text-slate-800"
												autoFocus
												onKeyDown={(e) => {
													if (e.key === "Enter") {
														e.preventDefault();
														saveEdit(idx);
													} else if (e.key === "Escape") {
														cancelEdit();
													}
												}}
											/>
											<div className="flex items-center gap-1 shrink-0">
												<button
													type="button"
													onClick={() => saveEdit(idx)}
													className="p-1 rounded-lg text-emerald-600 hover:bg-emerald-100 transition"
													title="Simpan"
												>
													<HiOutlineCheck className="h-4.5 w-4.5" />
												</button>
												<button
													type="button"
													onClick={cancelEdit}
													className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 transition"
													title="Batal"
												>
													<HiOutlineXMark className="h-4.5 w-4.5" />
												</button>
											</div>
										</div>
									) : (
										<>
											<div className="flex items-center gap-3 min-w-0 flex-1">
												<div className="flex items-center gap-1.5 shrink-0">
													<button
														type="button"
														onClick={() => toggleGudangLinen(idx)}
														className={`p-1.5 rounded-lg border transition ${
															(room.is_gudang_linen === 1 || room.is_gudang_linen === true)
																? "bg-teal-50 border-teal-200 text-teal-600 shadow-sm"
																: "border-slate-200 bg-white text-slate-400 hover:text-teal-600 hover:bg-slate-50"
														}`}
														title="Tandai sebagai Gudang Linen (Bumper Stock)"
													>
														<HiOutlineArchiveBox className="h-4 w-4" />
													</button>
													<button
														type="button"
														onClick={() => toggleSpecialUnit(idx)}
														className={`p-1.5 rounded-lg border transition ${
															(room.is_special_unit === 1 || room.is_special_unit === true)
																? "bg-indigo-50 border-indigo-200 text-indigo-600 shadow-sm"
																: "border-slate-200 bg-white text-slate-400 hover:text-indigo-600 hover:bg-slate-50"
														}`}
														title="Tandai sebagai Unit Khusus (Special Unit)"
													>
														<HiOutlineStar className="h-4 w-4" />
													</button>
												</div>
												<span className={`font-semibold break-all flex flex-wrap items-center gap-1.5 ${
													(room.is_gudang_linen === 1 || room.is_gudang_linen === true)
														? "text-teal-705 font-bold"
														: "text-slate-800"
												}`}>
													{room.room_name}
													{(room.is_gudang_linen === 1 || room.is_gudang_linen === true) && (
														<span className="inline-flex items-center rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-700 border border-teal-100 whitespace-nowrap">
															Gudang Linen
														</span>
													)}
													{(room.is_special_unit === 1 || room.is_special_unit === true) && (
														<span className="inline-flex items-center rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 border border-indigo-100 whitespace-nowrap">
															Unit Khusus
														</span>
													)}
												</span>
											</div>
											<div className="flex items-center gap-1 shrink-0">
												<button
													type="button"
													onClick={() => startEdit(idx, room)}
													className="p-1 rounded-lg text-slate-400 hover:text-blue-605 hover:bg-blue-50 transition"
													title="Edit Nama Ruangan"
												>
													<HiOutlinePencilSquare className="h-4 w-4" />
												</button>
												<button
													type="button"
													onClick={() => removeRoom(idx)}
													className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-red-650 transition active:scale-90"
													title="Hapus Ruangan"
												>
													<HiOutlineTrash className="h-4 w-4" />
												</button>
											</div>
										</>
									)}
								</div>
							))
						)}
					</div>
				</div>
			</div>
			{initial?.id && tab === "users" && <UnitUsersPanel hospitalId={initial.id} rooms={form.rooms} />}
			<div className={`flex justify-end gap-3 pt-4 border-t border-slate-100 ${tab === "data" ? "" : "hidden"}`}>
				<button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 transition">
					Batal
				</button>
				<button
					type="submit"
					disabled={loading}
					className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60 transition"
				>
					{loading ? "Menyimpan..." : "Simpan"}
				</button>
			</div>
		</form>
	);
}

// ── Main page ─────────────────────────────────────────────────────────────
// Peta disembunyikan sementara. Ubah ke true untuk menampilkannya lagi.
const SHOW_MAP = false;

export default function RumahSakitPage() {
	const [hospitals, setHospitals] = useState([]);
	const [loading, setLoading] = useState(true);
	const [toast, setToast] = useState(null);
	const [modal, setModal] = useState(null); // { mode: "add"|"edit", data: null|{...} }
	const [deleteTarget, setDeleteTarget] = useState(null);
	const [detailModal, setDetailModal] = useState(null);
	const [detailTab, setDetailTab] = useState("data");
	const [detailPriceLogs, setDetailPriceLogs] = useState([]);
	const [loadingDetailPriceLogs, setLoadingDetailPriceLogs] = useState(false);
	const [showDetailRooms, setShowDetailRooms] = useState(false);
	const [formLoading, setFormLoading] = useState(false);

	useEffect(() => {
		if (!detailModal?.id || Number(detailModal.billing_by_kg) !== 1) {
			setDetailPriceLogs([]);
			return;
		}
		let cancelled = false;
		const load = async () => {
			setLoadingDetailPriceLogs(true);
			try {
				const res = await api(`/ikm/master-rs/hospitals/${detailModal.id}/kg-price-logs`);
				if (!cancelled && res?.success) setDetailPriceLogs(res.data || []);
			} catch {
				if (!cancelled) setDetailPriceLogs([]);
			} finally {
				if (!cancelled) setLoadingDetailPriceLogs(false);
			}
		};
		load();
		return () => { cancelled = true; };
	}, [detailModal?.id, detailModal?.billing_by_kg]);
	useEffect(() => { document.title = "Data Rumah Sakit IKM | Alora Group Indonesia"; }, []);
	
	// Map states
	const [mapSearch, setMapSearch] = useState("");
	const [mapTarget, setMapTarget] = useState(null);

		// Filter tabel
		const [tableSearch, setTableSearch] = useState("");
		const [companyFilter, setCompanyFilter] = useState("all");
		const [roomFilter, setRoomFilter] = useState("all"); // all | with | none
		const [sortBy, setSortBy] = useState("name"); // name | rooms

	const showToast = (message, type = "success") => setToast({ message, type });
	const closeToast = () => setToast(null);

	// ── Fetch ──
	const fetchHospitals = useCallback(async () => {
		try {
			const json = await api("/ikm/master-rs/hospitals");
			setHospitals(json.data || []);
		} catch (e) {
			showToast(e.message, "error");
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => { fetchHospitals(); }, [fetchHospitals]);

	// ── Create ──
	const handleCreate = async (form) => {
		setFormLoading(true);
		try {
			await api("/ikm/master-rs/hospitals", { method: "POST", body: JSON.stringify(form) });
			showToast("Rumah sakit berhasil ditambahkan");
			setModal(null);
			fetchHospitals();
		} catch (e) {
			showToast(e.message, "error");
		} finally {
			setFormLoading(false);
		}
	};

	// ── Update ──
	const handleUpdate = async (form) => {
		setFormLoading(true);
		try {
			await api(`/ikm/master-rs/hospitals/${modal.data.id}`, { method: "PUT", body: JSON.stringify(form) });
			showToast("Rumah sakit berhasil diperbarui");
			setModal(null);
			fetchHospitals();
		} catch (e) {
			showToast(e.message, "error");
		} finally {
			setFormLoading(false);
		}
	};

	// ── Delete ──
	const handleDelete = async () => {
		try {
			await api(`/ikm/master-rs/hospitals/${deleteTarget.id}`, { method: "DELETE" });
			showToast("Rumah sakit berhasil dihapus");
			setDeleteTarget(null);
			fetchHospitals();
		} catch (e) {
			showToast(e.message, "error");
		}
	};

	const mapCenter = centroid(hospitals);
	const hasCoords = hospitals.some((h) => h.latitude !== null && h.longitude !== null);

	const handleFindLocation = () => {
		if (navigator.geolocation) {
			navigator.geolocation.getCurrentPosition(
				(pos) => setMapTarget({ lat: pos.coords.latitude, lng: pos.coords.longitude, zoom: 15 }),
				() => showToast("Gagal mendapatkan lokasi", "error")
			);
		} else {
			showToast("Geolokasi tidak didukung", "error");
		}
	};

	const filteredHospitals = hospitals.filter(
		(h) =>
			h.latitude !== null &&
			h.longitude !== null &&
			h.hospital_name.toLowerCase().includes(mapSearch.toLowerCase())
	);

	const companyOptions = [...new Set(hospitals.map((h) => (h.company_name || "").trim()).filter(Boolean))]
		.sort((a, b) => a.localeCompare(b, "id"));

	const tableRows = (() => {
		const q = tableSearch.trim().toLowerCase();
		const rows = hospitals.filter((h) => {
			const roomCount = h.rooms?.length || 0;
			if (companyFilter !== "all" && (h.company_name || "").trim() !== companyFilter) return false;
			if (roomFilter === "with" && roomCount === 0) return false;
			if (roomFilter === "none" && roomCount > 0) return false;
			if (!q) return true;
			return [h.hospital_name, h.hospital_id, h.company_name, h.address]
				.some((v) => String(v || "").toLowerCase().includes(q));
		});
		rows.sort((a, b) =>
			sortBy === "rooms"
				? (b.rooms?.length || 0) - (a.rooms?.length || 0) || String(a.hospital_name).localeCompare(String(b.hospital_name), "id")
				: String(a.hospital_name).localeCompare(String(b.hospital_name), "id")
		);
		return rows;
	})();

	const hasActiveFilter = tableSearch.trim() !== "" || companyFilter !== "all" || roomFilter !== "all" || sortBy !== "name";
	const resetTableFilters = () => {
		setTableSearch("");
		setCompanyFilter("all");
		setRoomFilter("all");
		setSortBy("name");
	};

	const filteredCars = hospitals
		.filter((h) => h.latitude !== null && h.longitude !== null)
		.slice(0, 15)
		.map((h, i) => {
			const [dLat, dLng] = CAR_OFFSETS[i];
			return {
				id: h.id,
				hospital_name: h.hospital_name,
				latitude: parseFloat(h.latitude) + dLat,
				longitude: parseFloat(h.longitude) + dLng,
				plate: CAR_PLATES[i],
			};
		})
		.filter((c) => 
			c.plate.toLowerCase().includes(mapSearch.toLowerCase()) || 
			c.hospital_name.toLowerCase().includes(mapSearch.toLowerCase())
		);

	return (
		<div className="flex flex-col min-h-full">
			{/* Header */}
			<div className="bg-gradient-to-r from-red-700 to-orange-500 px-6 py-6">
				<div className="flex flex-wrap items-center justify-between gap-4">
					<div className="flex items-center gap-4">
						<div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 shadow-inner">
							<HiOutlineBuildingOffice2 className="h-6 w-6 text-white" />
						</div>
						<div>
							<h1 className="text-xl font-bold text-white">Data Rumah Sakit</h1>
							<p className="text-sm text-red-100 mt-0.5">
								{hospitals.length} rumah sakit terdaftar
							</p>
						</div>
					</div>
					<button
						type="button"
						onClick={() => setModal({ mode: "add", data: null })}
						className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-red-700 shadow hover:bg-red-50 transition active:scale-95"
					>
						<HiOutlinePlus className="h-4 w-4" />
						Tambah Rumah Sakit
					</button>
				</div>
			</div>

			{/* Map (disembunyikan sementara; ubah SHOW_MAP jadi true untuk menampilkan lagi) */}
			{SHOW_MAP && (
			<div className="px-4 pt-4 pb-2">
				<div className="rounded-2xl overflow-hidden shadow-md border border-slate-200" style={{ height: 420, position: "relative", zIndex: 0 }}>


					{loading ? (
						<div className="flex h-full items-center justify-center bg-slate-100 text-sm text-slate-500">
							Memuat peta...
						</div>
					) : (
						<MapContainer
							center={mapCenter}
							zoom={hasCoords ? 9 : 5}
							style={{ height: "100%", width: "100%" }}
							scrollWheelZoom
						>
							<MapController target={mapTarget} />
							<TileLayer
								attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
								url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
							/>
							{mapTarget && (
								<Marker position={[mapTarget.lat, mapTarget.lng]} icon={userLocationIcon}>
									<Popup>
										<strong>Lokasi Anda</strong>
									</Popup>
								</Marker>
							)}
							{filteredHospitals.map((h) => (
								<Marker
									key={h.id}
									position={[parseFloat(h.latitude), parseFloat(h.longitude)]}
									icon={hospitalIcon}
								>
									<Popup>
										<strong>{h.hospital_name}</strong>
										{h.company_name && <><br /><span className="text-xs text-slate-500">{h.company_name}</span></>}
										{h.address && <><br /><span className="text-xs text-slate-400">{h.address}</span></>}
									</Popup>
								</Marker>
							))}
							{filteredCars.map((c) => (
								<Marker
									key={`car-${c.id}`}
									position={[c.latitude, c.longitude]}
									icon={carIcon}
								>
									<Popup>
										<div style={{minWidth:"140px"}}>
											<div style={{fontWeight:700,fontSize:"13px",marginBottom:"4px"}}>🚚 Mobil Box</div>
											<div style={{fontSize:"12px",color:"#374151",marginBottom:"2px"}}>
												<span style={{fontWeight:600}}>Plat:</span>{" "}
												<span style={{fontFamily:"monospace",background:"#fef9c3",padding:"1px 6px",borderRadius:"4px",border:"1px solid #d97706"}}>{c.plate}</span>
											</div>
											<div style={{fontSize:"12px",color:"#6b7280"}}>Menuju: <span style={{color:"#dc2626",fontWeight:600}}>{c.hospital_name}</span></div>
										</div>
									</Popup>
								</Marker>
							))}
						</MapContainer>
					)}
					{!loading && (
						<>
							{/* Overlay Search */}
							<div className="absolute top-4 right-4 z-[2000] bg-white/95 backdrop-blur shadow-sm border border-slate-200 rounded-xl p-1 flex items-center">
								<div className="pl-2 pr-1 text-slate-400">
									<HiOutlineMapPin className="h-4 w-4" />
								</div>
								<input
									type="text"
									placeholder="Cari RS atau Plat Mobil..."
									value={mapSearch}
									onChange={(e) => setMapSearch(e.target.value)}
									className="bg-transparent text-sm w-48 px-2 py-1.5 outline-none placeholder:text-slate-400 text-slate-700"
								/>
								{mapSearch && (
									<button onClick={() => setMapSearch("")} className="pr-2 text-slate-400 hover:text-red-500">
										<HiOutlineXMark className="h-4 w-4" />
									</button>
								)}
							</div>
							{/* Overlay My Location */}
							<button
								type="button"
								onClick={handleFindLocation}
								title="Lokasi Saya"
								className="absolute bottom-6 right-4 z-[2000] flex h-11 w-11 items-center justify-center rounded-xl bg-white shadow-md border border-slate-200 text-red-600 hover:bg-red-50 transition hover:scale-105 active:scale-95"
							>
								<HiOutlineMapPin className="h-6 w-6" />
								<span className="absolute top-2 right-2 flex h-2.5 w-2.5">
									<span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
									<span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
								</span>
							</button>
						</>
					)}
				</div>
				{!hasCoords && !loading && (
					<p className="mt-1.5 text-center text-xs text-slate-400">
						Tambahkan koordinat pada data rumah sakit untuk menampilkan peta
					</p>
				)}

			</div>
			)}

			{/* Table */}
			<div className="flex-1 px-4 pb-6 pt-4">
				{/* Toolbar: cari & filter */}
				<div className="mb-3 flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
					<div className="relative min-w-[220px] flex-1">
						<HiOutlineMagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
						<input
							type="text"
							value={tableSearch}
							onChange={(e) => setTableSearch(e.target.value)}
							placeholder="Cari nama RS, Hospital ID, perusahaan, atau alamat..."
							className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-red-300 focus:bg-white focus:ring-4 focus:ring-red-100"
						/>
						{tableSearch && (
							<button
								type="button"
								onClick={() => setTableSearch("")}
								className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-red-500"
								title="Hapus pencarian"
							>
								<HiOutlineXMark className="h-4 w-4" />
							</button>
						)}
					</div>
					<select
						value={companyFilter}
						onChange={(e) => setCompanyFilter(e.target.value)}
						className="max-w-[220px] cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-red-300 focus:ring-4 focus:ring-red-100"
					>
						<option value="all">Semua Perusahaan</option>
						{companyOptions.map((c) => (
							<option key={c} value={c}>{c}</option>
						))}
					</select>
					<select
						value={roomFilter}
						onChange={(e) => setRoomFilter(e.target.value)}
						className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-red-300 focus:ring-4 focus:ring-red-100"
					>
						<option value="all">Semua Ruangan</option>
						<option value="with">Sudah ada ruangan</option>
						<option value="none">Belum ada ruangan</option>
					</select>
					<select
						value={sortBy}
						onChange={(e) => setSortBy(e.target.value)}
						className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-red-300 focus:ring-4 focus:ring-red-100"
					>
						<option value="name">Urutkan: Nama A-Z</option>
						<option value="rooms">Urutkan: Ruangan terbanyak</option>
					</select>
					{hasActiveFilter && (
						<button
							type="button"
							onClick={resetTableFilters}
							className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-red-300 hover:bg-red-50 hover:text-red-600"
						>
							<HiOutlineXMark className="h-4 w-4" />
							Reset
						</button>
					)}
					<span className="ml-auto whitespace-nowrap text-xs font-semibold text-slate-400">
						{loading ? "" : `${tableRows.length} dari ${hospitals.length} rumah sakit`}
					</span>
				</div>

				<div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
					<div className="overflow-x-auto">
						<table className="w-full text-sm">
							<thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
								<tr>
									<th className="px-4 py-3 text-center">No</th>
									<th className="px-4 py-3 text-left">Nama Rumah Sakit</th>
									<th className="px-4 py-3 text-left">Hospital ID</th>
									<th className="hidden sm:table-cell px-4 py-3 text-left">Ruangan</th>
									<th className="hidden md:table-cell px-4 py-3 text-left">Perusahaan</th>
									<th className="hidden lg:table-cell px-4 py-3 text-left">Alamat</th>

									<th className="px-4 py-3 text-center">Aksi</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-slate-100">
								{loading ? (
									<tr>
										<td colSpan={7} className="py-10 text-center text-slate-400">
											Memuat data...
										</td>
									</tr>
								) : hospitals.length === 0 ? (
									<tr>
										<td colSpan={7} className="py-12 text-center text-slate-400">
											Belum ada data rumah sakit.{" "}
											<button
												type="button"
												onClick={() => setModal({ mode: "add", data: null })}
												className="text-red-600 font-semibold hover:underline"
											>
												Tambahkan sekarang
											</button>
										</td>
									</tr>
								) : tableRows.length === 0 ? (
									<tr>
										<td colSpan={7} className="py-12 text-center text-slate-400">
											Tidak ada rumah sakit yang cocok dengan pencarian/filter.{" "}
											<button
												type="button"
												onClick={resetTableFilters}
												className="text-red-600 font-semibold hover:underline"
											>
												Reset filter
											</button>
										</td>
									</tr>
								) : (
									tableRows.map((h, idx) => (
										<tr
											key={h.id}
											onClick={() => {
												setDetailTab("data");
												setDetailModal(h);
												setShowDetailRooms(false);
											}}
											className="cursor-pointer hover:bg-slate-50 transition-colors"
											title="Klik untuk melihat detail"
										>
											<td className="px-4 py-3 text-center text-slate-400 font-mono text-xs">{idx + 1}</td>
											<td className="px-4 py-3">
												<div className="flex items-center gap-2.5">
													<div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
														<HiOutlineBuildingOffice2 className="h-4 w-4" />
													</div>
													<span className="font-semibold text-slate-800">{h.hospital_name}</span>
												</div>
											</td>
											<td className="px-4 py-3 text-slate-500 font-mono text-xs">
												{h.hospital_id || <span className="text-slate-300">—</span>}
											</td>
											<td className="hidden sm:table-cell px-4 py-3">
												<span className="inline-flex items-center rounded-full bg-slate-150 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
													{h.rooms?.length || 0} Ruangan
												</span>
											</td>
											<td className="hidden md:table-cell px-4 py-3 text-slate-500">
												{h.company_name || <span className="text-slate-300">—</span>}
											</td>
											<td className="hidden lg:table-cell px-4 py-3 text-slate-400 text-xs max-w-[200px] truncate">
												{h.address || <span className="text-slate-300">—</span>}
											</td>

											<td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
												<div className="flex items-center justify-center gap-1.5">
													<button
														type="button"
														title="Detail"
														onClick={() => {
															setDetailTab("data");
															setDetailModal(h);
															setShowDetailRooms(false);
														}}
														className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-600 transition"
													>
														<HiOutlineEye className="h-4 w-4" />
													</button>
													<button
														type="button"
														title="Edit"
														onClick={() =>
															setModal({
																mode: "edit",
																data: {
																	...h,
																	latitude: h.latitude ?? "",
																	longitude: h.longitude ?? "",
																},
															})
														}
														className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600 transition"
													>
														<HiOutlinePencilSquare className="h-4 w-4" />
													</button>
													<button
														type="button"
														title="Hapus"
														onClick={() => setDeleteTarget(h)}
														className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-red-300 hover:bg-red-50 hover:text-red-600 transition"
													>
														<HiOutlineTrash className="h-4 w-4" />
													</button>
												</div>
											</td>
										</tr>
									))
								)}
							</tbody>
						</table>
					</div>
				</div>
			</div>

			{/* Add / Edit modal */}
			<Modal
				open={modal !== null}
				title={modal?.mode === "edit" ? "Edit Rumah Sakit" : "Tambah Rumah Sakit"}
				onClose={() => setModal(null)}
				className="max-w-4xl"
			>
				<HospitalForm
					initial={modal?.data}
					onSubmit={modal?.mode === "edit" ? handleUpdate : handleCreate}
					onClose={() => setModal(null)}
					loading={formLoading}
					onRefresh={fetchHospitals}
				/>
			</Modal>

			{/* Delete confirmation */}
			<Modal
				open={deleteTarget !== null}
				title="Hapus Rumah Sakit"
				onClose={() => setDeleteTarget(null)}
			>
				<p className="text-sm text-slate-600">
					Hapus <span className="font-semibold text-slate-800">{deleteTarget?.hospital_name}</span>?
					Tindakan ini tidak dapat dibatalkan.
				</p>
				<div className="flex justify-end gap-3 mt-5">
					<button type="button" onClick={() => setDeleteTarget(null)} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 transition">
						Batal
					</button>
					<button
						type="button"
						onClick={handleDelete}
						className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 transition"
					>
						Hapus
					</button>
				</div>
			</Modal>

			{/* Detail modal */}
			<Modal
				open={detailModal !== null}
				title="Detail Rumah Sakit"
				onClose={() => setDetailModal(null)}
				className="max-w-2xl"
			>
				{detailModal && (
					<div className="space-y-4">
						<TabBar tab={detailTab} onChange={setDetailTab} />
						{detailTab === "users" && <UnitUsersPanel hospitalId={detailModal.id} rooms={detailModal.rooms || []} />}
						<div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${detailTab === "data" ? "" : "hidden"}`}>
							<div className="sm:col-span-2">
								<label className="block text-xs font-semibold text-slate-500 mb-1">Nama Rumah Sakit</label>
								<div className="text-sm font-semibold text-slate-800">{detailModal.hospital_name}</div>
							</div>
							<div>
								<label className="block text-xs font-semibold text-slate-500 mb-1">Hospital ID</label>
								<div className="text-sm text-slate-700">{detailModal.hospital_id || "-"}</div>
							</div>
							<div>
								<label className="block text-xs font-semibold text-slate-500 mb-1">Nama Perusahaan</label>
								<div className="text-sm text-slate-700">{detailModal.company_name || "-"}</div>
							</div>
							{/* Akses Rumah Sakit -> Tim Linen */}
							<div className="sm:col-span-2 bg-slate-50/50 border border-slate-150 rounded-xl p-3.5 space-y-2">
								<div className="text-xs font-bold text-slate-700 border-b border-slate-100 pb-1.5 flex items-center gap-1.5">
									Akses Rumah Sakit → Tim Linen
								</div>
								<div className="grid grid-cols-2 gap-4">
									<div>
										<label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Username</label>
										<div className="text-xs text-slate-700 font-mono">{detailModal.username || "-"}</div>
									</div>
									<div>
										<label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Password</label>
										<div className="text-xs text-slate-700 font-mono">{detailModal.password || "-"}</div>
									</div>
								</div>
							</div>

							{/* Akses Untuk Tim Ruangan (Opsional) */}
							<div className="sm:col-span-2 bg-slate-50/50 border border-slate-150 rounded-xl p-3.5 space-y-2">
								<div className="text-xs font-bold text-slate-700 border-b border-slate-100 pb-1.5 flex items-center gap-1.5">
									Akses Untuk Tim Ruangan (Opsional)
								</div>
								<div className="grid grid-cols-2 gap-4">
									<div>
										<label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Username Unit</label>
										<div className="text-xs text-slate-700 font-mono">{detailModal.username_unit || "-"}</div>
									</div>
									<div>
										<label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Password Unit</label>
										<div className="text-xs text-slate-700 font-mono">{detailModal.password_unit || "-"}</div>
									</div>
								</div>
							</div>

							{/* Akses Valet */}
							<div className="sm:col-span-2 bg-slate-50/50 border border-slate-150 rounded-xl p-3.5 space-y-2">
								<div className="text-xs font-bold text-slate-700 border-b border-slate-100 pb-1.5 flex items-center gap-1.5">
									Akses Valet
								</div>
								<div className="grid grid-cols-2 gap-4">
									<div>
										<label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Password Akses</label>
										<div className="text-xs text-slate-700 font-mono">{detailModal.password_to_valet || "-"}</div>
									</div>
									<div>
										<label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Perhitungan Kilogram</label>
										<div className="text-xs font-semibold text-slate-700">
											{Number(detailModal.billing_by_kg) === 1 ? "Aktif" : "Tidak aktif"}
										</div>
									</div>
									<div>
										<label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Layanan Express</label>
										<div className="text-xs font-semibold text-slate-700">
											{Number(detailModal.allow_express) === 1 ? "Aktif" : "Tidak aktif"}
										</div>
									</div>
									<div>
										<label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Wajib TTD per Unit</label>
										<div className="text-xs font-semibold text-slate-700">
											{Number(detailModal.require_unit_signature) === 1 ? "Aktif" : "Tidak aktif"}
										</div>
									</div>
									{Number(detailModal.billing_by_kg) === 1 && (
										<div>
											<label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Harga Reguler per Kilogram</label>
											<div className="text-xs font-semibold text-slate-700">
												{detailModal.price_per_kg != null && detailModal.price_per_kg !== ""
													? `Rp ${Number(detailModal.price_per_kg).toLocaleString("id-ID")}`
													: "—"}
											</div>
										</div>
									)}
									{Number(detailModal.billing_by_kg) === 1 && (
										<div>
											<label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Harga Express per Kilogram</label>
											<div className="text-xs font-semibold text-slate-700">
												{detailModal.express_price_per_kg != null && detailModal.express_price_per_kg !== ""
													? `Rp ${Number(detailModal.express_price_per_kg).toLocaleString("id-ID")}`
													: detailModal.price_per_kg != null && detailModal.price_per_kg !== ""
														? `Rp ${(Number(detailModal.price_per_kg) * 2).toLocaleString("id-ID")} (2x otomatis)`
														: "—"}
											</div>
										</div>
									)}
									{Number(detailModal.billing_by_kg) === 1 && (
										<div>
											<label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Kg Minimum</label>
											<div className="text-xs font-semibold text-slate-700">
												{detailModal.kg_agreement != null && detailModal.kg_agreement !== ""
													? `${Number(detailModal.kg_agreement).toLocaleString("id-ID", { maximumFractionDigits: 2 })} Kg`
													: "Tidak ada"}
											</div>
										</div>
									)}
								</div>
								{Number(detailModal.billing_by_kg) === 1 && (
									<div className="pt-2 border-t border-slate-100">
										<label className="block text-[10px] font-semibold text-slate-500 mb-1.5">Histori Perubahan Harga</label>
										{loadingDetailPriceLogs ? (
											<p className="text-[11px] text-slate-400">Memuat...</p>
										) : detailPriceLogs.length === 0 ? (
											<p className="text-[11px] text-slate-400">Belum ada perubahan harga.</p>
										) : (
											<div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
												{detailPriceLogs.map((log) => {
													const pct = log.change_percent != null ? Number(log.change_percent) : null;
													const pctCls =
														pct == null
															? "text-slate-500"
															: pct > 0
																? "text-emerald-700"
																: pct < 0
																	? "text-rose-600"
																	: "text-slate-600";
													const pctLabel =
														pct == null
															? "—"
															: `${pct > 0 ? "+" : ""}${pct.toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`;
													return (
														<div key={log.id} className="px-2.5 py-1.5 text-[11px]">
															<div className="flex justify-between gap-2">
																<span className="font-semibold text-slate-700">
																	{log.price_type === "EXPRESS" ? "Express: " : "Reguler: "}
																	{(log.old_price != null ? Number(log.old_price).toLocaleString("id-ID") : "—")}
																	{" → "}
																	{(log.new_price != null ? Number(log.new_price).toLocaleString("id-ID") : "—")}
																</span>
																<span className={`font-bold ${pctCls}`}>{pctLabel}</span>
															</div>
															<div className="text-slate-500">
																{log.full_name || log.username || "—"} ·{" "}
																{log.created_at
																	? new Intl.DateTimeFormat("id-ID", {
																			day: "2-digit",
																			month: "short",
																			year: "numeric",
																			hour: "2-digit",
																			minute: "2-digit",
																		}).format(new Date(log.created_at))
																	: "—"}
															</div>
														</div>
													);
												})}
											</div>
										)}
									</div>
								)}
							</div>
							<div className="sm:col-span-2">
								<label className="block text-xs font-semibold text-slate-500 mb-1.5">Daftar Ruangan</label>
								<button
									type="button"
									onClick={() => setShowDetailRooms(!showDetailRooms)}
									className="flex items-center justify-between w-full bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-700 transition"
								>
									<span>Daftar Ruangan ({detailModal.rooms?.length || 0})</span>
									<span className="text-slate-400">
										{showDetailRooms ? "▲ Sembunyikan" : "▼ Tampilkan"}
									</span>
								</button>
								
								{showDetailRooms && (
									<div className="flex flex-wrap gap-1.5 border border-slate-200 bg-white rounded-xl p-3 mt-2 shadow-inner max-h-[200px] overflow-y-auto">
										{!detailModal.rooms || detailModal.rooms.length === 0 ? (
											<span className="text-xs text-slate-400 font-medium py-1">— Belum ada ruangan ditambahkan —</span>
										) : (
											detailModal.rooms.map((r, i) => {
												const name = typeof r === "string" ? r : r.room_name;
												const isGudang = typeof r === "object" && r !== null && (r.is_gudang_linen === 1 || r.is_gudang_linen === true);
												const isSpecial = typeof r === "object" && r !== null && (r.is_special_unit === 1 || r.is_special_unit === true);
												let badgeCls = "bg-slate-100 text-slate-600 border-slate-200";
												if (isGudang) {
													badgeCls = "bg-teal-50 text-teal-700 border-teal-200 shadow-sm animate-pulse";
												} else if (isSpecial) {
													badgeCls = "bg-indigo-50 text-indigo-700 border-indigo-200 shadow-sm";
												}
												return (
													<span
														key={i}
														className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border ${badgeCls}`}
													>
														{isGudang && <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />}
														{isSpecial && <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />}
														{name}
														{isGudang && <span className="text-[10px] text-teal-500 font-bold ml-0.5">(Gudang)</span>}
														{isSpecial && <span className="text-[10px] text-indigo-500 font-bold ml-0.5">(Unit Khusus)</span>}
													</span>
												);
											})
										)}
									</div>
								)}
							</div>
							<div className="sm:col-span-2">
								<label className="block text-xs font-semibold text-slate-500 mb-1">Alamat Lengkap</label>
								<div className="text-sm text-slate-700 whitespace-pre-wrap">{detailModal.address || "-"}</div>
							</div>
							{detailModal.latitude && detailModal.longitude && (
								<div className="sm:col-span-2 space-y-2">
									<div className="flex items-center justify-between">
										<label className="block text-xs font-semibold text-slate-500">Lokasi Peta</label>
										<span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
											<HiOutlineMapPin className="h-3 w-3" />
											{detailModal.latitude}, {detailModal.longitude}
										</span>
									</div>
									<div className="w-full h-[200px] rounded-xl overflow-hidden shadow-inner border border-slate-200 bg-slate-50">
										<iframe
											title="Google Maps"
											src={`https://maps.google.com/maps?q=${detailModal.latitude},${detailModal.longitude}&z=15&output=embed`}
											width="100%"
											height="100%"
											style={{ border: 0 }}
											allowFullScreen=""
											loading="lazy"
										></iframe>
									</div>
								</div>
							)}
						</div>
						<div className="flex justify-end pt-2">
							<button
								type="button"
								onClick={() => setDetailModal(null)}
								className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 transition"
							>
								Tutup
							</button>
						</div>
					</div>
				)}
			</Modal>

			{/* Toast */}
			{toast && <Toast message={toast.message} type={toast.type} onClose={closeToast} />}
		</div>
	);
}
