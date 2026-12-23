import { useEffect, useState } from "react";
import { api } from "../../../../lib/api";
import { CrmModal, Field, INPUT_CLASS } from "./CrmLeadFormModal";
import { MONTH_NAMES } from "../../utils/crmLeads";

const FIELDS = [
	{ key: "spend", label: "Spend (Rp)" },
	{ key: "impressions", label: "Impresi" },
	{ key: "reach", label: "Reach" },
	{ key: "link_clicks", label: "Link klik" },
];

export default function CrmAdPerformanceFormModal({ open, adCode, adName, year, month, performance, onClose, onSaved }) {
	const [form, setForm] = useState({});
	const [error, setError] = useState("");
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		if (!open) return;
		setForm(Object.fromEntries(FIELDS.map(({ key }) => [key, performance?.[key] ?? ""])));
		setError("");
	}, [open, performance]);

	async function handleSubmit() {
		setSaving(true);
		setError("");
		try {
			const numbers = Object.fromEntries(FIELDS.map(({ key }) => [key, Number(form[key] || 0)]));
			await api("/cleanox/crm/ad-performances", {
				method: "PUT",
				body: JSON.stringify({ ad_code: adCode, period_year: year, period_month: month, ...numbers }),
			});
			onSaved();
		} catch (submitError) {
			setError(submitError.message);
		} finally {
			setSaving(false);
		}
	}

	return (
		<CrmModal
			open={open}
			title={`Data iklan ${adCode}${adName && adName !== adCode ? ` · ${adName}` : ""}`}
			subtitle={`Periode cutoff ${MONTH_NAMES[month - 1]} ${year} · angka dari Meta Ads Manager`}
			error={error}
			saving={saving}
			onClose={onClose}
			onSubmit={handleSubmit}
		>
			<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
				{FIELDS.map(({ key, label }) => (
					<Field key={key} label={label}>
						<input
							type="number"
							min="0"
							step={key === "spend" ? "any" : "1"}
							className={INPUT_CLASS}
							value={form[key] ?? ""}
							onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
						/>
					</Field>
				))}
			</div>
		</CrmModal>
	);
}
