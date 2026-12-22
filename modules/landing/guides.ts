import type { Metadata } from "next";
import { BRAND_NAME } from "@/lib/brand";
import { money } from "@/lib/format";
import { billingPlans, PLAN_CAPABILITIES } from "@/modules/billing/contracts";
import type { LandingPage } from "./pages";

export const GUIDES_PATH = "/catalogo-digital";

export type GuideProduct = {
  name: string;
  option?: string;
  priceCents: number;
  quantity: number;
  tone: "clay" | "sage";
};

export type GuideSection = {
  title: string;
  paragraphs?: string[];
  steps?: { title: string; description: string }[];
  list?: string[];
  template?: { label: string; text: string };
  comparison?: { columns: [string, string]; rows: [string, string, string][] };
  source?: { label: string; href: string };
};

export type Guide = {
  page: Exclude<LandingPage, "home">;
  path: string;
  linkLabel: string;
  linkDescription: string;
  title: string;
  description: string;
  eyebrow: string;
  heading: string;
  intro: string;
  example: { store: string; eyebrow: string; tagline: string; products: GuideProduct[] };
  sections: GuideSection[];
  questions: { question: string; answer: string }[];
  updatedAt: string;
};

const freeProducts = PLAN_CAPABILITIES.FREE.productLimit;
const essentialProducts = PLAN_CAPABILITIES.ESSENTIAL.productLimit;
const professionalProducts = PLAN_CAPABILITIES.PROFESSIONAL.productLimit.toLocaleString("pt-BR");
const paidPhotos = PLAN_CAPABILITIES.ESSENTIAL.imagesPerProductLimit;
const essentialPrice = money(billingPlans.ESSENTIAL.amountCents);

