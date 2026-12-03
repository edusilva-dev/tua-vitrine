export const storeIdentity = { segment: "gifts", state: "SP", city: "Campinas" } as const;

export const emptyStoreProfile = {
  segment: null,
  state: null,
  city: "",
  neighborhood: "",
  addressLine: "",
  showFullAddress: false,
  businessHours: "",
  instagram: "",
  directoryOptIn: false,
} as const;
