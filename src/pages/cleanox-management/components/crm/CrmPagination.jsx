import { HiOutlineChevronLeft, HiOutlineChevronRight } from "react-icons/hi2";
import { PAGE_SIZE_OPTIONS, visiblePages } from "./usePagination";

const NAV_BUTTON =
  "flex h-7 min-w-[28px] items-center justify-center rounded-md border px-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40";
const IDLE_BUTTON =
  "border-slate-200 bg-white text-slate-600 hover:bg-slate-50";

export default function CrmPagination({
  page,
  pageSize,
  totalPages,
  total,
  setPage,
  changePageSize,
}) {
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-slate-500">
          {total ? (
            <>
              Menampilkan{" "}
              <strong className="text-slate-700">
                {from}-{to}
              </strong>{" "}
              dari{" "}
              <strong className="text-slate-700">
                {total.toLocaleString("id-ID")}
              </strong>{" "}
              data
            </>
          ) : (
            "Tidak ada data"
          )}
        </span>
        <label className="flex items-center gap-1.5 text-xs text-slate-400">
          Tampil:
          <select
            value={pageSize}
            onChange={(event) => changePageSize(Number(event.target.value))}
            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-600 outline-none focus:border-blue-400"
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Halaman sebelumnya"
          onClick={() => setPage(page - 1)}
          disabled={page <= 1}
          className={`${NAV_BUTTON} ${IDLE_BUTTON}`}
        >
          <HiOutlineChevronLeft className="h-3.5 w-3.5" />
        </button>
        {visiblePages(page, totalPages).map((pageNumber) => (
          <button
            key={pageNumber}
            type="button"
            aria-current={pageNumber === page ? "page" : undefined}
            onClick={() => setPage(pageNumber)}
            className={`${NAV_BUTTON} ${pageNumber === page ? "border-[#1b3459] bg-[#1b3459] text-white" : IDLE_BUTTON}`}
          >
            {pageNumber}
          </button>
        ))}
        <button
          type="button"
          aria-label="Halaman berikutnya"
          onClick={() => setPage(page + 1)}
          disabled={page >= totalPages}
          className={`${NAV_BUTTON} ${IDLE_BUTTON}`}
        >
          <HiOutlineChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
