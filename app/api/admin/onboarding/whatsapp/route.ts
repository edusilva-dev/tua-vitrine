import { assertAdminAccess, getAdminContext } from "@/lib/server/context";
import { handle, jsonBody } from "@/lib/server/http";
import { refreshStorefront } from "@/modules/storefront/server/cache";
import { saveWhatsapp } from "@/modules/stores/server/service";

export async function PUT(request: Request) {
  return handle(async () => {
    await assertAdminAccess(true);

    const context = await getAdminContext();
    const store = await saveWhatsapp(context, await jsonBody(request));

    await refreshStorefront(context);

    return Response.json({ data: store });
  });
}
