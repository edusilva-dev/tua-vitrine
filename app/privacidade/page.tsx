import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Privacidade e cookies",
  description: "Como a tua vitrine usa métricas e protege os dados de quem usa o produto.",
};

export default async function PrivacyPage({
  searchParams,
}: {
  searchParams: Promise<{ retorno?: string }>;
}) {
  const params = await searchParams;
  const returnToAdmin = params.retorno === "/admin";

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="border-b border-foreground/8">
        <div className="mx-auto flex h-18 max-w-4xl items-center justify-between px-5">
          <Link href="/" aria-label="Voltar para a página inicial">
            <BrandLogo className="h-8 text-primary sm:h-10" />
          </Link>
          <Button asChild variant="outline">
            <Link href={returnToAdmin ? "/admin" : "/"}>
              {returnToAdmin ? "Voltar ao painel" : "Voltar"}
            </Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-5 py-12 sm:py-16">
        <p className="eyebrow">PRIVACIDADE E COOKIES</p>
        <h1 className="mt-3 max-w-2xl font-heading text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
          Seus dados, com clareza
        </h1>
        <p className="mt-5 max-w-2xl leading-7 text-brand-copy-subtle">
          Esta página explica o uso de métricas e o registro de pedidos pela tua vitrine. Ela
          complementa os demais avisos de privacidade aplicáveis à conta e à loja.
        </p>

        <div className="mt-12 space-y-10 text-sm leading-7 text-brand-copy">
          <section>
            <h2 className="font-heading text-xl font-semibold text-foreground">O que medimos</h2>
            <p className="mt-3">
              Registramos eventos controlados, como visita à landing page, clique em chamada para
              ação, criação de produto, visualização de catálogo e clique no WhatsApp. Na landing
              page e nas vitrines públicas, a medição é automática, agregada e cookieless.
            </p>
            <p className="mt-3">
              O navegador não envia identificadores de usuário, loja ou produto, nome, e-mail,
              telefone, mensagens do WhatsApp, texto de busca, nome de produto ou conteúdo livre. O
              PostHog não usa cookies nem armazenamento local ou de sessão para a medição e remove o
              endereço IP antes do enriquecimento. Perfis de pessoas e gravação de sessão ficam
              desativados nessas páginas públicas.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold text-foreground">
              Pedidos enviados pela vitrine
            </h2>
            <p className="mt-3">
              Quando você envia o carrinho pelo WhatsApp, a tua vitrine registra para a loja os
              itens, as quantidades, os valores, a data e um número de pedido. Um identificador
              anônimo da visita evita registros repetidos e mostra à loja se o pedido veio de uma
              campanha. Não pedimos nem guardamos seu nome, telefone ou endereço nesse registro, e
              não temos acesso à conversa no WhatsApp.
            </p>
            <p className="mt-3">
              A loja pode marcar o andamento, informar o valor final e escrever uma anotação interna
              no pedido. A conversa e os dados que você enviar nela são tratados diretamente pela
              loja.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold text-foreground">
              Para que usamos e quem fornece
            </h2>
            <p className="mt-3">
              Usamos essas informações para entender uso e conversão, localizar etapas confusas e
              priorizar melhorias. O fornecedor de analytics é o PostHog Cloud. O acesso ao projeto
              é restrito às pessoas responsáveis por produto e engenharia da tua vitrine.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold text-foreground">Sua escolha</h2>
            <p className="mt-3">
              As métricas agregadas da landing page e das vitrines públicas não dependem de
              consentimento. No painel do lojista, a captura começa somente depois de você
              selecionar “Aceitar métricas”. Esse aceite também permite gravações protegidas da
              navegação no painel para localizar dificuldades de uso. Todo texto e campo é ocultado
              por padrão; autenticação, suporte, feedback, cobrança, dados pessoais e preview não
              têm seu conteúdo gravado. Console, tráfego de rede e canvas também não são capturados.
              A recusa não bloqueia nenhum recurso. O botão “Privacidade”, disponível no painel,
              permite revisar ou revogar a escolha a qualquer momento.
            </p>
            <p className="mt-3">
              Guardamos no armazenamento local somente a versão e o resultado da escolha feita para
              o painel. Uma alteração material nesta política usa uma nova versão e solicita uma
              nova decisão.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold text-foreground">
              Eventos enviados pelo servidor
            </h2>
            <p className="mt-3">
              A captura server-side permanece desativada em produção. Ela só poderá ser ativada após
              a aprovação e o registro da base aplicável, da minimização, da retenção e de um
              mecanismo de oposição que também alcance rotinas administrativas e webhooks.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold text-foreground">
              Retenção, acesso e exclusão
            </h2>
            <p className="mt-3">
              A regra operacional das métricas do navegador é manter eventos por até 90 dias. As
              gravações protegidas do painel ficam por até 30 dias e começam somente em ambientes
              não produtivos durante a auditoria inicial. A pessoa responsável pela administração do
              produto revisa mensalmente a retenção e os membros com acesso ao PostHog. Pedidos de
              acesso, exclusão ou anonimização podem ser enviados para{" "}
              <a
                className="font-medium text-foreground underline underline-offset-4"
                href="mailto:suporte@usetuavitrine.com.br"
              >
                suporte@usetuavitrine.com.br
              </a>
              .
            </p>
            <p className="mt-3">
              Eventos públicos não contêm identificadores internos ou perfis. No painel aceito, o ID
              interno da conta e o grupo técnico da loja permitem localizar a sessão sem enviar
              nome, e-mail, telefone ou conteúdo livre. Registramos e respondemos solicitações
              relacionadas à coleta, à retenção e ao funcionamento dessas métricas.
            </p>
          </section>

          <section>
            <h2 className="font-heading text-xl font-semibold text-foreground">Atualizações</h2>
            <p className="mt-3">Última atualização: 3 de dezembro de 2026.</p>
          </section>
        </div>
      </main>
    </div>
  );
}
