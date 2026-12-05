import { assertAdminAccess, getAdminContext } from "@/lib/server/context";
import { handle, jsonBody } from "@/lib/server/http";
import { archiveProducts, listProducts, saveProduct } from "@/modules/catalog/server/service";
import { refreshStorefront } from "@/modules/storefront/server/cache";

export async function GET(request: Request) {
  return handle(async () => {
    const params = new URL(request.url).searchParams;

    return Response.json(
      await listProducts(await getAdminContext(), {
        q: params.get("q") ?? "",
        category: params.get("category") ?? "",
        available: params.get("available") ?? "",
        page: Number(params.get("page") ?? 1),
      })
    );
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    await assertAdminAccess(true);

    const context = await getAdminContext();
    const product = await saveProduct(
      context,
      await jsonBody(request),
      undefined,
      request.headers.get("idempotency-key") ?? undefined
    );

    await refreshStorefront(context);

    return Response.json({ data: product }, { status: 201 });
  });
}

export async function DELETE(request: Request) {
  return handle(async () => {
    await assertAdminAccess(true);

    const context = await getAdminContext();
    const result = await archiveProducts(context, await jsonBody(request));

    await refreshStorefront(context);

    return Response.json({ data: result });
  });
}
