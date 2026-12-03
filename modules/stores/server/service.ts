import { cache } from "react";
import type { Store } from "@/generated/prisma/client";
import {
  assertAdminAccess,
  getAdminContext,
  getAdminIdentity,
  type StoreContext,
} from "@/lib/server/context";
import { db } from "@/lib/server/db";
import { getEnv } from "@/lib/server/env";
import { AppError } from "@/lib/server/http";
import type { Entitlements } from "@/modules/billing/contracts";
import { getEntitlements } from "@/modules/billing/server/entitlements";
import {
  type MerchantLifecycleOptions,
  merchantLifecycleAnalytics,
} from "@/modules/observability/server/merchant-lifecycle";
import "server-only";
import { assetUrl } from "@/lib/server/storage-adapter";
import {
  brazilianStateSchema,
  customizationSchema,
  type StoreDTO,
  storeCreationSchema,
  storeIdentitySchema,
  storeSegmentSchema,
  storeSettingsSchema,
  whatsappSchema,
} from "../contracts";
import { withPublicAddress } from "../profile";
import { storeRepository } from "./repository";

const DEFAULT_PRIMARY_COLOR = "#2563eb";
const DEFAULT_CUSTOMIZATION = { version: 1 as const, tagline: "" };

export function effectiveStoreAppearance(store: Store, entitlements: Entitlements) {
  const customization = customizationSchema.safeParse(store.customization);

  return {
    primaryColor: entitlements.canCustomizeColors ? store.primaryColor : DEFAULT_PRIMARY_COLOR,
    template:
      entitlements.canUseFullCustomization && store.template === "list"
        ? ("list" as const)
        : ("grid" as const),
    customization:
      entitlements.canUseFullCustomization && customization.success
        ? customization.data
        : DEFAULT_CUSTOMIZATION,
  };
}

export async function toStoreDTO(store: Store): Promise<StoreDTO> {
  const [logo, entitlements] = await Promise.all([
    store.logoAssetId
      ? db.asset.findFirst({ where: { id: store.logoAssetId, storeId: store.id } })
      : null,
    getEntitlements({ storeId: store.id }),
  ]);
  const appearance = effectiveStoreAppearance(store, entitlements);

  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    whatsapp: store.whatsapp,
    status: store.status,
    signupPlan: store.signupPlan,
    catalogGrouping:
      store.catalogGrouping === "sections" ? ("sections" as const) : ("continuous" as const),
    ...appearance,
    segment: storeSegmentSchema.nullable().catch(null).parse(store.segment),
    state: brazilianStateSchema.nullable().catch(null).parse(store.state),
    city: store.city,
    neighborhood: store.neighborhood,
    postalCode: store.postalCode,
    addressLine: store.addressLine,
    addressNumber: store.addressNumber,
    addressComplement: store.addressComplement,
    showFullAddress: store.showFullAddress,
    businessHours: store.businessHours,
    instagram: store.instagram,
    directoryOptIn: store.directoryOptIn,
    logo: logo
      ? { id: logo.id, url: assetUrl(logo), width: logo.width, height: logo.height }
      : null,
    onboardingStep: store.onboardingCompletedAt ? 4 : store.whatsapp ? 3 : 2,
    url: `${getEnv().APP_URL.replace(/\/$/, "")}/${store.slug}`,
  };
}

export const getCurrentStore = cache(async (): Promise<StoreDTO | null> => {
  try {
    const context = await getAdminContext();
    const store = await storeRepository.find(context.storeId);

    return store ? toStoreDTO(store) : null;
  } catch (error) {
    if (error instanceof AppError && error.code === "NO_STORE") return null;

    throw error;
  }
});

export async function listAccessibleStores(): Promise<StoreDTO[]> {
  await assertAdminAccess();
  const { userId } = await getAdminIdentity();

  return Promise.all((await storeRepository.list(userId)).map(toStoreDTO));
}

