import { handle, jsonBody } from "@/lib/server/http";
import { reconcilePlatformStoreBilling } from "@/modules/platform-admin/server/billing";
import { refreshStorefront } from "@/modules/storefront/server/cache";

export async function POST(request: Request, { params }: { params: Promise<{ storeId: string }> }) {
  return handle(async () => {
    const { storeId } = await params;
    const result = await reconcilePlatformStoreBilling(storeId, await jsonBody(request));

    await refreshStorefront({ storeId });

    return Response.json({ data: result });
  });
}
