import { z } from "zod";
import { assertAdminAccess, getAdminContext } from "@/lib/server/context";
import { AppError, handle, jsonBody } from "@/lib/server/http";
import { updateOrder } from "@/modules/orders/server/service";

export async function PATCH(request: Request, route: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await assertAdminAccess(true);
    const context = await getAdminContext();
    const { id } = await route.params;

    if (!z.string().uuid().safeParse(id).success)
      throw new AppError(404, "NOT_FOUND", "Pedido não encontrado.");

    return Response.json({ data: await updateOrder(context, id, await jsonBody(request)) });
  });
}
