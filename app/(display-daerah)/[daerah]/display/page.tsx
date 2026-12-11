import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PUSAT_SLUG } from "@/lib/tenant";
import { DisplaySkeleton } from "@/app/display/page";
import { DisplayPageContent } from "@/components/display/display-page-content";

interface RegionalDisplayPageProps {
  params: Promise<{ daerah: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

async function RegionalDisplayLoader({
  params,
  searchParams,
}: RegionalDisplayPageProps) {
  const [{ daerah }, resolvedSearch] = await Promise.all([params, searchParams]);
  const slug = daerah.trim().toLowerCase();
  if (slug === PUSAT_SLUG) redirect("/display");

  return <DisplayPageContent daerahSlug={slug} querySesi={resolvedSearch?.sesi} />;
}

export default function RegionalDisplayPage({
  params,
  searchParams,
}: RegionalDisplayPageProps) {
  return (
    <main className="display-theme display-bg w-screen h-screen overflow-hidden text-foreground p-6 xl:p-10 flex flex-col justify-between select-none">
      <Suspense fallback={<DisplaySkeleton />}>
        <RegionalDisplayLoader params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
