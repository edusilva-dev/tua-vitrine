import { CircleCheck, Inbox, Wallet } from "lucide-react";
import { money } from "@/lib/format";
import type { OrderSummaryDTO } from "../contracts";

export function OrdersSummary({ summary }: { summary: OrderSummaryDTO }) {
  const cards = [
    {
      label: "Recebidos no mês",
      value: summary.received,
      icon: Inbox,
      detail: "Carrinhos enviados pela vitrine",
    },
    {
      label: "Vendas confirmadas",
      value: summary.confirmed,
      icon: CircleCheck,
      detail: "Confirmados ou concluídos",
    },
    {
      label: "Valor vendido",
      value: money(summary.confirmedCents),
      icon: Wallet,
      detail: "Soma dos valores finais",
    },
  ];

  return (
    <section aria-label="Resumo do mês" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
      {cards.map(({ label, value, icon: Icon, detail }) => (
        <article
          key={label}
          className="min-w-0 rounded-xl border bg-card p-4 last:col-span-2 sm:p-5 sm:last:col-span-1"
        >
          <div className="mb-2 flex items-center sm:mb-4 justify-between gap-3">
            <h2 className="min-w-0 text-xs font-medium text-muted-foreground">{label}</h2>
            <span className="hidden rounded-lg bg-brand-soft sm:block p-2 text-brand-icon">
              <Icon aria-hidden="true" size={17} />
            </span>
          </div>
          <p className="font-heading text-2xl font-semibold break-words tabular-nums">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </article>
      ))}
    </section>
  );
}
