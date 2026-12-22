import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { money } from "@/lib/format";
import { billingPlanSchema, billingPlans, PLAN_CAPABILITIES } from "@/modules/billing/contracts";
import { LandingAnalytics } from "@/modules/observability/components/landing-analytics";
import { cartMessage } from "@/modules/storefront/whatsapp";
import { catalogGuide, type Guide, type GuideSection, guides } from "../guides";
import { GuideLinks } from "./guide-links";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { StorefrontExample } from "./storefront-example";

const EXAMPLE_ORDER_NUMBER = 1042;

const headingClass = "font-heading text-2xl font-semibold tracking-[-0.03em] sm:text-3xl";

function exampleMessage({ store, products }: Guide["example"]) {
  return cartMessage(
    store,
    products.map(({ name, option, priceCents, quantity }) => ({
      productId: name,
      variantId: null,
      name,
      quantity,
      product: null,
      label: option ? `${name} · ${option}` : name,
      priceCents,
      available: true,
    })),
    EXAMPLE_ORDER_NUMBER
  );
}

function Comparison({ columns, rows }: NonNullable<GuideSection["comparison"]>) {
  return (
    <div className="mt-6 overflow-hidden rounded-2xl border border-foreground/8">
      <table className="w-full table-fixed text-left text-xs leading-5 sm:text-sm sm:leading-6">
        <thead className="bg-brand-mist text-foreground">
          <tr>
            <td className="w-[28%] p-3 sm:p-4" />
            {columns.map((column) => (
              <th key={column} scope="col" className="p-3 font-semibold sm:p-4">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, first, second]) => (
            <tr key={label} className="border-t border-foreground/8 align-top">
              <th scope="row" className="p-3 font-medium text-foreground sm:p-4">
                {label}
              </th>
              <td className="p-3 sm:p-4">{first}</td>
              <td className="p-3 sm:p-4">{second}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Section({ section }: { section: GuideSection }) {
  return (
    <section className="text-brand-copy">
      <h2 className={`${headingClass} text-foreground`}>{section.title}</h2>
      {section.paragraphs?.map((paragraph) => (
        <p key={paragraph} className="mt-4 leading-7">
          {paragraph}
        </p>
      ))}
      {section.steps ? (
        <ol className="mt-6 space-y-6">
          {section.steps.map((step, index) => (
            <li key={step.title} className="flex gap-4">
              <span
                aria-hidden="true"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-mist text-sm font-semibold text-brand-ink-green"
              >
                {index + 1}
              </span>
              <div>
                <h3 className="pt-0.5 font-heading text-lg font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="mt-1 leading-7">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
      {section.list ? (
        <ul className="mt-5 space-y-3">
          {section.list.map((item) => (
            <li key={item} className="flex gap-3 leading-7">
              <Check aria-hidden="true" className="mt-1.5 size-4 shrink-0 text-brand-ink-green" />
              {item}
            </li>
          ))}
        </ul>
      ) : null}
      {section.template ? (
        <figure className="mt-6 rounded-2xl border border-foreground/8 bg-brand-card-soft p-5 sm:p-6">
          <figcaption className="text-sm font-semibold text-foreground">
            {section.template.label}
          </figcaption>
          <p className="mt-3 text-sm leading-6 break-words whitespace-pre-line">
            {section.template.text}
          </p>
        </figure>
      ) : null}
      {section.comparison ? <Comparison {...section.comparison} /> : null}
      {section.source ? (
        <p className="mt-4 text-sm">
          Fonte:{" "}
          <a
            href={section.source.href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-foreground underline underline-offset-4"
          >
            {section.source.label}
            <span className="sr-only"> (abre em nova aba)</span>
          </a>
        </p>
      ) : null}
    </section>
  );
}

export function GuidePage({ guide }: { guide: Guide }) {
  const { example } = guide;

  return (
    <div className="min-h-svh overflow-x-clip bg-background text-foreground">
      <LandingAnalytics page={guide.page} />
      <SiteHeader />
      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-14 px-5 py-12 lg:grid-cols-[1.04fr_.96fr] lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <nav aria-label="Caminho da página" className="text-sm text-brand-copy">
              <ol className="flex flex-wrap gap-2">
                <li>
                  <Link href="/" className="underline-offset-4 hover:underline">
                    Início
                  </Link>
                </li>
                {guide === catalogGuide ? null : (
                  <li>
                    <span aria-hidden="true">/ </span>
                    <Link href={catalogGuide.path} className="underline-offset-4 hover:underline">
                      Catálogo digital
                    </Link>
                  </li>
                )}
                <li aria-current="page">
                  <span aria-hidden="true">/ </span>
                  {guide === catalogGuide ? "Catálogo digital" : guide.linkLabel}
                </li>
              </ol>
            </nav>
            <p className="eyebrow mt-8">{guide.eyebrow}</p>
            <h1 className="font-heading text-3xl leading-[1.12] font-semibold tracking-[-0.04em] sm:text-4xl lg:text-5xl">
              {guide.heading}
            </h1>
            <p className="mt-6 max-w-xl leading-7 text-brand-copy sm:text-lg sm:leading-8">
              {guide.intro}
            </p>
            <Button asChild size="lg" className="mt-8 h-12 bg-brand-forest px-6 hover:bg-primary">
              <Link
                href="/cadastro"
                data-analytics-cta="create_store"
                data-analytics-location="hero"
              >
                Criar meu catálogo grátis
                <ArrowRight />
              </Link>
            </Button>
            <p className="mt-4 text-sm text-brand-copy">Sem cartão de crédito.</p>
          </div>
          <figure className="relative mx-auto w-full max-w-xl">
            <div className="relative">
              <div className="absolute -inset-3 rotate-2 rounded-[2rem] bg-brand-lime/70 sm:-inset-5" />
              <StorefrontExample
                {...example}
                label="EXEMPLO"
                products={example.products.map(({ name, priceCents, tone }) => ({
                  name,
                  tone,
                  price: money(priceCents),
                }))}
              />
            </div>
            <figcaption className="mt-8 text-center text-xs text-brand-copy">
              Loja e produtos fictícios, para ilustrar.
            </figcaption>
          </figure>
        </section>

        <div className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-3xl space-y-14 px-5">
            {guide.sections.map((section) => (
              <Section key={section.title} section={section} />
            ))}
          </div>
        </div>

        <section className="bg-brand-forest py-16 text-white sm:py-20">
          <div className="mx-auto grid max-w-5xl items-center gap-10 px-5 md:grid-cols-2 lg:px-8">
            <div>
              <h2 className={headingClass}>O pedido chega assim</h2>
              <p className="mt-4 leading-7 text-white/75">
                O cliente monta o carrinho e o WhatsApp abre com a mensagem pronta. Você confirma a
                disponibilidade e combina pagamento e entrega.
              </p>
            </div>
            <p className="rounded-2xl rounded-tr-sm bg-brand-lime p-5 text-sm leading-6 break-words whitespace-pre-line text-brand-forest">
              {exampleMessage(example)}
            </p>
          </div>
        </section>

        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-5xl px-5 lg:px-8">
            <h2 className={headingClass}>Quanto custa</h2>
            <dl className="mt-8 grid gap-4 md:grid-cols-3">
              {billingPlanSchema.options.map((plan) => {
                const { productLimit, imagesPerProductLimit } = PLAN_CAPABILITIES[plan];

                return (
                  <div key={plan} className="rounded-2xl border border-foreground/8 bg-white p-6">
                    <dt className="font-heading font-semibold">{billingPlans[plan].name}</dt>
                    <dd className="mt-2 font-heading text-2xl font-semibold">
                      {money(billingPlans[plan].amountCents)}
                      <span className="font-sans text-sm font-normal text-brand-copy">
                        {" "}
                        por mês
                      </span>
                    </dd>
                    <dd className="mt-3 text-sm leading-6 text-brand-copy">
                      Até {productLimit.toLocaleString("pt-BR")} produtos, com{" "}
                      {imagesPerProductLimit === 1
                        ? "uma foto em cada"
                        : `até ${imagesPerProductLimit} fotos em cada`}
                    </dd>
                  </div>
                );
              })}
            </dl>
            <Link
              href="/#planos"
              className="mt-6 inline-flex items-center gap-2 text-sm font-medium underline underline-offset-4"
            >
              Comparar todos os recursos
            </Link>
          </div>
        </section>

        <section className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-5">
            <h2 className={headingClass}>Perguntas frequentes</h2>
            <div className="mt-8 divide-y divide-foreground/8 border-y border-foreground/8">
              {guide.questions.map(({ question, answer }) => (
                <div key={question} className="py-6">
                  <h3 className="font-heading font-semibold">{question}</h3>
                  <p className="mt-2 leading-7 text-brand-copy">{answer}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-brand-mist py-16 sm:py-20">
          <div className="mx-auto flex max-w-5xl flex-col items-center px-5 text-center">
            <h2 className={headingClass}>Comece pelos produtos que mais saem.</h2>
            <p className="mt-4 text-brand-copy">Crie seu catálogo hoje, grátis e sem cartão.</p>
            <Button asChild size="lg" className="mt-7 h-12 bg-brand-forest px-7 hover:bg-primary">
              <Link
                href="/cadastro"
                data-analytics-cta="create_store"
                data-analytics-location="final_cta"
              >
                Criar meu catálogo grátis
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </section>

        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 lg:px-8">
            <h2 className={headingClass}>Veja também</h2>
            <GuideLinks className="mt-8" guides={guides.filter((item) => item !== guide)} />
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
