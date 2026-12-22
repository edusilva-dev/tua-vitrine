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
    { label: "Cliques no banner", value: results.bannerClicks.toLocaleString("pt-BR") },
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
        Visitantes são as pessoas que abriram a campanha pelo banner ou pelo link. Produtos vistos e
        WhatsApp contam o que elas fizeram nas {CAMPAIGN_ATTRIBUTION_HOURS} horas seguintes. Pedidos
        e valor vendido contam só os produtos adicionados ao carrinho dentro da campanha.
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 xl:grid-cols-6">
        {items.map(({ label, value, detail }) => (
          <div key={label} className="min-w-0">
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
