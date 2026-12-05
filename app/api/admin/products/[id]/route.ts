import { assertAdminAccess, getAdminContext } from "@/lib/server/context";
import { handle, jsonBody } from "@/lib/server/http";
import { archiveProduct, getProduct, saveProduct } from "@/modules/catalog/server/service";
import { refreshStorefront } from "@/modules/storefront/server/cache";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, route: RouteContext) {
  return handle(async () =>
    Response.json({ data: await getProduct(await getAdminContext(), (await route.params).id) })
  );
}

export async function PATCH(request: Request, route: RouteContext) {
  return handle(async () => {
    await assertAdminAccess(true);

    const context = await getAdminContext();
    const product = await saveProduct(context, await jsonBody(request), (await route.params).id);

    await refreshStorefront(context);

    return Response.json({ data: product });
  });
}

export async function DELETE(_request: Request, route: RouteContext) {
  return handle(async () => {
    await assertAdminAccess(true);
    const context = await getAdminContext();

    await archiveProduct(context, (await route.params).id);
    await refreshStorefront(context);

    return Response.json({ data: { archived: true } });
  });
}
