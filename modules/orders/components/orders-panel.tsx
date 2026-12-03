"use client";

import { ChevronLeft, ChevronRight, Loader2, Search, ShoppingBag } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/client/http";
import { money } from "@/lib/format";
import {
  type OrderDTO,
  type OrderFilters,
  type OrderListDTO,
  orderStatusSchema,
  STALE_ORDER_DAYS,
} from "../contracts";
import { formatOrderDate } from "./format";
import { OrderDetail } from "./order-detail";
import { OrderStatusBadge } from "./order-status-badge";

const filterLabels = {
  NEW: "Novos",
  CONFIRMED: "Confirmados",
  COMPLETED: "Concluídos",
  CANCELED: "Cancelados",
} as const;

function ordersUrl({ status, number, page }: Partial<OrderFilters>) {
  const params = new URLSearchParams();

  if (status) params.set("status", status);

  if (number) params.set("number", String(number));

  if (page && page > 1) params.set("page", String(page));

  const query = params.toString();

  return query ? `/admin/orders?${query}` : "/admin/orders";
}

function StaleOrders({ count }: { count: number }) {
  const router = useRouter();
  const [canceling, setCanceling] = useState(false);

  async function cancel() {
    setCanceling(true);

    try {
      const { canceled } = await api<{ canceled: number }>("/api/admin/orders/cancel-stale", {
        method: "POST",
      });

      toast.success(canceled === 1 ? "1 pedido cancelado." : `${canceled} pedidos cancelados.`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível cancelar.");
    } finally {
      setCanceling(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm">
        {count === 1 ? "1 pedido está" : `${count} pedidos estão`} há mais de {STALE_ORDER_DAYS}{" "}
        dias sem resposta.
      </p>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="outline" size="sm" disabled={canceling}>
            {canceling ? <Loader2 className="animate-spin" /> : null}
            Cancelar os sem resposta
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar pedidos sem resposta?</AlertDialogTitle>
            <AlertDialogDescription>
              Todos os pedidos novos com mais de {STALE_ORDER_DAYS} dias serão marcados como
              cancelados. Você pode reabrir cada um depois.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void cancel()}>Cancelar pedidos</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function OrderRow({ order, onOpen }: { order: OrderDTO; onOpen: () => void }) {
  const [first, ...others] = order.items;

  return (
    <li className="border-b last:border-0">
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-start justify-between gap-4 p-4 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:p-5"
      >
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-heading font-semibold">#{order.number}</span>
            <OrderStatusBadge order={order} />
          </span>
          <span className="mt-2 block truncate text-sm">
            {first ? `${first.quantity}x ${first.label}` : null}
            {others.length ? ` e mais ${others.length}` : null}
          </span>
          <span className="mt-1 block text-xs text-muted-foreground">
            {formatOrderDate(order.createdAt)}
          </span>
        </span>
        <span className="shrink-0 font-semibold tabular-nums">
          {money(order.finalCents ?? order.subtotalCents)}
        </span>
      </button>
    </li>
  );
}

export function OrdersPanel({ result, filters }: { result: OrderListDTO; filters: OrderFilters }) {
  const [selected, setSelected] = useState<OrderDTO | null>(null);
  const filtered = Boolean(filters.status || filters.number);

  return (
    <section aria-label="Lista de pedidos" className="space-y-4">
      {result.staleCount ? <StaleOrders count={result.staleCount} /> : null}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <nav aria-label="Filtrar por status" className="flex flex-wrap gap-2">
          {[undefined, ...orderStatusSchema.options].map((status) => (
            <Button
              key={status ?? "ALL"}
              asChild
              size="sm"
              variant={filters.status === status ? "default" : "outline"}
            >
              <Link
                href={ordersUrl({ status })}
                aria-current={filters.status === status ? "page" : undefined}
              >
                {status ? filterLabels[status] : "Todos"}
              </Link>
            </Button>
          ))}
        </nav>
        <Form action="/admin/orders" className="flex items-end gap-2">
          <div className="min-w-0 flex-1 lg:w-44">
            <Label htmlFor="order-number">Número do pedido</Label>
            <Input
              key={filters.number ?? ""}
              id="order-number"
              name="number"
              inputMode="numeric"
              autoComplete="off"
              className="mt-2"
              placeholder="1042"
              defaultValue={filters.number}
            />
          </div>
          <Button type="submit" variant="outline" size="icon" aria-label="Buscar pedido">
            <Search aria-hidden="true" />
          </Button>
        </Form>
      </div>
      {result.items.length ? (
        <ul className="overflow-hidden rounded-xl border bg-card">
          {result.items.map((order) => (
            <OrderRow key={order.id} order={order} onOpen={() => setSelected(order)} />
          ))}
        </ul>
      ) : (
        <div className="grid place-items-center gap-3 rounded-xl border bg-card px-6 py-14 text-center">
          <ShoppingBag className="size-8 text-muted-foreground" aria-hidden="true" />
          <div>
            <p className="font-medium">
              {filtered ? "Nenhum pedido encontrado" : "Seu primeiro pedido aparece aqui"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {filtered
                ? "Tente outro número ou status."
                : "Compartilhe sua vitrine para os clientes montarem o carrinho."}
            </p>
          </div>
          {filtered ? (
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/orders">Ver todos</Link>
            </Button>
          ) : null}
        </div>
      )}
      {result.totalPages > 1 ? (
        <nav aria-label="Páginas de pedidos" className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Página {result.page} de {result.totalPages}
          </p>
          <div className="flex gap-2">
            {result.page > 1 ? (
              <Button asChild variant="outline" size="sm">
                <Link href={ordersUrl({ ...filters, page: result.page - 1 })}>
                  <ChevronLeft aria-hidden="true" /> Anterior
                </Link>
              </Button>
            ) : null}
            {result.page < result.totalPages ? (
              <Button asChild variant="outline" size="sm">
                <Link href={ordersUrl({ ...filters, page: result.page + 1 })}>
                  Próxima <ChevronRight aria-hidden="true" />
                </Link>
              </Button>
            ) : null}
          </div>
        </nav>
      ) : null}
      {selected ? (
        <OrderDetail key={selected.id} order={selected} onClose={() => setSelected(null)} />
      ) : null}
    </section>
  );
}
