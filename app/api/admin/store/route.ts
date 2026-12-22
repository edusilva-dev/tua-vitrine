import { assertAdminAccess, getAdminContext } from "@/lib/server/context";
import { handle, jsonBody } from "@/lib/server/http";
import { refreshStorefront } from "@/modules/storefront/server/cache";
import { getCurrentStore, saveSettings } from "@/modules/stores/server/service";

export async function GET() {
  return handle(async () => Response.json({ data: await getCurrentStore() }));
}

export async function PATCH(request: Request) {
  return handle(async () => {
    await assertAdminAccess(true);

    const context = await getAdminContext();
    const store = await saveSettings(context, await jsonBody(request));

    await refreshStorefront(context);

    return Response.json({ data: store });
  });
}