export const catalogGuide: Guide = {
  page: "catalogo-digital",
  path: GUIDES_PATH,
  linkLabel: "Catálogo digital grátis",
  linkDescription: "O que é, o que vem no plano grátis e como montar o seu.",
  title: "Catálogo digital grátis com pedidos no WhatsApp",
  description: `Crie grátis um catálogo digital com até ${freeProducts} produtos, sem cartão. O cliente escolhe pelo link e o pedido chega organizado no seu WhatsApp.`,
  eyebrow: "CATÁLOGO DIGITAL",
  heading: "Catálogo digital grátis para receber pedidos pelo WhatsApp",
  intro:
    "Cadastre seus produtos, compartilhe um link e receba no WhatsApp a lista do que o cliente escolheu, com quantidades e subtotal.",
  example: {
    store: "Casa Aurora",
    eyebrow: "PARA A CASA",
    tagline: "Detalhes que deixam a casa mais sua.",
    products: [
      { name: "Vaso Serena", priceCents: 8900, quantity: 1, tone: "clay" },
      { name: "Vela de lavanda", priceCents: 3900, quantity: 2, tone: "sage" },
    ],
  },
  sections: [
    {
      title: "O que é um catálogo digital",
      paragraphs: [
        "É a lista dos seus produtos em uma página da internet, com foto, preço e descrição. O cliente abre pelo celular, sem instalar nada, e vê sempre a versão mais recente.",
        "Na tua vitrine, o catálogo também tem carrinho. Em vez de receber um print e perguntar cor, tamanho e quantidade, você recebe a lista pronta e segue a conversa para combinar pagamento e entrega.",
      ],
    },
    {
      title: "PDF, catálogo com link ou loja virtual completa?",
      paragraphs: [
        "Os três servem para mostrar produtos. A diferença aparece no dia a dia, quando um preço muda ou alguém decide comprar.",
      ],
      steps: [
        {
          title: "PDF",
          description:
            "Bom para imprimir ou apresentar uma coleção fechada. Se o preço muda, é preciso gerar e enviar outro arquivo, e a versão antiga continua circulando.",
        },
        {
          title: "Catálogo com link",
          description:
            "Você altera o produto e o mesmo link já mostra o valor novo. Funciona bem para quem atende e fecha a venda em conversa.",
        },
        {
          title: "Loja virtual completa",
          description:
            "Tem pagamento, frete e emissão de pedidos no próprio site. Faz sentido quando você quer vender sem conversar com cada cliente, e pede mais tempo de configuração.",
        },
      ],
    },
    {
      title: "O que vem no plano grátis",
      paragraphs: ["O plano Free não tem prazo para acabar e não pede cartão. Ele inclui:"],
      list: [
        `Até ${freeProducts} produtos publicados, com uma foto em cada um`,
        "Categorias, variações de cor e tamanho e preço com desconto",
        "Carrinho com envio do pedido pelo WhatsApp",
        "Seu logo, endereço, horário de atendimento e Instagram",
        "Estatísticas dos últimos 7 dias",
        "A frase “Criado com tua vitrine” no rodapé da página",
      ],
    },
    {
      title: "Como montar o seu",
      steps: [
        {
          title: "Escolha os primeiros produtos",
          description: `Comece pelos ${freeProducts} que mais saem. Eles respondem à maior parte das perguntas e dão uma boa ideia da loja.`,
        },
        {
          title: "Prepare foto, nome e preço",
          description:
            "Use luz natural e fundo simples. No nome, diga o que é antes do detalhe: “Vela de lavanda 200 g” ajuda mais que “Encanto”.",
        },
        {
          title: "Cadastre e confira no celular",
          description:
            "Abra o link como se fosse cliente, coloque um produto no carrinho e envie um pedido de teste para o seu número.",
        },
        {
          title: "Coloque o link onde já perguntam preço",
          description:
            "Bio do Instagram, perfil do WhatsApp, Status e resposta para “tem catálogo?” são bons lugares para começar.",
        },
      ],
    },
    {
      title: "Quando a tua vitrine não é a melhor escolha",
      paragraphs: [
        "Se você precisa receber pagamento no site, calcular frete automaticamente ou controlar estoque, procure uma loja virtual completa. A tua vitrine organiza a escolha dos produtos e leva o cliente até a conversa; o restante você combina diretamente com ele.",
      ],
    },
  ],
  questions: [
    {
      question: "O catálogo é grátis até quando?",
      answer: `Não há prazo. Você pode continuar no Free com até ${freeProducts} produtos. O Essencial, com até ${essentialProducts} produtos, custa ${essentialPrice} por mês.`,
    },
    {
      question: "Vocês cobram comissão sobre as vendas?",
      answer:
        "Não. O pagamento acontece diretamente entre você e o cliente, sem passar pela tua vitrine.",
    },
    {
      question: "Meu cliente precisa criar uma conta?",
      answer:
        "Não. Ele abre o link, escolhe os produtos e envia o pedido. Só precisa ter WhatsApp para concluir.",
    },
    {
      question: "Preciso de computador para montar?",
      answer: "Não. O painel funciona no navegador do celular e do computador.",
    },
  ],
  updatedAt: "2026-12-04",
};

