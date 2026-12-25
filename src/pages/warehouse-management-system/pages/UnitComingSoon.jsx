import { HiOutlineWrenchScrewdriver } from "react-icons/hi2";
import PageHero from "../../my-waschen/components/PageHero";

/** Unit bisnis WMS yang masih tahap perencanaan (IKM, Cleanox). */
export default function UnitComingSoon({ title, page, tone }) {
  return (
    <div className="mx-auto max-w-[1600px] space-y-4 p-4 sm:p-6">
      <PageHero tone={tone}>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">{page || title}</h1>
          <p className="mt-1 text-sm text-white/75">{page ? `${title} · Segera hadir` : "Segera hadir"}</p>
        </div>
      </PageHero>
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
        <HiOutlineWrenchScrewdriver className="mx-auto h-10 w-10 text-slate-300" />
        <p className="mt-3 text-sm font-semibold text-slate-600">Segera hadir</p>
      </div>
    </div>
  );
}
