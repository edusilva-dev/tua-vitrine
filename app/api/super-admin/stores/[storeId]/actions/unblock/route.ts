import { handle, jsonBody } from "@/lib/server/http";
import { setStoreBlocked } from "@/modules/platform-admin/server/actions";
import { refreshStorefront } from "@/modules/storefront/server/cache";

export async function POST(request: Request, { params }: { params: Promise<{ storeId: string }> }) {
  return handle(async () => {
    const { storeId } = await params;

    await setStoreBlocked(storeId, false, await jsonBody(request));
    await refreshStorefront({ storeId });

    return Response.json({ data: { updated: true } });
  });
}
