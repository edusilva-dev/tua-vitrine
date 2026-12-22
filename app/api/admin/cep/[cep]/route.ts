import { assertAdminAccess, getAdminIdentity } from "@/lib/server/context";
import { handle } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/session";
import { lookupPostalCode } from "@/modules/stores/server/postal-code";

export async function GET(_request: Request, route: { params: Promise<{ cep: string }> }) {
  return handle(async () => {
    await assertAdminAccess();
    const { userId } = await getAdminIdentity();

    rateLimit(`postal-code:${userId ?? "local"}`, 30);

    return Response.json({ data: await lookupPostalCode((await route.params).cep) });
  });
}
