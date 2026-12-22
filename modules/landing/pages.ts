// Valores controlados enviados às métricas para comparar as páginas públicas de divulgação.
export const landingPages = [
  "home",
  "catalogo-digital",
  "semijoias",
  "artesanato",
  "loja-de-roupas",
  "whatsapp",
] as const;

export type LandingPage = (typeof landingPages)[number];
