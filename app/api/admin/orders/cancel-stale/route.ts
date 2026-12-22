import { assertAdminAccess, getAdminContext } from "@/lib/server/context";
import { handle } from "@/lib/server/http";
import { cancelStaleOrders } from "@/modules/orders/server/service";

export async function POST() {
  return handle(async () => {
    await assertAdminAccess(true);

    return Response.json({ data: await cancelStaleOrders(await getAdminContext()) });
  });
}
