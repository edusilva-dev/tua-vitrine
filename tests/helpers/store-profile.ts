export const storeIdentity = {
  segment: "gifts",
  state: "SP",
  city: "Campinas",
  postalCode: "",
} as const;

export const emptyStoreProfile = {
  segment: null,
  state: null,
  city: "",
  neighborhood: "",
  postalCode: "",
  addressLine: "",
  addressNumber: "",
  addressComplement: "",
  showFullAddress: false,
  businessHours: "",
  instagram: "",
  directoryOptIn: false,
} as const;
