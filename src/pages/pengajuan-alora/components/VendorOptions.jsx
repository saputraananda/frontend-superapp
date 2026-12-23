/** <option> vendor dikelompokkan per unit bisnis (Warehouse Alora, Waschen, IKM, Cleanox). */
export default function VendorOptions({ vendors }) {
  const groups = [];
  for (const v of vendors) {
    let g = groups.find((x) => x.label === v.unit_label);
    if (!g) groups.push((g = { label: v.unit_label, items: [] }));
    g.items.push(v);
  }
  return groups.map((g) => (
    <optgroup key={g.label} label={g.label}>
      {g.items.map((v) => (
        <option key={v.key} value={v.key}>{v.nama_vendor}{v.kategori ? ` (${v.kategori})` : ""}</option>
      ))}
    </optgroup>
  ));
}
