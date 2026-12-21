import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { HiOutlineXMark } from "react-icons/hi2";
import { api } from "../../../../lib/api";
import { usePhoneNumberConfirm } from "../PhoneNumberConfirm.jsx";
import {
	AREA_OPTIONS,
	FORWARD_REASONS,
	LEAD_STATUSES,
	OTHER_PREFIX,
	PHOTO_STATUSES,
	PLACE_TYPES,
	SERVICE_OPTIONS,
	TIMELINES,
} from "../../utils/crmLeads";

export const INPUT_CLASS =
	"w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 focus:border-[#1b3459] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1b3459]/10 transition disabled:opacity-50";

export function Field({ label, children, wide = false }) {
	return (
		<label className={wide ? "sm:col-span-2" : undefined}>
			<span className="block text-xs font-bold text-slate-700 mb-1">{label}</span>
			{children}
		</label>
	);
}

/** Bingkai modal bersama untuk form CRM. */
export function CrmModal({ open, title, subtitle, error, saving, onClose, onSubmit, children }) {
	if (!open || typeof document === "undefined") return null;
	return createPortal(
		<div className="fixed inset-0 z-[9990] flex items-center justify-center p-4">
			<div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
			<form
				onSubmit={(event) => {
					event.preventDefault();
					onSubmit();
				}}
				className="relative z-10 w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
			>
				<div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/75">
					<div>
						<h3 className="font-bold text-slate-800 text-sm sm:text-base leading-tight">{title}</h3>
						{subtitle && <p className="text-[11px] text-slate-400">{subtitle}</p>}
					</div>
					<button type="button" onClick={onClose} aria-label="Tutup" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
						<HiOutlineXMark className="h-5 w-5" />
					</button>
				</div>
				<div className="overflow-y-auto px-5 py-4 space-y-4">
					{children}
					{error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}
				</div>
				<div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">
					<button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
						Batal
					</button>
					<button type="submit" disabled={saving} className="rounded-xl bg-[#1b3459] px-4 py-2 text-sm font-semibold text-white hover:bg-[#142844] disabled:opacity-60">
						{saving ? "Menyimpan…" : "Simpan"}
					</button>
				</div>
			</form>
		</div>,
		document.body,
	);
}

/** Pilihan baku + "Lainnya: <teks>" untuk kolom teks bebas chatbot (service, area). */
function ChoiceWithOther({ value, options, onChange }) {
	const isOther = Boolean(value) && !options.includes(value);
	const otherText = isOther ? value.replace(/^Lainnya:?\s*/, "") : "";
	return (
		<div className="flex flex-col gap-2">
			<select className={INPUT_CLASS} value={isOther ? "__other" : value} onChange={(event) => onChange(event.target.value === "__other" ? OTHER_PREFIX : event.target.value)}>
				<option value="">–</option>
				{options.map((option) => (
					<option key={option} value={option}>
						{option}
					</option>
				))}
				<option value="__other">Lainnya…</option>
			</select>
			{isOther && <input className={INPUT_CLASS} placeholder="Tulis isian lainnya" value={otherText} onChange={(event) => onChange(OTHER_PREFIX + event.target.value)} />}
		</div>
	);
}

const toInputDateTime = (value) => (value ? value.slice(0, 16).replace(" ", "T") : "");

function emptyForm(defaultStatus) {
	return {
		entry_at: "",
		customer_phone: "",
		ad_code: "",
		status: defaultStatus,
		mql_at: "",
		customer_name: "",
		service: "",
		place_type: "",
		area: "",
		timeline: "",
		photo_status: "",
		photo_notes: "",
		forward_reason: "",
		forwarded_at: "",
		closing_status: "",
		revenue: "",
		cancel_reason: "",
	};
}

function formFromLead(lead) {
	const form = emptyForm(lead.status);
	Object.keys(form).forEach((key) => {
		form[key] = lead[key] ?? "";
	});
	["entry_at", "mql_at", "forwarded_at"].forEach((key) => {
		form[key] = toInputDateTime(lead[key]);
	});
	return form;
}