export async function getStoreBySlug(slug: string): Promise<StoreDTO | null> {
  const store = await storeRepository.bySlug(slug);

  return store?.status === "ACTIVE" ? withPublicAddress(await toStoreDTO(store)) : null;
}

export function listPublicStoreSlugs(): Promise<{ slug: string; updatedAt: Date }[]> {
  return db.store.findMany({
    where: { status: "ACTIVE" },
    select: { slug: true, updatedAt: true },
    orderBy: { createdAt: "asc" },
    take: 50_000,
  });
}

export async function createStore(
  input: unknown,
  ownerId?: string,
  lifecycle?: MerchantLifecycleOptions
): Promise<StoreDTO> {
  const values = storeCreationSchema.parse(input);

  if (ownerId && (await db.storeMember.findFirst({ where: { userId: ownerId } })))
    throw new AppError(409, "STORE_LIMIT", "Sua conta já possui uma vitrine.");

  const store = await db.store.create({
    data: {
      ...values,
      ...(ownerId ? { members: { create: { userId: ownerId, role: "OWNER" } } } : {}),
    },
  });
  const result = await toStoreDTO(store);

  if (ownerId)
    await merchantLifecycleAnalytics(lifecycle).storeCreated(
      { distinctId: ownerId },
      { storeId: store.id, plan: store.signupPlan, source: "onboarding" }
    );

  return result;
}

export async function saveIdentity(
  context: StoreContext | null,
  input: unknown,
  ownerId?: string
): Promise<StoreDTO> {
  const values = context ? storeIdentitySchema.parse(input) : storeCreationSchema.parse(input);

  if (!context) {
    const existing = await storeRepository.bySlug(values.slug);

    if (existing?.status === "DRAFT" && existing.name === values.name) {
      const member = ownerId
        ? await db.storeMember.findUnique({
            where: { storeId_userId: { storeId: existing.id, userId: ownerId } },
          })
        : null;

      if (!ownerId || member?.role === "OWNER")
        return toStoreDTO(
          await db.store.update({
            where: { id: existing.id },
            data: {
              segment: values.segment,
              state: values.state,
              city: values.city,
              postalCode: values.postalCode,
            },
          })
        );
    }

    if (ownerId && (await db.storeMember.findFirst({ where: { userId: ownerId } })))
      throw new AppError(409, "STORE_LIMIT", "Sua conta já possui uma vitrine.");

    return createStore(values, ownerId);
  }

  const store = await storeRepository.find(context.storeId);

  if (!store) throw new AppError(404, "NOT_FOUND", "Loja não encontrada.");

  if (store.status === "ACTIVE" && store.slug !== values.slug)
    throw new AppError(
      409,
      "SLUG_LOCKED",
      "O endereço de uma loja publicada não pode ser alterado."
    );

  return toStoreDTO(await db.store.update({ where: { id: context.storeId }, data: values }));
}

export async function saveWhatsapp(context: StoreContext, input: unknown): Promise<StoreDTO> {
  return toStoreDTO(
    await db.store.update({ where: { id: context.storeId }, data: whatsappSchema.parse(input) })
  );
}

export async function saveSettings(context: StoreContext, input: unknown): Promise<StoreDTO> {
  const values = storeSettingsSchema.parse(input);
  const entitlements = await getEntitlements(context);

  const settings = {
    ...values,
    primaryColor: entitlements.canCustomizeColors ? values.primaryColor : DEFAULT_PRIMARY_COLOR,
    template: entitlements.canUseFullCustomization ? values.template : "grid",
    customization: entitlements.canUseFullCustomization
      ? values.customization
      : DEFAULT_CUSTOMIZATION,
  };

  if (
    settings.logoAssetId &&
    !(await db.asset.findFirst({ where: { id: settings.logoAssetId, storeId: context.storeId } }))
  )
    throw new AppError(422, "ASSET", "Logotipo inválido.");

  return toStoreDTO(await db.store.update({ where: { id: context.storeId }, data: settings }));
}
