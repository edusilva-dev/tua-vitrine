import { GuidePage } from "@/modules/landing/components/guide-page";
import { catalogGuide, guideMetadata } from "@/modules/landing/guides";

export const metadata = guideMetadata(catalogGuide);

export default function CatalogGuidePage() {
  return <GuidePage guide={catalogGuide} />;
}
