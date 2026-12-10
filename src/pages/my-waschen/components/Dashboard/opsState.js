/**
 * Cache respons API Dashboard Operasional di memori (bertahan antar-pindah halaman SPA), agar saat
 * kembali dari Detail Transaksi halaman & modal langsung tampil tanpa layar loading, lalu diperbarui diam-diam.
 */
const responseCache = new Map();

export const getCached = (url) => responseCache.get(url);

export const setCached = (url, data) => {
  responseCache.delete(url);
  responseCache.set(url, data);
  if (responseCache.size > 60) responseCache.delete(responseCache.keys().next().value);
};

export const PAGE_KEY = "ops-dashboard";
export const BACK_STATE = { backLabel: "Kembali ke Dashboard Operasional" };
