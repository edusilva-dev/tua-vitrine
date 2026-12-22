import { AppError, handle, jsonBody } from "@/lib/server/http";
import { anonymousSession, assertSameOrigin, rateLimit } from "@/lib/server/session";
import { limitVisitor } from "@/lib/server/visitor-rate-limit";
import { createOrder } from "@/modules/orders/server/service";
import { getStoreBySlug } from "@/modules/stores/server/service";

export async function POST(request: Request, route: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    await assertSameOrigin();
    const store = await getStoreBySlug((await route.params).slug);

    if (!store) throw new AppError(404, "NOT_FOUND", "Loja não encontrada.");

    await limitVisitor(request.headers, `order:${store.id}`, 20);
    const sessionId = await anonymousSession();

    rateLimit(`order:${sessionId}`, 10);

    return Response.json(
      { data: await createOrder({ storeId: store.id }, sessionId, await jsonBody(request)) },
      { status: 201 }
    );
  });
}