export const nicheGuides: Guide[] = [
  {
    page: "semijoias",
    path: `${GUIDES_PATH}/semijoias`,
    linkLabel: "Catálogo de semijoias",
    linkDescription: "Nomes, fotos, banho e tamanhos para a cliente escolher sem dúvida.",
    title: "Como criar um catálogo de semijoias online",
    description:
      "Veja como organizar, fotografar e descrever suas semijoias em um catálogo com link. Inclui modelo de descrição para copiar e começa grátis.",
    eyebrow: "CATÁLOGO DE SEMIJOIAS",
    heading: "Como criar um catálogo de semijoias que responde antes da pergunta",
    intro:
      "Reúna anéis, brincos, colares e pulseiras em um link. A cliente vê o preço e os detalhes, escolhe o tamanho e envia o pedido pronto para o seu WhatsApp.",
    example: {
      store: "Lume Semijoias",
      eyebrow: "NOVA COLEÇÃO",
      tagline: "Brilho leve para todos os dias.",
      products: [
        { name: "Argola média dourada", priceCents: 5900, quantity: 1, tone: "clay" },
        {
          name: "Anel solitário prateado",
          option: "Aro 16",
          priceCents: 7900,
          quantity: 1,
          tone: "sage",
        },
      ],
    },
    sections: [
      {
        title: "Monte o catálogo em cinco passos",
        steps: [
          {
            title: "Separe por tipo de peça",
            description:
              "Anéis, brincos, colares, pulseiras e conjuntos funcionam melhor que nomes de coleção, porque é assim que a cliente procura. Deixe a coleção para a descrição.",
          },
          {
            title: "Use um padrão nos nomes",
            description:
              "Tipo, formato e cor do banho, nessa ordem: “Brinco gota pequeno dourado”. Se você usa código do fornecedor, coloque no fim do nome para achar a peça quando o pedido chegar.",
          },
          {
            title: "Fotografe brilho e tamanho",
            description:
              "Luz natural de lado e fundo liso evitam reflexo. Uma foto da peça no corpo mostra a proporção que o close não mostra.",
          },
          {
            title: "Escreva o que sempre perguntam",
            description:
              "Banho, medida, tipo de fecho e garantia. Cada resposta na descrição é uma mensagem a menos antes da compra.",
          },
          {
            title: "Cadastre aros e cores como variações",
            description:
              "Assim o pedido chega com “Aro 16” escrito. Cada combinação pode ter o próprio preço e ser marcada como indisponível quando acabar.",
          },
        ],
      },
      {
        title: "Um modelo de descrição para copiar",
        paragraphs: [
          "Troque os dados pelos da sua peça e apague o que não souber. Informe milésimos e material antialérgico somente quando o fornecedor confirmar.",
        ],
        template: {
          label: "Modelo de descrição de semijoia",
          text: "Brinco argola média com banho dourado.\n\nBanho: ouro 18k, 5 milésimos\nMedida: 2,5 cm de diâmetro\nFecho: clique\nPeso: 3 g o par\nGarantia: 6 meses no banho\n\nCuidados: evite perfume, piscina e banho de mar. Guarde separado das outras peças.",
        },
      },
      {
        title: "Qual foto escolher quando só cabe uma",
        paragraphs: [
          `No plano grátis, cada produto tem uma foto. Para brincos e colares, prefira a peça no corpo, porque o tamanho é a maior dúvida. Para anéis e pulseiras, um close em fundo liso costuma mostrar melhor o acabamento. Nos planos pagos são até ${paidPhotos} fotos por produto.`,
        ],
      },
      {
        title: "Para quem revende ou trabalha com peças únicas",
        paragraphs: [
          "Quando uma peça única for vendida, marque como indisponível no painel. Ela deixa de poder ser pedida, e você evita combinar a mesma argola com duas clientes.",
          "A tua vitrine não controla estoque nem acerto de consignação. Se você trabalha com maleta, mantenha esse controle onde já faz hoje e use o catálogo para mostrar o que está com você.",
        ],
      },
    ],
    questions: [
      {
        question: "Posso usar as fotos do fornecedor?",
        answer:
          "Pergunte antes se ele autoriza o uso. Mesmo com autorização, misture fotos suas: elas mostram a peça que a cliente vai receber de verdade.",
      },
      {
        question: "É melhor mostrar o preço ou pedir para chamar?",
        answer:
          "Na tua vitrine, todo produto tem preço. Assim ninguém precisa chamar só para saber o valor, e a conversa começa com a peça já escolhida.",
      },
      {
        question: "Quantas peças cabem no catálogo?",
        answer: `São até ${freeProducts} no Free, ${essentialProducts} no Essencial e ${professionalProducts} no Profissional. Um anel com cinco aros conta como um produto.`,
      },
      {
        question: "A cliente paga pelo catálogo?",
        answer:
          "Não. Ela envia o pedido e vocês combinam Pix, cartão ou retirada pelo WhatsApp, como você já faz.",
      },
    ],
    updatedAt: "2026-12-04",
  },
  {
    page: "artesanato",
    path: `${GUIDES_PATH}/artesanato`,
    linkLabel: "Loja virtual para artesanato",
    linkDescription: "Pronta entrega, encomendas e preço do feito à mão em um só link.",
    title: "Loja virtual para artesanato: comece grátis",
    description:
      "Monte uma vitrine para seu artesanato com peças prontas e sob encomenda. Veja como calcular o preço, informar prazos e receber pedidos no WhatsApp.",
    eyebrow: "LOJA PARA ARTESANATO",
    heading: "Uma loja virtual para o seu artesanato, com encomendas pelo WhatsApp",
    intro:
      "Mostre peças prontas e sob encomenda em um link com o nome do seu ateliê. O cliente escolhe o modelo e vocês combinam os detalhes em conversa.",
    example: {
      store: "Ateliê da Ana",
      eyebrow: "FEITO À MÃO",
      tagline: "Crochê e cerâmica em pequenas quantidades.",
      products: [
        {
          name: "Cesto de crochê",
          option: "Médio",
          priceCents: 8900,
          quantity: 1,
          tone: "sage",
        },
        { name: "Caneca de cerâmica", priceCents: 6500, quantity: 2, tone: "clay" },
      ],
    },
    sections: [
      {
        title: "O fim da Elo7 e o endereço da sua loja",
        paragraphs: [
          "Em 11 de maio de 2026, a Enjoei anunciou o encerramento da Elo7, e a plataforma deixou de aceitar novos pedidos. Muitos ateliês precisaram refazer a divulgação, porque o link que os clientes conheciam era o da plataforma.",
          "Um link próprio para divulgar diminui essa dependência. Ele também facilita manter o contato: a conversa fica no seu WhatsApp, com clientes que você pode atender de novo.",
        ],
        source: {
          label: "IstoÉ Dinheiro: Enjoei anuncia encerramento da Elo7",
          href: "https://istoedinheiro.com.br/enjoei-anuncia-encerramento-das-operacoes-da-plataforma-elo7-2",
        },
      },
      {
        title: "Marketplace ou vitrine própria?",
        paragraphs: [
          "Um marketplace reúne pessoas que já estão procurando e costuma cobrar por venda. Uma vitrine própria não cobra comissão, mas é você quem leva as pessoas até ela.",
          "Os dois podem conviver. Use o marketplace para ser encontrado por quem ainda não conhece seu trabalho e a vitrine para quem chega pelo Instagram, pela feira ou por indicação.",
        ],
      },
      {
        title: "Como organizar peças prontas e encomendas",
        steps: [
          {
            title: "Crie duas categorias",
            description:
              "“Pronta entrega” e “Sob encomenda” respondem à primeira dúvida de quem precisa de um presente com data marcada.",
          },
          {
            title: "Coloque o prazo no começo da descrição",
            description:
              "Escreva “Produção em até 10 dias úteis, mais o envio”. O prazo no fim do texto quase sempre vira pergunta.",
          },
          {
            title: "Transforme escolhas em variações",
            description:
              "Cores de linha e tamanhos fixos funcionam bem como variação. Nome bordado ou medida especial ficam para a conversa.",
          },
          {
            title: "Explique o que pode mudar",
            description:
              "Peças feitas à mão variam. Avise que tom, textura e medida podem ter pequenas diferenças em relação à foto.",
          },
        ],
      },
      {
        title: "Uma conta simples para o preço",
        paragraphs: [
          "Some material, horas de trabalho e embalagem. Depois acrescente uma margem para ferramentas, testes e peças que não dão certo. Os valores abaixo são só um exemplo.",
        ],
        template: {
          label: "Exemplo de cálculo de preço",
          text: "Cesto de crochê médio\n\nFio e acabamento: R$ 22\nTrabalho: 2 horas x R$ 20 = R$ 40\nEmbalagem: R$ 4\nCusto: R$ 66\n\nMargem de 30%: R$ 19,80\nPreço: R$ 85,80",
        },
      },
      {
        title: "O que a vitrine faz e o que fica com você",
        paragraphs: [
          "A tua vitrine mostra as peças, monta o carrinho e envia a lista para o seu WhatsApp. Frete, pagamento e detalhes da encomenda você combina na conversa. Não há cálculo de frete nem pagamento dentro da página.",
        ],
      },
    ],
    questions: [
      {
        question: "Dá para vender peças personalizadas?",
        answer:
          "Sim. Cadastre o modelo com preço “a partir de”, explique na descrição o que pode ser personalizado e acerte nome, cor especial ou medida pelo WhatsApp.",
      },
      {
        question: "E quando a peça é única?",
        answer:
          "Depois de vender, marque como indisponível. Ela pode continuar visível como referência para encomendas. Se preferir, exclua a peça para liberar a vaga no plano.",
      },
      {
        question: "Serve para crochê, biscuit, madeira e costura?",
        answer:
          "Serve para qualquer produto com foto e preço. Você cria as categorias com os nomes que seus clientes usam.",
      },
      {
        question: "Quanto custa?",
        answer: `O plano grátis tem até ${freeProducts} produtos e não cobra comissão. Para ter até ${essentialProducts} produtos e usar as cores do ateliê, o Essencial custa ${essentialPrice} por mês.`,
      },
    ],
    updatedAt: "2026-12-04",
  },
  {
    page: "loja-de-roupas",
    path: `${GUIDES_PATH}/loja-de-roupas`,
    linkLabel: "Catálogo para loja de roupas",
    linkDescription: "Tamanhos, cores e medidas para reduzir dúvidas e trocas.",
    title: "Catálogo digital para loja de roupas",
    description:
      "Monte um catálogo de roupas com tamanhos, cores e medidas em um link. O cliente filtra, escolhe e envia o pedido pelo WhatsApp. Comece grátis.",
    eyebrow: "CATÁLOGO DE ROUPAS",
    heading: "Catálogo digital para loja de roupas, com tamanho e cor no pedido",
    intro:
      "Publique suas peças com a grade disponível. O cliente escolhe tamanho e cor antes de chamar, e você recebe tudo escrito no WhatsApp.",
    example: {
      store: "Clara Moda",
      eyebrow: "CHEGOU AGORA",
      tagline: "Peças leves para a semana inteira.",
      products: [
        {
          name: "Vestido midi de linho",
          option: "M · Verde",
          priceCents: 18900,
          quantity: 1,
          tone: "sage",
        },
        {
          name: "Camiseta de algodão",
          option: "G · Areia",
          priceCents: 6990,
          quantity: 2,
          tone: "clay",
        },
      ],
    },
    sections: [
      {
        title: "Cadastre a grade uma vez só",
        paragraphs: [
          "Em vez de criar um produto para cada cor, cadastre a peça com as variações de tamanho e cor. Só as combinações que você cadastrar podem ser pedidas: se o vestido verde existe apenas em P e M, ninguém pede o G.",
          "Cada combinação pode ter o próprio preço, o que ajuda em tamanhos especiais. Quando o último M sair, marque só ele como indisponível e deixe o resto à venda.",
          "Na vitrine, o cliente também pode filtrar pelas opções cadastradas e ver somente as peças no tamanho dele.",
        ],
      },
      {
        title: "Medidas ajudam mais que P, M e G",
        paragraphs: [
          "O M de uma marca pode ser o G de outra. Meça a peça estendida sobre uma mesa e coloque os números na descrição.",
        ],
        template: {
          label: "Modelo de medidas para a descrição",
          text: "Vestido midi de linho com elástico nas costas.\n\nP: busto 88 cm, cintura 70 cm, comprimento 110 cm\nM: busto 94 cm, cintura 76 cm, comprimento 112 cm\nG: busto 100 cm, cintura 82 cm, comprimento 114 cm\n\nTecido: 55% linho e 45% viscose, sem forro\nA modelo tem 1,68 m e veste M.",
        },
      },
      {
        title: "Fotos que reduzem dúvidas",
        list: [
          "Frente da peça vestida, em pé e com luz natural",
          "Costas, principalmente em vestidos e calças",
          "Detalhe do tecido bem de perto",
          "A cor mais fiel possível, sem filtro",
          `No plano grátis cabe uma foto por produto: escolha a frente vestida. Nos planos pagos são até ${paidPhotos}`,
        ],
      },
      {
        title: "Uma rotina para as novidades",
        steps: [
          {
            title: "Cadastre antes de postar",
            description:
              "Deixe a peça publicada com preço e grade. Quem vê o Story consegue pedir na hora.",
          },
          {
            title: "Mande o link da peça",
            description:
              "Cada produto tem um link próprio. Ele leva direto ao vestido da foto, sem obrigar o cliente a procurar.",
          },
          {
            title: "Revise a grade no fim do dia",
            description:
              "Marque os tamanhos vendidos na loja física. A tua vitrine não controla estoque, então essa revisão evita pedido do que já saiu.",
          },
          {
            title: "Use o preço com desconto no fim da coleção",
            description:
              "O valor anterior aparece junto do novo, e você não precisa refazer a arte com o preço.",
          },
        ],
      },
      {
        title: "Deixe a troca combinada antes",
        paragraphs: [
          "Nas compras feitas fora da loja física, o Código de Defesa do Consumidor dá ao cliente 7 dias para desistir, contados da assinatura ou do recebimento do produto. Escreva como funcionam a devolução e a troca de tamanho e envie junto com a confirmação do pedido.",
        ],
        source: {
          label: "Código de Defesa do Consumidor, artigo 49",
          href: "https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm",
        },
      },
    ],
    questions: [
      {
        question: "Cada cor conta como um produto do plano?",
        answer:
          "Não. Uma camiseta com três cores e quatro tamanhos é um produto, com doze combinações.",
      },
      {
        question: "Consigo importar minhas peças de uma planilha?",
        answer:
          "Sim, a partir do Essencial. A planilha traz nome, descrição, preço, categoria e disponibilidade. Fotos, tamanhos e cores você completa no painel.",
      },
      {
        question: "Serve para brechó?",
        answer:
          "Sim. Cadastre cada peça com medidas e estado de conservação e marque como indisponível quando vender.",
      },
      {
        question: "O cliente consegue pagar pela página?",
        answer: "Não. O pedido chega no WhatsApp, e pagamento e entrega são combinados com você.",
      },
    ],
    updatedAt: "2026-12-04",
  },
  {
    page: "whatsapp",
    path: `${GUIDES_PATH}/whatsapp`,
    linkLabel: "Catálogo para WhatsApp",
    linkDescription: "Compare com o catálogo do WhatsApp Business e escolha o seu caminho.",
    title: "Catálogo digital para WhatsApp com carrinho",
    description:
      "Compare o catálogo do WhatsApp Business com um catálogo em link próprio, veja quando usar cada um e receba pedidos organizados na conversa.",
    eyebrow: "CATÁLOGO PARA WHATSAPP",
    heading: "Catálogo digital para WhatsApp: qual usar na sua loja",
    intro:
      "O WhatsApp Business já tem um catálogo. Veja quando ele resolve, quando vale ter um link próprio e como usar os dois sem dobrar o trabalho.",
    example: {
      store: "Empório do Bairro",
      eyebrow: "PEÇA PELO LINK",
      tagline: "Cafés, doces e presentes pertinho de você.",
      products: [
        {
          name: "Café em grãos",
          option: "500 g",
          priceCents: 4200,
          quantity: 2,
          tone: "clay",
        },
        { name: "Geleia de morango", priceCents: 2400, quantity: 1, tone: "sage" },
      ],
    },
    sections: [
      {
        title: "Catálogo do WhatsApp Business ou link próprio?",
        paragraphs: [
          "A comparação usa as informações públicas do WhatsApp consultadas em dezembro de 2026.",
        ],
        comparison: {
          columns: ["WhatsApp Business", "tua vitrine"],
          rows: [
            ["Onde o cliente vê", "Dentro do WhatsApp", "Em uma página, pelo navegador"],
            [
              "Quantos produtos",
              "Até 500",
              `${freeProducts} no grátis, até ${professionalProducts} nos pagos`,
            ],
            ["Carrinho", "Sim", "Sim, com subtotal e número do pedido"],
            ["Identidade", "Perfil comercial da conta", "Logo no grátis, cores nos planos pagos"],
            ["Preço", "Grátis", `Grátis ou a partir de ${essentialPrice} por mês`],
          ],
        },
        source: {
          label: "WhatsApp Business: como funciona o catálogo",
          href: "https://whatsappbusiness.com/pt-br/resources/resource-library/whatsapp-business-app-resources-whatsapp-business-catalog/",
        },
      },
      {
        title: "Quando o catálogo do WhatsApp já resolve",
        paragraphs: [
          "Se os clientes já conversam com você, os produtos mudam pouco e você não precisa divulgar fora do aplicativo, comece por ele. É grátis e fica no mesmo lugar do atendimento.",
        ],
      },
      {
        title: "Quando vale ter um link próprio",
        list: [
          "Você divulga no Instagram, em panfleto ou no balcão e quer um endereço fácil de abrir",
          "Seus produtos têm cor, tamanho ou sabor, e o pedido precisa chegar com a escolha certa",
          "Você quer uma página com o nome e o logo da loja, além de endereço e horário",
          "Você quer saber quantas pessoas visitaram e quais produtos elas viram",
        ],
      },
      {
        title: "Como colocar o link na rotina do atendimento",
        steps: [
          {
            title: "No perfil",
            description:
              "Adicione o endereço no campo de site do WhatsApp Business e na bio do Instagram.",
          },
          {
            title: "Na saudação",
            description:
              "Inclua o link na mensagem automática. Quem chega fora do horário já pode escolher.",
          },
          {
            title: "Nas respostas rápidas",
            description:
              "Salve um texto para “tem catálogo?” e outro para quem pergunta de um produto específico, com o link dele.",
          },
          {
            title: "No Status",
            description: "Mostre um produto por vez e mande o link para quem responder.",
          },
        ],
      },
      {
        title: "Mensagem pronta para enviar",
        template: {
          label: "Mensagem com o link do catálogo",
          text: "Oi! Que bom falar com você.\n\nAqui está nosso catálogo com fotos e preços atualizados: [seu link]\n\nEscolha o que gostou, coloque no carrinho e toque em enviar. O pedido chega aqui, e eu confirmo a disponibilidade e a entrega.",
        },
      },
    ],
    questions: [
      {
        question: "Funciona com o WhatsApp comum?",
        answer:
          "Sim. O pedido abre uma conversa com o número que você cadastrou, seja WhatsApp comum ou Business.",
      },
      {
        question: "Preciso contratar a API do WhatsApp?",
        answer:
          "Não. O próprio cliente envia a mensagem pelo aplicativo dele, e você responde normalmente.",
      },
      {
        question: "O pedido é enviado sozinho?",
        answer:
          "Não. A vitrine prepara a mensagem e abre o WhatsApp. O cliente confere e toca em enviar.",
      },
      {
        question: "Posso manter os dois catálogos?",
        answer:
          "Pode. Uma saída simples é deixar poucos destaques no WhatsApp Business e o link da vitrine para ver tudo. Assim você atualiza a maior parte em um lugar só.",
      },
    ],
    updatedAt: "2026-12-04",
  },
];

export const guides: Guide[] = [catalogGuide, ...nicheGuides];

export function guideMetadata(guide: Guide): Metadata {
  const images = [{ url: "/og", width: 1200, height: 630, alt: guide.title }];

  return {
    title: guide.title,
    description: guide.description,
    alternates: { canonical: guide.path },
    openGraph: {
      type: "article",
      locale: "pt_BR",
      siteName: BRAND_NAME,
      url: guide.path,
      title: guide.title,
      description: guide.description,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: guide.title,
      description: guide.description,
      images: ["/og"],
    },
  };
}
