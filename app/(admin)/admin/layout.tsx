import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { getOptionalAdminIdentity } from "@/lib/server/context";
import { getEntitlements } from "@/modules/billing/server/entitlements";
import { AnalyticsIdentity } from "@/modules/observability/components/analytics-identity";
import { countNewOrders } from "@/modules/orders/server/service";
import { resolvePlatformAdmin } from "@/modules/platform-admin/server/access";
import { getCurrentStore } from "@/modules/stores/server/service";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const identity = await getOptionalAdminIdentity();

  if (!identity) redirect("/entrar");

  const authenticated = Boolean(identity.userId);
  const platformAdmin = identity.userId
    ? Boolean(await resolvePlatformAdmin(identity.userId))
    : false;

  const store = await getCurrentStore();
  const entitlements = store ? await getEntitlements({ storeId: store.id }) : null;
  const newOrders =
    store && entitlements?.canManageOrders ? await countNewOrders({ storeId: store.id }) : 0;

  return (
    <>
      {identity.userId ? (
        <AnalyticsIdentity
          userId={identity.userId}
          store={
            store && entitlements
              ? {
                  storeId: store.id,
                  plan: entitlements.plan,
                  status: store.status,
                  onboardingStep: store.onboardingStep,
                }
              : null
          }
        />
      ) : null}
      {store ? (
        <AppShell
          store={store}
          authenticated={authenticated}
          platformAdmin={platformAdmin}
          newOrders={newOrders}
        >
          {children}
        </AppShell>
      ) : (
        <main className="ph-no-capture admin-surface min-h-screen px-5 py-10">{children}</main>
      )}
    </>
  );
}