export default function CrmLeadFormModal({ open, lead, defaultStatus, adCodes, onClose, onSaved }) {
	const [form, setForm] = useState(() => emptyForm(defaultStatus));
	const [error, setError] = useState("");
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		if (!open) return;
		setForm(lead ? formFromLead(lead) : emptyForm(defaultStatus));
		setError("");
	}, [open, lead, defaultStatus]);

	const setField = (key) => (eventOrValue) => {
		const value = eventOrValue?.target ? eventOrValue.target.value : eventOrValue;
		setForm((current) => ({ ...current, [key]: value }));
	};
	const isClosing = form.closing_status === "Closing";
	// Nilai bawaan chatbot di luar daftar tetap tampil (dan bisa dipilih lagi) agar tidak tampak "Tidak".
	const legacyForwardReason = lead?.forward_reason && !FORWARD_REASONS.includes(lead.forward_reason) ? lead.forward_reason : null;
	const { confirmPhoneNumber, phoneConfirmDialog } = usePhoneNumberConfirm();

	async function handleSubmit() {
		const phone = await confirmPhoneNumber(form.customer_phone);
		if (phone === null) return;
		setSaving(true);
		setError("");
		try {
			const body = JSON.stringify({ ...form, customer_phone: phone, revenue: isClosing && form.revenue !== "" ? Number(form.revenue) : null, cancel_reason: isClosing ? "" : form.cancel_reason });
			await api(lead ? `/cleanox/crm/leads/${lead.id}` : "/cleanox/crm/leads", { method: lead ? "PUT" : "POST", body });
			onSaved();
		} catch (submitError) {
			setError(submitError.message);
		} finally {
			setSaving(false);
		}
	}

	return (
		<>
		<CrmModal
			open={open}
			title={lead ? "Ubah data lead" : `Tambah ${defaultStatus === "MQL" ? "MQL" : "Lead"}`}
			subtitle="Tersimpan di tr_customer_leads"
			error={error}
			saving={saving}
			onClose={onClose}
			onSubmit={handleSubmit}
		>
			<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
				<Field label="Tanggal masuk *">
					<input type="datetime-local" required className={INPUT_CLASS} value={form.entry_at} onChange={setField("entry_at")} />
				</Field>
				<Field label="No HP *">
					<input required className={INPUT_CLASS} placeholder="08… atau +61…" value={form.customer_phone} onChange={setField("customer_phone")} />
				</Field>
				<Field label="Kode iklan">
					<select className={INPUT_CLASS} value={form.ad_code} onChange={setField("ad_code")}>
						<option value="">Tanpa kode</option>
						{adCodes.map((adCode) => (
							<option key={adCode.code} value={adCode.code}>
								{adCode.code} · {adCode.name}
							</option>
						))}
					</select>
				</Field>
				<Field label="Status *">
					<select className={INPUT_CLASS} value={form.status} onChange={setField("status")}>
						{LEAD_STATUSES.map((status) => (
							<option key={status}>{status}</option>
						))}
					</select>
				</Field>
				{form.status === "MQL" && (
					<Field label="Jadi MQL (kosong = tanggal masuk)">
						<input type="datetime-local" className={INPUT_CLASS} value={form.mql_at} onChange={setField("mql_at")} />
					</Field>
				)}
				<Field label="Nama">
					<input className={INPUT_CLASS} value={form.customer_name} onChange={setField("customer_name")} />
				</Field>
				<Field label="Layanan">
					<ChoiceWithOther value={form.service} options={SERVICE_OPTIONS} onChange={setField("service")} />
				</Field>
				<Field label="Jenis tempat">
					<select className={INPUT_CLASS} value={form.place_type} onChange={setField("place_type")}>
						<option value="">–</option>
						{PLACE_TYPES.map((placeType) => (
							<option key={placeType}>{placeType}</option>
						))}
					</select>
				</Field>
				<Field label="Area">
					<ChoiceWithOther value={form.area} options={AREA_OPTIONS} onChange={setField("area")} />
				</Field>
				<Field label="Kapan">
					<select className={INPUT_CLASS} value={form.timeline} onChange={setField("timeline")}>
						<option value="">–</option>
						{TIMELINES.map((timeline) => (
							<option key={timeline}>{timeline}</option>
						))}
					</select>
				</Field>
				<Field label="Foto">
					<select className={INPUT_CLASS} value={form.photo_status} onChange={setField("photo_status")}>
						<option value="">–</option>
						{PHOTO_STATUSES.map((photoStatus) => (
							<option key={photoStatus}>{photoStatus}</option>
						))}
					</select>
				</Field>
				<Field label="Catatan foto" wide>
					<textarea rows={2} className={INPUT_CLASS} value={form.photo_notes} onChange={setField("photo_notes")} />
				</Field>
				<Field label="Diteruskan ke konsultan">
					<select className={INPUT_CLASS} value={form.forward_reason} onChange={setField("forward_reason")}>
						<option value="">Tidak</option>
						{legacyForwardReason && <option>{legacyForwardReason}</option>}
						{FORWARD_REASONS.map((reason) => (
							<option key={reason}>{reason}</option>
						))}
					</select>
				</Field>
				{form.forward_reason && (
					<Field label="Waktu diteruskan">
						<input type="datetime-local" className={INPUT_CLASS} value={form.forwarded_at} onChange={setField("forwarded_at")} />
					</Field>
				)}
			</div>

			<div className="rounded-2xl border border-violet-200 bg-violet-50/50 p-4 space-y-3">
				<p className="text-xs font-bold uppercase tracking-wide text-violet-700">Diisi tim CRM</p>
				<label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
					<input type="checkbox" checked={isClosing} onChange={(event) => setField("closing_status")(event.target.checked ? "Closing" : "")} />
					Closing
				</label>
				<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
					<Field label="Omzet (Rp)">
						<input type="number" min="0" disabled={!isClosing} className={INPUT_CLASS} value={form.revenue} onChange={setField("revenue")} />
					</Field>
					<Field label="Alasan batal">
						<input disabled={isClosing} className={INPUT_CLASS} value={form.cancel_reason} onChange={setField("cancel_reason")} />
					</Field>
				</div>
			</div>
		</CrmModal>
		{phoneConfirmDialog}
		</>
	);
}
