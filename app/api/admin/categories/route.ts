import { assertAdminAccess, getAdminContext } from "@/lib/server/context";
import { handle, jsonBody } from "@/lib/server/http";
import { listCategories, reorderCategories } from "@/modules/catalog/server/service";
import { refreshStorefront } from "@/modules/storefront/server/cache";

export async function GET() {
  return handle(async () => Response.json({ data: await listCategories(await getAdminContext()) }));
}

export async function PUT(request: Request) {
  return handle(async () => {
    await assertAdminAccess(true);
    const context = await getAdminContext();

    await reorderCategories(context, await jsonBody(request));
    await refreshStorefront(context);

    return Response.json({ data: { updated: true } });
  });
}
