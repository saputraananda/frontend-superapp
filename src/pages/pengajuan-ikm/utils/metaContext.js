import { createContext, useContext } from "react";

// Data bersama (profil, peran, master) untuk semua halaman Pengajuan IKM
export const MetaContext = createContext({ meta: null, reloadMeta: () => {} });
export const usePengajuanIkmMeta = () => useContext(MetaContext);
