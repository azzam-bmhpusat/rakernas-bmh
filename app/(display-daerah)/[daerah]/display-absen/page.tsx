import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PUSAT_SLUG } from "@/lib/tenant";
import { AbsenScene } from "@/components/display-absen/scene";
import { loadDisplayAnatomyData } from "@/lib/display-anatomy-data";

interface RegionalDisplayAbsenProps {
  params: Promise<{ daerah: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

async function Loader({ params, searchParams }: RegionalDisplayAbsenProps) {
  const [{ daerah }, resolvedSearch] = await Promise.all([params, searchParams]);
  const slug = daerah.trim().toLowerCase();
  if (slug === PUSAT_SLUG) redirect("/display-absen");

  const demo = resolvedSearch?.demo === "1";
  const data = await loadDisplayAnatomyData(resolvedSearch?.sesi, slug);
  if (demo) return <AbsenScene {...data} guests={[]} attendances={[]} demo />;
  return <AbsenScene {...data} />;
}

export default function RegionalDisplayAbsenPage({
  params,
  searchParams,
}: RegionalDisplayAbsenProps) {
  return (
    <main className="iso da ab-root select-none" data-theme="dark">
      <Suspense
        fallback={
          <div className="ab-loading" aria-hidden="true">
            <i />
          </div>
        }
      >
        <Loader params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
