// One guide, e.g. /guide/github.
import { notFound } from "next/navigation";
import { GuideView } from "@/components/GuideView";
import { getGuide, listGuides } from "@/lib/guides";

export async function generateStaticParams() {
  return (await listGuides()).map((g) => ({ id: g.id }));
}

export async function generateMetadata({ params }: PageProps<"/guide/[id]">) {
  const g = await getGuide((await params).id);
  return { title: g ? `${g.name} — OAuth setup guide` : "Guide not found" };
}

export default async function GuidePage({ params }: PageProps<"/guide/[id]">) {
  const g = await getGuide((await params).id);
  if (!g) notFound();
  return <GuideView g={g} />;
}
