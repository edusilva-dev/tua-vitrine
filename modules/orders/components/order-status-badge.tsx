import { Badge } from "@/components/ui/badge";
import { type OrderDTO, orderStatusLabels } from "../contracts";

const variants = {
  NEW: "default",
  CONFIRMED: "secondary",
  COMPLETED: "outline",
  CANCELED: "destructive",
} as const;

export function OrderStatusBadge({ order }: { order: Pick<OrderDTO, "status" | "stale"> }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      <Badge variant={variants[order.status]}>{orderStatusLabels[order.status]}</Badge>
      {order.stale ? <Badge variant="outline">Sem resposta</Badge> : null}
    </span>
  );
}
