import { LockKeyhole } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function OrdersLocked({ monthOrders }: { monthOrders: number }) {
  return (
    <section className="rounded-xl border bg-card p-6">
      <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
        <LockKeyhole aria-hidden="true" size={19} />
      </span>
      <h2 className="mt-5 font-heading text-xl font-semibold">
        {monthOrders
          ? `Sua vitrine recebeu ${monthOrders} ${monthOrders === 1 ? "pedido" : "pedidos"} este mês.`
          : "Sua vitrine ainda não recebeu pedidos este mês."}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Os pedidos continuam chegando no seu WhatsApp em qualquer plano. No Profissional, você
        também vê os itens de cada um aqui, marca o que foi vendido e acompanha o valor do mês.
      </p>
      <Button asChild className="mt-5">
        <Link href="/admin/billing">Conhecer os planos</Link>
      </Button>
    </section>
  );
}
