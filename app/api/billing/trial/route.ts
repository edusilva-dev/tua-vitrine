import { assertAdminAccess, getAdminContext } from "@/lib/server/context";
import { handle } from "@/lib/server/http";
import { activateInternalTrial } from "@/modules/billing/server/service";
import { refreshStorefront } from "@/modules/storefront/server/cache";

export async function POST() {
  return handle(async () => {
    await assertAdminAccess(true);
    const context = await getAdminContext();

    await activateInternalTrial(context);
    await refreshStorefront(context);

    return Response.json({ data: { activated: true } });
  });
}
