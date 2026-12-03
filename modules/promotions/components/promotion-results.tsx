import { money } from "@/lib/format";
import { CAMPAIGN_ATTRIBUTION_HOURS, type PromotionResultsDTO } from "../contracts";

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
  }).format(new Date(value));
}

export function PromotionResults({ results }: { results: PromotionResultsDTO }) {
  const items = [
    { label: "Visitantes", value: results.visitors.toLocaleString("pt-BR") },
    { label: "Produtos vistos", value: results.productViews.toLocaleString("pt-BR") },
    { label: "Cliques no WhatsApp", value: results.whatsappClicks.toLocaleString("pt-BR") },
    {
      label: "Pedidos",
      value: results.orders.toLocaleString("pt-BR"),
      detail: `${results.confirmedOrders.toLocaleString("pt-BR")} ${
        results.confirmedOrders === 1 ? "confirmado" : "confirmados"
      }`,
    },
    { label: "Valor vendido", value: money(results.confirmedCents) },
  ];

  return (
    <section aria-labelledby="promotion-results" className="rounded-xl border bg-card p-6">
      <p className="eyebrow">RESULTADOS</p>
      <h2 id="promotion-results" className="mt-1 font-semibold">
        {results.endedAt
          ? `Campanha de ${formatDate(results.startedAt)} a ${formatDate(results.endedAt)}`
          : `Desde ${formatDate(results.startedAt)}`}
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
        Quem abriu a campanha e o que fez nas {CAMPAIGN_ATTRIBUTION_HOURS} horas seguintes.
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-5">
        {items.map(({ label, value, detail }) => (
          <div key={label} className="min-w-0 last:col-span-2 lg:last:col-span-1">
            <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-heading text-2xl font-semibold break-words tabular-nums">
              {value}
            </dd>
            {detail ? <dd className="text-xs text-muted-foreground">{detail}</dd> : null}
          </div>
        ))}
      </dl>
    </section>
  );
}
