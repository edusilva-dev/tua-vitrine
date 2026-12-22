import { redirect } from "next/navigation";
import { getAdminContext } from "@/lib/server/context";
import { getEntitlements } from "@/modules/billing/server/entitlements";
import { OrdersLocked } from "@/modules/orders/components/orders-locked";
import { OrdersPanel } from "@/modules/orders/components/orders-panel";
import { OrdersSummary } from "@/modules/orders/components/orders-summary";
import { orderFiltersSchema } from "@/modules/orders/contracts";
import { countMonthOrders, getOrderSummary, listOrders } from "@/modules/orders/server/service";
import { getCurrentStore } from "@/modules/stores/server/service";

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getCurrentStore())) redirect("/admin/onboarding");

  const context = await getAdminContext();
  const { canManageOrders } = await getEntitlements(context);
  const header = (
    <header>
      <p className="eyebrow">PEDIDOS</p>
      <h1 className="page-title">Pedidos da vitrine</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Cada carrinho enviado pelo WhatsApp aparece aqui com um número, para você acompanhar até
        fechar a venda.
      </p>
    </header>
  );

  if (!canManageOrders)
    return (
      <div className="space-y-8">
        {header}
        <OrdersLocked monthOrders={await countMonthOrders(context)} />
      </div>
    );

  const filters = orderFiltersSchema.parse(await searchParams);
  const [summary, result] = await Promise.all([
    getOrderSummary(context),
    listOrders(context, filters),
  ]);

  return (
    <div className="space-y-8">
      {header}
      <OrdersSummary summary={summary} />
      <OrdersPanel result={result} filters={filters} />
    </div>
  );
}
