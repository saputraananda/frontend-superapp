import { useState } from "react";
import { HiOutlinePlus } from "react-icons/hi2";
import CrmLeadFormModal from "./CrmLeadFormModal";
import CrmPagination from "./CrmPagination";
import { usePagination } from "./usePagination";
import { PaymentProofViewerModal } from "../PaymentProofViewer";
import { formatDateTime, formatRupiahShort } from "../../utils/crmLeads";

const CHATBOT_HEADER = "bg-[#1b3459]";
const CRM_HEADER = "bg-violet-600";

function DateCell({ value }) {
	const { date, time } = formatDateTime(value);
	return (
		<>
			<span className="font-semibold text-slate-800">{date}</span> <span className="text-slate-400">{time}</span>
		</>
	);
}

function CancelCell({ primary }) {
	return primary.cancel_reason ? <span>{primary.cancel_reason}</span> : <span className="text-slate-400">Belum diisi</span>;
}

const CANCEL_COLUMN = { label: "Alasan batal", crm: true, render: (person) => <CancelCell primary={person.primary} /> };

const chatsLabel = (person) => (person.chats > 1 ? `${person.chats} chat · ${person.codes.join(", ")}` : "1 chat");

function LeadPhotoLinks({ primary }) {
	const [viewer, setViewer] = useState(null);
	if (!primary.photo_urls?.length) return primary.photo_status || "–";
	return (
		<>
			<span className="flex gap-1.5">
				{primary.photo_urls.map((url, index) => (
					<button
						key={url}
						type="button"
						onClick={() => setViewer({ url, label: `Foto ${index + 1}` })}
						className="font-semibold text-sky-600 hover:underline"
					>
						Foto {index + 1}
					</button>
				))}
			</span>
			<PaymentProofViewerModal item={viewer} onClose={() => setViewer(null)} />
		</>
	);
}

// Kolom chatbot yang sama di tab MQL dan Closing.
const MQL_BASE_COLUMNS = [
	{ label: "Tanggal masuk", render: (person) => <DateCell value={person.entryAt} /> },
	{ label: "Jadi MQL", render: (person) => formatDateTime(person.primary.mql_at).time || "–" },
	{ label: "No HP", render: (person) => person.phone },
	{ label: "Kode", render: (person) => <span className="font-bold text-[#1b3459]">{person.chats > 1 ? `${person.code || "–"} +${person.chats - 1}` : person.code || "–"}</span> },
	{ label: "Nama", render: (person) => person.primary.customer_name || "–" },
	{ label: "Layanan", render: (person) => person.primary.service || "–" },
	{ label: "Tempat", render: (person) => (person.primary.place_type ? `${person.primary.place_type} · ${person.primary.segment}` : "–") },
	{ label: "Area", render: (person) => person.primary.area || "–" },
	{ label: "Kapan", render: (person) => person.primary.timeline || "–" },
	{
		label: "Foto",
		render: ({ primary }) => <LeadPhotoLinks primary={primary} />,
	},
	{ label: "Catatan foto", render: (person) => <span className="block min-w-[160px] whitespace-normal">{person.primary.photo_notes || "–"}</span> },
];

// Kolom per tab; `crm: true` = kolom yang diisi tim CRM (header ungu).
const COLUMNS = {
	leads: [
		{ label: "Tanggal masuk", render: (person) => <DateCell value={person.entryAt} /> },
		{ label: "No HP", render: (person) => person.phone },
		{ label: "Kode", render: (person) => <span className="font-bold text-[#1b3459]">{person.code || "–"}</span> },
		{ label: "Nama", render: (person) => person.primary.customer_name || "–" },
		{ label: "Chat", render: chatsLabel },
		{
			label: "Diteruskan ke konsultan",
			render: (person) => (person.primary.forward_reason ? `${person.primary.forward_reason} · ${formatDateTime(person.primary.forwarded_at).time}` : "–"),
		},
		CANCEL_COLUMN,
	],
	mql: [...MQL_BASE_COLUMNS, CANCEL_COLUMN],
	closing: [
		...MQL_BASE_COLUMNS,
		{ label: "Omzet", crm: true, numeric: true, render: (person) => (person.primary.revenue ? formatRupiahShort(person.primary.revenue) : "–") },
	],
};

export default function CrmLeadsTable({ variant, persons, adCodes, onSaved }) {
	const [editing, setEditing] = useState({ open: false, lead: null });
	const columns = COLUMNS[variant];
	const pagination = usePagination(persons);
	const visible = pagination.pageItems;
	const title = { leads: "Lead", mql: "MQL", closing: "Closing" }[variant];

	return (
		<div className="space-y-3">
			{/* Closing tidak ditambah langsung: berasal dari Ubah MQL/Leads. */}
			{variant !== "closing" && (
				<div className="flex justify-end">
					<button
						type="button"
						onClick={() => setEditing({ open: true, lead: null })}
						className="inline-flex items-center gap-1.5 rounded-xl bg-[#1b3459] px-4 py-2 text-sm font-semibold text-white hover:bg-[#142844]"
					>
						<HiOutlinePlus className="h-4 w-4" /> Tambah {title}
					</button>
				</div>
			)}

			<div className="max-h-[560px] overflow-auto rounded-2xl border border-slate-200">
				<table className="w-full min-w-[1000px] border-separate border-spacing-0 text-sm">
					<thead>
						<tr>
							{columns.map((column, index) => (
								<th
									key={column.label}
									scope="col"
									className={`sticky top-0 z-10 whitespace-nowrap px-3 py-3 text-[11px] font-bold uppercase tracking-wider text-white ${column.crm ? CRM_HEADER : CHATBOT_HEADER} ${column.numeric ? "text-right" : "text-left"} ${index === 0 ? "left-0 z-20" : ""}`}
								>
									{column.label}
								</th>
							))}
							<th scope="col" className={`sticky top-0 z-10 px-3 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-white ${CHATBOT_HEADER}`}>
								Aksi
							</th>
						</tr>
					</thead>
					<tbody>
						{visible.length === 0 && (
							<tr>
								<td colSpan={columns.length + 1} className="py-12 text-center text-sm text-slate-400">
									Belum ada {title} di periode ini
								</td>
							</tr>
						)}
						{visible.map((person) => (
							<tr key={person.primary.id} className="group">
								{columns.map((column, index) => (
									<td
										key={column.label}
										className={`whitespace-nowrap border-b border-slate-100 bg-white px-3 py-3 text-slate-700 group-hover:bg-slate-50 ${column.numeric ? "text-right" : ""} ${index === 0 ? "sticky left-0" : ""}`}
									>
										{column.render(person)}
									</td>
								))}
								<td className="border-b border-slate-100 bg-white px-3 py-3 group-hover:bg-slate-50">
									<button
										type="button"
										onClick={() => setEditing({ open: true, lead: person.primary })}
										className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
									>
										Ubah
									</button>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>

			<CrmPagination {...pagination} />

			<CrmLeadFormModal
				open={editing.open}
				lead={editing.lead}
				defaultStatus={variant === "leads" ? "Leads" : "MQL"}
				adCodes={adCodes}
				onClose={() => setEditing({ open: false, lead: null })}
				onSaved={() => {
					setEditing({ open: false, lead: null });
					onSaved();
				}}
			/>
		</div>
	);
}
