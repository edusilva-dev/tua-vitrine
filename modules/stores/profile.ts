export const storeSegments = {
  fashion: "Moda e acessórios",
  shoes: "Calçados e bolsas",
  beauty: "Beleza e perfumaria",
  jewelry: "Joias e bijuterias",
  home: "Casa e decoração",
  gifts: "Presentes e papelaria",
  crafts: "Artesanato",
  kids: "Infantil",
  pets: "Pet shop",
  food: "Alimentos e bebidas",
  health: "Saúde e bem-estar",
  sports: "Esporte e lazer",
  electronics: "Eletrônicos e celulares",
  building: "Construção e ferramentas",
  other: "Outros",
} as const;

export type StoreSegment = keyof typeof storeSegments;

export const brazilianStates = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",
  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
} as const;

export type BrazilianState = keyof typeof brazilianStates;

export type StoreProfile = {
  segment: StoreSegment | null;
  state: BrazilianState | null;
  city: string;
  neighborhood: string;
  addressLine: string;
  showFullAddress: boolean;
  businessHours: string;
  instagram: string;
  directoryOptIn: boolean;
};

export function normalizeInstagram(value: string) {
  return value
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "")
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "")
    .toLowerCase();
}

export function withPublicAddress<T extends StoreProfile>(store: T): T {
  return store.showFullAddress ? store : { ...store, addressLine: "" };
}

export function storeRegion(store: StoreProfile) {
  const city = store.city && store.state ? `${store.city} - ${store.state}` : store.city;

  return [store.neighborhood, city].filter(Boolean).join(", ");
}

export function mapsLink(store: StoreProfile) {
  const query = [store.addressLine, storeRegion(store)].filter(Boolean).join(", ");

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
