import { assertAdminAccess, getAdminContext } from "@/lib/server/context";
import { handle, jsonBody } from "@/lib/server/http";
import { getPromotionCampaign, savePromotionCampaign } from "@/modules/promotions/server/service";
import { refreshStorefront } from "@/modules/storefront/server/cache";

export async function GET() {
  return handle(async () => {
    await assertAdminAccess();

    return Response.json({ data: await getPromotionCampaign(await getAdminContext()) });
  });
}

export async function PUT(request: Request) {
  return handle(async () => {
    await assertAdminAccess(true);

    const context = await getAdminContext();
    const campaign = await savePromotionCampaign(context, await jsonBody(request));

    await refreshStorefront(context);

    return Response.json({ data: campaign });
  });
}
