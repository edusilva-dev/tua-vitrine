import { redirect } from "next/navigation";
import { getEntitlements } from "@/modules/billing/server/entitlements";
import { loadStorefrontSections } from "@/modules/storefront/server/cache";
import { StorefrontPage } from "@/modules/storefront/server-page";
import { withPublicAddress } from "@/modules/stores/profile";
import { getCurrentStore } from "@/modules/stores/server/service";

export const dynamic = "force-dynamic";

export default async function PreviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const store = await getCurrentStore();

  if (!store) redirect("/admin/onboarding");

  const context = { storeId: store.id };
  const [entitlements, sections] = await Promise.all([
    getEntitlements(context),
    loadStorefrontSections(context),
  ]);

  return (
    <StorefrontPage
      store={withPublicAddress(store)}
      sections={sections}
      searchParams={searchParams}
      plan={entitlements.plan}
      preview
    />
  );
}
