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
  postalCode: string;
  addressLine: string;
  addressNumber: string;
  addressComplement: string;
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

export function formatPostalCode(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 8);

  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

export function withPublicAddress<T extends StoreProfile>(store: T): T {
  if (store.showFullAddress) return store;

  return { ...store, postalCode: "", addressLine: "", addressNumber: "", addressComplement: "" };
}

export function storeRegion(store: StoreProfile) {
  const city = store.city && store.state ? `${store.city} - ${store.state}` : store.city;

  return [store.neighborhood, city].filter(Boolean).join(", ");
}

export function storeStreet(store: StoreProfile) {
  if (!store.addressLine) return "";

  return [store.addressLine, store.addressNumber, store.addressComplement]
    .filter(Boolean)
    .join(", ");
}

// Complemento e "s/n" ficam fora da busca: com eles o Google Maps deixa de localizar o número.
export function mapsLink(store: StoreProfile) {
  const number = /\d/.test(store.addressNumber) ? store.addressNumber : "";
  const street = [store.addressLine, number].filter(Boolean).join(", ");
  const query = [
    [street, storeRegion(store)].filter(Boolean).join(" - "),
    formatPostalCode(store.postalCode),
    "Brasil",
  ]
    .filter(Boolean)
    .join(", ");

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
