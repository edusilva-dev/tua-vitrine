"use client";

import { Loader2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { CurrencyInput } from "@/components/currency-input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api } from "@/lib/client/http";
import { money } from "@/lib/format";
import {
  MAX_ORDER_CENTS,
  type OrderDTO,
  type OrderStatus,
  type OrderUpdateInput,
} from "../contracts";
import { formatOrderDate } from "./format";
import { OrderStatusBadge } from "./order-status-badge";

type Action = { status: OrderStatus; label: string; success: string; primary?: boolean };

const actions: Record<OrderStatus, Action[]> = {
  NEW: [
    { status: "CONFIRMED", label: "Confirmar venda", success: "Venda confirmada.", primary: true },
    { status: "CANCELED", label: "Cancelar pedido", success: "Pedido cancelado." },
  ],
  CONFIRMED: [
    {
      status: "COMPLETED",
      label: "Marcar como concluído",
      success: "Pedido concluído.",
      primary: true,
    },
    { status: "CANCELED", label: "Cancelar pedido", success: "Pedido cancelado." },
  ],
  COMPLETED: [{ status: "CONFIRMED", label: "Reabrir pedido", success: "Pedido reaberto." }],
  CANCELED: [{ status: "NEW", label: "Reabrir pedido", success: "Pedido reaberto." }],
};

export function OrderDetail({ order, onClose }: { order: OrderDTO; onClose: () => void }) {
  const router = useRouter();
  const [finalCents, setFinalCents] = useState(order.finalCents ?? order.subtotalCents);
  const [note, setNote] = useState(order.note);
  const [saving, setSaving] = useState<OrderStatus | null>(null);
  const [error, setError] = useState("");
  const sold = order.status === "CONFIRMED" || order.status === "COMPLETED";
  const changed =
    note.trim() !== order.note ||
    (sold && finalCents !== (order.finalCents ?? order.subtotalCents));

  async function save(status: OrderStatus, success: string) {
    setSaving(status);
    setError("");

    const payload: OrderUpdateInput = {
      currentStatus: order.status,
      status,
      finalCents: order.status === "CANCELED" ? null : finalCents,
      note,
    };

    try {
      await api(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      toast.success(success);
      onClose();
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : "Não foi possível salvar. Tente novamente."
      );
      setSaving(null);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-1rem)] overflow-y-auto sm:max-w-lg"
      >
        <DialogClose asChild>
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-3 right-3"
            aria-label="Fechar pedido"
            disabled={saving !== null}
          >
            <X aria-hidden="true" />
          </Button>
        </DialogClose>
        <DialogHeader className="pr-10 text-left">
          <OrderStatusBadge order={order} />
          <DialogTitle className="font-heading text-xl">Pedido #{order.number}</DialogTitle>
          <DialogDescription>
            Recebido em {formatOrderDate(order.createdAt)}. Busque por “#{order.number}” no WhatsApp
            para achar a conversa.
          </DialogDescription>
        </DialogHeader>
        <ul className="divide-y rounded-xl border px-4">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-4 py-3 text-sm">
              <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                {item.quantity}x {item.label}
              </span>
              <span className="shrink-0 tabular-nums">
                {money(item.unitPriceCents * item.quantity)}
              </span>
            </li>
          ))}
          <li className="flex justify-between gap-4 py-3 text-sm font-semibold">
            <span>Subtotal da vitrine</span>
            <span className="tabular-nums">{money(order.subtotalCents)}</span>
          </li>
        </ul>
        {order.status !== "CANCELED" ? (
          <div>
            <Label htmlFor="order-final">Valor final</Label>
            <CurrencyInput
              id="order-final"
              value={finalCents}
              maxCents={MAX_ORDER_CENTS}
              onChange={(value) => setFinalCents(value ?? 0)}
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              {sold
                ? "Entra no valor vendido do mês."
                : "Ajuste se combinou frete ou desconto. É salvo ao confirmar a venda."}
            </p>
          </div>
        ) : null}
        <div className="ph-no-capture">
          <Label htmlFor="order-note">Anotação (opcional)</Label>
          <Textarea
            id="order-note"
            className="mt-2"
            maxLength={160}
            placeholder="Ex.: retirar na loja sexta à tarde"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <p className="mt-1.5 text-xs text-muted-foreground">Só você vê. {note.length}/160</p>
        </div>
        {error ? (
          <p role="alert" className="field-error">
            {error}
          </p>
        ) : null}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {actions[order.status].map((action) => (
            <Button
              key={action.status}
              variant={action.primary ? "default" : "outline"}
              disabled={saving !== null}
              onClick={() => void save(action.status, action.success)}
            >
              {saving === action.status ? <Loader2 className="animate-spin" /> : null}
              {action.label}
            </Button>
          ))}
          {changed ? (
            <Button
              variant="secondary"
              disabled={saving !== null}
              onClick={() => void save(order.status, "Alterações salvas.")}
            >
              {saving === order.status ? <Loader2 className="animate-spin" /> : null}
              Salvar alterações
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
