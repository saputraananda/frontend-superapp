import { useState } from "react";

export const PAGE_SIZE_OPTIONS = [10, 25, 50];

/** Potong `items` per halaman di sisi klien; halaman dijepit bila data berkurang (mis. ganti filter). */
export function usePagination(items) {
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);
  const [requestedPage, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const pageItems = items.slice((page - 1) * pageSize, page * pageSize);
  const changePageSize = (size) => {
    setPageSize(size);
    setPage(1);
  };
  return {
    pageItems,
    page,
    pageSize,
    totalPages,
    total: items.length,
    setPage,
    changePageSize,
  };
}

/** Nomor halaman di sekitar halaman aktif (maks 5 tombol). */
export function visiblePages(page, totalPages) {
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const end = Math.min(totalPages, start + 4);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}
