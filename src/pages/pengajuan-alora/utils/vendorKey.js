// Vendor Pengajuan bisa dari master vendor unit mana pun → pilihan disimpan sebagai "<source>:<id>"
export const vendorKeyOf = (source, id) => (id ? `${source || "alora"}:${id}` : "");
export function splitVendorKey(key) {
  const [source, id] = String(key || "").split(":");
  return id ? { source, id } : { source: "", id: "" };
}
