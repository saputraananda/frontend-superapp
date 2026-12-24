import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../lib/api";

/**
 * Input teks dengan saran dari nama yang pernah diajukan.
 * Tetap boleh mengetik nama baru; saran hanya membantu.
 * - endpoint: GET ke `${endpoint}?type=...` → { data: string[] }
 */
const cache = new Map();
const EMPTY = [];

export default function NameSuggestInput({ endpoint, type = "pengajuan", value, onChange, className, ...rest }) {
    const key = `${endpoint}?type=${type}`;
    const [loaded, setLoaded] = useState({});
    const names = loaded[key] || cache.get(key) || EMPTY;
    const [open, setOpen] = useState(false);
    const [hi, setHi] = useState(-1);
    const boxRef = useRef(null);

    useEffect(() => {
        if (cache.has(key)) return undefined;
        let alive = true;
        api(key).then((r) => {
            const list = Array.isArray(r?.data) ? r.data : [];
            cache.set(key, list);
            if (alive) setLoaded((m) => ({ ...m, [key]: list }));
        }).catch(() => {});
        return () => { alive = false; };
    }, [key]);

    useEffect(() => {
        const close = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
        document.addEventListener("mousedown", close);
        return () => document.removeEventListener("mousedown", close);
    }, []);

    const matches = useMemo(() => {
        const t = String(value || "").trim().toLowerCase();
        if (!t) return names.slice(0, 8);
        const starts = [], contains = [];
        for (const n of names) {
            const l = n.toLowerCase();
            if (l === t) continue;
            if (l.startsWith(t)) starts.push(n);
            else if (t.split(/\s+/).every((w) => l.includes(w))) contains.push(n);
            if (starts.length >= 8) break;
        }
        return [...starts, ...contains].slice(0, 8);
    }, [names, value]);

    const pick = (n) => { onChange(n); setOpen(false); setHi(-1); };

    const onKeyDown = (e) => {
        if (!open || !matches.length) return;
        if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => (h + 1) % matches.length); }
        else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => (h <= 0 ? matches.length - 1 : h - 1)); }
        else if (e.key === "Enter" && hi >= 0) { e.preventDefault(); pick(matches[hi]); }
        else if (e.key === "Escape") setOpen(false);
    };

    return (
        <div ref={boxRef} className="relative">
            <input {...rest} className={className} value={value} autoComplete="off"
                onChange={(e) => { onChange(e.target.value); setOpen(true); setHi(-1); }}
                onFocus={() => setOpen(true)} onKeyDown={onKeyDown} />
            {open && matches.length > 0 && (
                <ul className="absolute z-30 left-0 right-0 mt-1 max-h-64 overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                    <li className="px-3 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Pernah diajukan</li>
                    {matches.map((n, i) => (
                        <li key={n}>
                            <button type="button" onMouseDown={(e) => { e.preventDefault(); pick(n); }}
                                onMouseEnter={() => setHi(i)}
                                className={`block w-full truncate px-3 py-2 text-left text-sm capitalize ${i === hi ? "bg-slate-100 text-slate-900" : "text-slate-700"}`}>
                                {n}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
