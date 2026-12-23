import { useEffect, useState } from "react";
import { api } from "../../../lib/api";

// Cache per sesi halaman: semua item inventori aktif + induk klasifikasinya.
let cache = null;
let pending = null;

/** @returns {{ items: Array<{item_id, code, name, unit, classification_ids:number[]}>, loading: boolean }} */
export default function useInventoryItems() {
    const [items, setItems] = useState(cache || []);
    const [loading, setLoading] = useState(!cache);
    useEffect(() => {
        if (cache) return;
        let alive = true;
        pending = pending || api("/pengajuan/inventory-items").then(r => (cache = r.data || [])).finally(() => { pending = null; });
        pending.then(d => { if (alive) setItems(d); }).catch(() => {}).finally(() => { if (alive) setLoading(false); });
        return () => { alive = false; };
    }, []);
    return { items, loading };
}

let clsCache = null;
/** { [classification_id]: classification_name } — klasifikasi aktif. */
export function useClassificationNames() {
    const [names, setNames] = useState(clsCache || {});
    useEffect(() => {
        if (clsCache) return;
        let alive = true;
        api("/pengajuan/classifications")
            .then(r => {
                clsCache = Object.fromEntries((r.data || []).map(c => [Number(c.id), c.classification_name]));
                if (alive) setNames(clsCache);
            })
            .catch(() => {});
        return () => { alive = false; };
    }, []);
    return names;
}
