import { useEffect, useState } from "react";
import { api } from "../../../lib/api";

const OUTLET_KEY = "wmsWaschenOutletId";

/** Daftar outlet aktif + outlet terpilih (diingat di browser). */
export default function useWaschenOutlets() {
  const [outlets, setOutlets] = useState([]);
  const [outletId, setOutletIdState] = useState(() => localStorage.getItem(OUTLET_KEY) || "");
  useEffect(() => {
    api("/warehouse/waschen/outlets")
      .then((r) => {
        const list = r.data || [];
        setOutlets(list);
        setOutletIdState((cur) => (cur && list.some((o) => String(o.id) === String(cur)) ? cur : String(list[0]?.id || "")));
      })
      .catch(() => {});
  }, []);
  const setOutletId = (id) => {
    localStorage.setItem(OUTLET_KEY, String(id));
    setOutletIdState(String(id));
  };
  return { outlets, outletId, setOutletId };
}

