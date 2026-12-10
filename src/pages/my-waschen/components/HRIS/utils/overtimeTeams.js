// Bagian/tim = tahap QC yang dikerjakan (sama dengan label di Waschen Mobile)
export const TEAM_LABEL = {
  frontliner: "Frontliner",
  washing: "Tim Cuci",
  ironing: "Tim Setrika",
  packing: "Tim Packing",
  delivery: "Delivery",
  handover: "Serah Terima",
};

export const teamName = (stage) => TEAM_LABEL[stage] || stage;

export const teamDetail = (t) => `${t.count} item · ${t.pcs} pcs · ${t.kg} kg`;
