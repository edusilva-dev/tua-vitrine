import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuidePage } from "@/modules/landing/components/guide-page";
import { guideMetadata, nicheGuides } from "@/modules/landing/guides";

type Props = { params: Promise<{ guia: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return nicheGuides.map((guide) => ({ guia: guide.page }));
}

async function findGuide(params: Props["params"]) {
  const { guia } = await params;

  return nicheGuides.find((guide) => guide.page === guia);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = await findGuide(params);

  return guide ? guideMetadata(guide) : {};
}

export default async function NicheGuidePage({ params }: Props) {
  const guide = await findGuide(params);

  if (!guide) notFound();

  return <GuidePage guide={guide} />;
}
