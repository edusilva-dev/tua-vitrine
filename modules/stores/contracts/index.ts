import { z } from "zod";
import { billingPlanSchema } from "@/modules/billing/contracts";
import type { AssetDTO } from "@/modules/catalog/contracts";
import {
  type BrazilianState,
  brazilianStates,
  normalizeInstagram,
  type StoreProfile,
  type StoreSegment,
  storeSegments,
} from "../profile";

export const reservedSlugs = [
  "admin",
  "api",
  "onboarding",
  "preview",
  "vitrine",
  "storefront",
  "_next",
  "favicon",
  "robots",
  "sitemap",
  "entrar",
  "cadastro",
  "recuperar-senha",
  "redefinir-senha",
  "verificar-email",
  "super-admin",
  "privacidade",
  "lojas",
  "catalogo-digital",
  "og",
  "sentry-tunnel",
];

export const storeSegmentSchema = z.enum(
  Object.keys(storeSegments) as [StoreSegment, ...StoreSegment[]],
  "Escolha o que sua loja vende."
);

export const brazilianStateSchema = z.enum(
  Object.keys(brazilianStates) as [BrazilianState, ...BrazilianState[]],
  "Escolha o estado."
);

const postalCodeSchema = z
  .string()
  .transform((value) => value.replace(/\D/g, ""))
  .pipe(z.string().regex(/^(\d{8})?$/, "Informe os 8 números do CEP."));

const citySchema = z.string().trim().max(80, "Use no máximo 80 caracteres.");

export function normalizeSlug(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const storeIdentitySchema = z.object({
  name: z.string().trim().min(2).max(100),
  segment: storeSegmentSchema,
  state: brazilianStateSchema,
  city: citySchema.min(2, "Informe a cidade."),
  postalCode: postalCodeSchema,
  slug: z
    .string()
    .transform(normalizeSlug)
    .pipe(
      z
        .string()
        .min(3)
        .max(60)
        .refine((value) => !reservedSlugs.includes(value), "Este endereço é reservado.")
    ),
});

export const storeCreationSchema = storeIdentitySchema.extend({
  signupPlan: billingPlanSchema.default("FREE"),
});

export const whatsappSchema = z.object({
  whatsapp: z
    .string()
    .transform((value) => value.replace(/[^\d+]/g, ""))
    .pipe(
      z
        .string()
        .regex(/^\+[1-9]\d{9,14}$/, "Informe o DDI e o número, por exemplo +55 11 99999-9999.")
    ),
});

export const customizationSchema = z.object({
  version: z.literal(1),
  tagline: z.string().trim().max(160),
});

export const storeSettingsSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    whatsapp: whatsappSchema.shape.whatsapp,
    primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    template: z.enum(["grid", "list"]),
    catalogGrouping: z.enum(["continuous", "sections"]),
    logoAssetId: z.string().uuid().nullable(),
    customization: customizationSchema,
    segment: storeSegmentSchema.nullable(),
    state: brazilianStateSchema.nullable(),
    city: citySchema,
    neighborhood: z.string().trim().max(80, "Use no máximo 80 caracteres."),
    postalCode: postalCodeSchema,
    addressLine: z.string().trim().max(160, "Use no máximo 160 caracteres."),
    addressNumber: z
      .string()
      .trim()
      .max(20, "Use no máximo 20 caracteres.")
      .transform((value) => value.replace(/^n[º°o.]*\s*(?=\d)/i, "")),
    addressComplement: z.string().trim().max(80, "Use no máximo 80 caracteres."),
    showFullAddress: z.boolean(),
    businessHours: z.string().trim().max(160, "Use no máximo 160 caracteres."),
    instagram: z
      .string()
      .transform(normalizeInstagram)
      .pipe(
        z.string().regex(/^([a-z0-9._]{1,30})?$/, "Informe só o usuário, por exemplo @sualoja.")
      ),
    directoryOptIn: z.boolean(),
  })
  .superRefine((values, context) => {
    const needsLocation = Boolean(values.neighborhood || values.addressLine);

    if (!values.city && (needsLocation || values.state))
      context.addIssue({ code: "custom", path: ["city"], message: "Informe a cidade." });

    if (!values.state && (needsLocation || values.city))
      context.addIssue({ code: "custom", path: ["state"], message: "Escolha o estado." });

    if (!values.addressLine && (values.addressNumber || values.addressComplement))
      context.addIssue({ code: "custom", path: ["addressLine"], message: "Informe a rua." });

    if (values.addressLine && !values.addressNumber)
      context.addIssue({
        code: "custom",
        path: ["addressNumber"],
        message: "Informe o número ou s/n.",
      });
  });

export type StoreDTO = StoreProfile & {
  id: string;
  name: string;
  slug: string;
  whatsapp: string | null;
  status: "DRAFT" | "ACTIVE";
  signupPlan: "FREE" | "ESSENTIAL" | "PROFESSIONAL";
  primaryColor: string;
  template: "grid" | "list";
  catalogGrouping: "continuous" | "sections";
  logo: AssetDTO | null;
  customization: { version: 1; tagline: string };
  onboardingStep: 1 | 2 | 3 | 4;
  url: string;
};

export type StoreSettingsInput = z.infer<typeof storeSettingsSchema>;

export type StoreIdentityInput = z.infer<typeof storeIdentitySchema>;

export type PostalAddressDTO = {
  addressLine: string;
  neighborhood: string;
  city: string;
  state: BrazilianState;
};
