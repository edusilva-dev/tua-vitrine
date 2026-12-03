"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowDown,
  ArrowUp,
  Download,
  Link as LinkIcon,
  Loader2,
  LockKeyhole,
  Upload,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/client/http";
import { cn } from "@/lib/utils";
import type { Entitlements } from "@/modules/billing/contracts";
import type { AssetDTO, CategoryDTO } from "@/modules/catalog/contracts";
import {
  type StoreDTO,
  type StoreSettingsInput,
  storeSettingsSchema,
} from "@/modules/stores/contracts";
import { formatWhatsapp } from "@/modules/stores/phone";
import { formatPostalCode, storeSegments } from "@/modules/stores/profile";
import { OptionSelect } from "./option-select";
import { StoreProfileSection } from "./store-profile-section";
import { TextField } from "./text-field";

function TemplatePreview({ template }: { template: "grid" | "list" }) {
  if (template === "grid") {
    return (
      <div
        aria-hidden="true"
        className="mb-3 grid h-24 w-full grid-cols-3 gap-2 rounded-lg bg-muted/70 p-3"
      >
        {["A", "B", "C"].map((label) => (
          <div
            key={label}
            className="flex min-w-0 flex-col overflow-hidden rounded-md border bg-background"
          >
            <div className="flex flex-1 items-center justify-center bg-primary/10 text-xs font-semibold text-primary">
              {label}
            </div>
            <div className="space-y-1 p-1.5">
              <div className="h-1.5 w-full rounded-full bg-foreground/20" />
              <div className="h-1.5 w-2/3 rounded-full bg-primary/35" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="mb-3 flex h-24 w-full flex-col gap-2 rounded-lg bg-muted/70 p-3"
    >
      {["A", "B"].map((label) => (
        <div
          key={label}
          className="flex min-h-0 flex-1 overflow-hidden rounded-md border bg-background"
        >
          <div className="grid aspect-square place-items-center bg-primary/10 text-xs font-semibold text-primary">
            {label}
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-2">
            <div className="h-1.5 w-full rounded-full bg-foreground/20" />
            <div className="h-1.5 w-1/2 rounded-full bg-primary/35" />
          </div>
        </div>
      ))}
    </div>
  );
}

function GroupingPreview({ grouping }: { grouping: "continuous" | "sections" }) {
  if (grouping === "continuous") {
    return (
      <div aria-hidden="true" className="mb-3 h-24 w-full rounded-lg bg-muted/70 p-3">
        <div className="grid h-full grid-cols-4 gap-2">
          {["A", "B", "C", "D"].map((label) => (
            <div
              key={label}
              className="grid min-w-0 place-items-center rounded-md border bg-background text-xs font-semibold text-primary"
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="mb-3 flex h-24 w-full flex-col gap-2 rounded-lg bg-muted/70 p-2.5"
    >
      {[
        { category: "Categoria A", products: ["A", "B"] },
        { category: "Categoria B", products: ["C", "D"] },
      ].map(({ category, products }) => (
        <div key={category} className="flex min-h-0 flex-1 items-center gap-2">
          <div className="w-16 shrink-0 text-[9px] font-semibold leading-tight text-foreground/70">
            {category}
          </div>
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-1.5">
            {products.map((label) => (
              <div
                key={label}
                className="grid min-h-7 place-items-center rounded border bg-background text-[10px] font-semibold text-primary"
              >
                {label}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function StoreSettings({
  store,
  entitlements,
  categories,
}: {
  store: StoreDTO;
  entitlements: Entitlements;
  categories: CategoryDTO[];
}) {
  const router = useRouter();
  const [logo, setLogo] = useState<AssetDTO | null>(store.logo);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [qr, setQr] = useState("");
  const [categoryOrder, setCategoryOrder] = useState(categories);
  const [savingOrder, setSavingOrder] = useState(false);
  const form = useForm<StoreSettingsInput>({
    resolver: zodResolver(storeSettingsSchema),
    defaultValues: {
      name: store.name,
      whatsapp: formatWhatsapp(store.whatsapp ?? "+55"),
      primaryColor: store.primaryColor,
      template: store.template,
      catalogGrouping: store.catalogGrouping,
      logoAssetId: store.logo?.id ?? null,
      customization: store.customization,
      segment: store.segment,
      state: store.state,
      city: store.city,
      neighborhood: store.neighborhood,
      postalCode: formatPostalCode(store.postalCode),
      addressLine: store.addressLine,
      addressNumber: store.addressNumber,
      addressComplement: store.addressComplement,
      showFullAddress: store.showFullAddress,
      businessHours: store.businessHours,
      instagram: store.instagram,
      directoryOptIn: store.directoryOptIn,
    },
  });
  const template = form.watch("template");
  const catalogGrouping = form.watch("catalogGrouping");
  const color = form.watch("primaryColor");
  const whatsappField = form.register("whatsapp");

  async function save(values: StoreSettingsInput) {
    setError("");

    try {
      await api("/api/admin/store", { method: "PATCH", body: JSON.stringify(values) });
      toast.success("Sua vitrine ganhou um novo visual.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível salvar.");
    }
  }

  async function upload(file?: File) {
    if (!file) return;

    setUploading(true);
    setError("");

    try {
      const body = new FormData();

      body.append("file", file);
      const asset = await api<AssetDTO>("/api/admin/assets", { method: "POST", body });

      setLogo(asset);
      form.setValue("logoAssetId", asset.id, { shouldDirty: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível enviar.");
    } finally {
      setUploading(false);
    }
  }

  async function generateQr() {
    try {
      const QRCode = await import("qrcode");

      setQr(
        await QRCode.toDataURL(store.url, {
          width: 720,
          margin: 3,
          color: { dark: "#183c3d", light: "#ffffff" },
        })
      );
    } catch {
      toast.error("Não foi possível gerar o QR code.");
    }
  }

  function moveCategory(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;

    if (nextIndex < 0 || nextIndex >= categoryOrder.length) return;

    setCategoryOrder((current) => {
      const next = [...current];
      const selected = next[index];
      const target = next[nextIndex];

      if (!selected || !target) return current;

      next[index] = target;
      next[nextIndex] = selected;

      return next;
    });
  }

  async function saveCategoryOrder() {
    setSavingOrder(true);

    try {
      await api("/api/admin/categories", {
        method: "PUT",
        body: JSON.stringify({ categoryIds: categoryOrder.map(({ id }) => id) }),
      });
      toast.success("Ordem das categorias atualizada.");
      router.refresh();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Não foi possível salvar a ordem.");
    } finally {
      setSavingOrder(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="eyebrow">COM A CARA DO SEU NEGÓCIO</p>
        <h1 className="page-title">Minha vitrine</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Os detalhes que fazem sua marca ser lembrada.
        </p>
      </div>
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <form className="min-w-0 space-y-6" onSubmit={form.handleSubmit(save)}>
          <section className="rounded-xl border bg-card p-6">
            <h2 className="mb-6 font-semibold">Identidade da loja</h2>
            <div className="mb-6 flex items-center gap-4">
              <div className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl border bg-muted text-2xl font-semibold text-primary">
                {logo ? (
                  <Image
                    src={logo.url}
                    alt="Logotipo da loja"
                    fill
                    unoptimized
                    className="object-cover"
                  />
                ) : (
                  store.name.slice(0, 1)
                )}
              </div>
              <div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium focus-within:ring-2 focus-within:ring-ring">
                  {uploading ? (
                    <Loader2 className="animate-spin" size={14} />
                  ) : (
                    <Upload size={14} />
                  )}
                  Enviar logotipo
                  <input
                    className="sr-only"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploading}
                    onChange={(event) => void upload(event.target.files?.[0])}
                  />
                </label>
                <p className="mt-2 text-xs text-muted-foreground">
                  Uma imagem quadrada funciona melhor.
                </p>
                {logo && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setLogo(null);
                      form.setValue("logoAssetId", null, { shouldDirty: true });
                    }}
                  >
                    Remover logo
                  </Button>
                )}
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <Label htmlFor="settings-name">Nome da loja</Label>
                <Input id="settings-name" className="mt-2" {...form.register("name")} />
                {form.formState.errors.name && (
                  <p className="field-error">Informe o nome da loja.</p>
                )}
              </div>
              <Controller
                control={form.control}
                name="segment"
                render={({ field, fieldState }) => (
                  <OptionSelect
                    id="settings-segment"
                    label="O que sua loja vende"
                    placeholder="Escolha uma opção"
                    options={storeSegments}
                    value={field.value}
                    onChange={field.onChange}
                    ref={field.ref}
                    error={fieldState.error?.message}
                  />
                )}
              />
              <div>
                <Label htmlFor="settings-tagline">Uma frase sobre sua marca</Label>
                <Textarea
                  id="settings-tagline"
                  className="mt-2"
                  placeholder="Feito com carinho, escolhido para você."
                  disabled={!entitlements.canUseFullCustomization}
                  maxLength={160}
                  {...form.register("customization.tagline")}
                />
                <small className="text-xs text-muted-foreground">
                  {form.watch("customization.tagline")?.length ?? 0}/160 caracteres
                </small>
                {form.formState.errors.customization?.tagline && (
                  <p className="field-error">Use no máximo 160 caracteres.</p>
                )}
              </div>
              <div>
                <Label htmlFor="settings-whatsapp">WhatsApp de atendimento</Label>
                <Input
                  id="settings-whatsapp"
                  type="tel"
                  className="mt-2"
                  {...whatsappField}
                  value={form.watch("whatsapp")}
                  onChange={(event) =>
                    form.setValue("whatsapp", formatWhatsapp(event.target.value), {
                      shouldDirty: true,
                      shouldValidate: form.formState.isSubmitted,
                    })
                  }
                />
                {form.formState.errors.whatsapp && (
                  <p className="field-error">{form.formState.errors.whatsapp.message}</p>
                )}
              </div>
              <TextField
                id="settings-instagram"
                label="Instagram (opcional)"
                placeholder="@sualoja"
                maxLength={120}
                error={form.formState.errors.instagram?.message}
                {...form.register("instagram")}
              />
            </div>
          </section>
          <StoreProfileSection form={form} />
          <section className="rounded-xl border bg-card p-6">
            <h2 className="mb-2 font-semibold">Um toque da sua personalidade</h2>
            <p className="mb-5 text-xs text-muted-foreground">
              Escolha uma cor e o jeito de apresentar seus produtos.
            </p>
            <Label htmlFor="brand-color">Cor principal</Label>
            <div className="mt-2 flex gap-3">
              <Input
                id="brand-color"
                type="color"
                value={color}
                onChange={(event) =>
                  form.setValue("primaryColor", event.target.value, { shouldDirty: true })
                }
                className="size-11 shrink-0 cursor-pointer overflow-hidden rounded-full border-0 p-0 [&::-moz-color-swatch]:rounded-full [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-0"
                disabled={!entitlements.canCustomizeColors}
              />
              <Input
                aria-label="Código hexadecimal da cor"
                value={color}
                onChange={(event) =>
                  form.setValue("primaryColor", event.target.value, { shouldDirty: true })
                }
                className="max-w-36 font-mono"
                disabled={!entitlements.canCustomizeColors}
              />
            </div>
            {!entitlements.canCustomizeColors ? (
              <p className="mt-2 text-xs text-muted-foreground">
                Cores estão disponíveis a partir do plano Essencial.
              </p>
            ) : null}
            {form.formState.errors.primaryColor && (
              <p className="field-error">Use uma cor hexadecimal, como #245c60.</p>
            )}
            <fieldset aria-label="Modelo da vitrine" className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                {
                  value: "grid" as const,
                  title: "Galeria",
                  description: "Mostra três produtos lado a lado em uma galeria de cards.",
                },
                {
                  value: "list" as const,
                  title: "Lista",
                  description: "Mostra cada produto em uma linha, com foto e detalhes lado a lado.",
                },
              ].map(({ value, title, description }) => {
                const requiresProfessional =
                  value === "list" && !entitlements.canUseFullCustomization;

                return (
                  <button
                    key={value}
                    type="button"
                    disabled={requiresProfessional}
                    aria-pressed={template === value}
                    onClick={() => form.setValue("template", value, { shouldDirty: true })}
                    className={cn(
                      "flex min-w-0 flex-col rounded-xl border p-4 text-left transition-colors",
                      requiresProfessional && "cursor-not-allowed opacity-65",
                      template === value
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "hover:bg-muted"
                    )}
                  >
                    <TemplatePreview template={value} />
                    <p className="text-sm font-semibold">{title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {description}
                    </p>
                    {requiresProfessional ? (
                      <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                        <LockKeyhole aria-hidden="true" size={13} /> Plano Profissional
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </fieldset>
            {!entitlements.canUseFullCustomization ? (
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                O modelo em lista faz parte da personalização completa do plano Profissional.{" "}
                <Link
                  className="font-medium text-primary underline-offset-4 hover:underline"
                  href="/admin/billing"
                >
                  Conhecer os planos
                </Link>
              </p>
            ) : null}
            <fieldset
              aria-label="Organização por categoria"
              className="mt-6 grid gap-3 sm:grid-cols-2"
            >
              {[
                {
                  value: "continuous" as const,
                  title: "Grade contínua",
                  description:
                    "Mostra todos os produtos em uma sequência. As categorias só definem a ordem, sem títulos.",
                },
                {
                  value: "sections" as const,
                  title: "Seções por categoria",
                  description:
                    "Separa os produtos em blocos e mostra o nome de cada categoria como título.",
                },
              ].map(({ value, title, description }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={catalogGrouping === value}
                  onClick={() => form.setValue("catalogGrouping", value, { shouldDirty: true })}
                  className={cn(
                    "flex min-w-0 flex-col rounded-xl border p-4 text-left transition-colors",
                    catalogGrouping === value
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "hover:bg-muted"
                  )}
                >
                  <GroupingPreview grouping={value} />
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                </button>
              ))}
            </fieldset>
          </section>
          <section className="rounded-xl border bg-card p-6">
            <h2 className="font-semibold">Ordem das categorias</h2>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Essa ordem controla a sequência dos produtos na vitrine nos dois modos de exibição.
            </p>
            {categoryOrder.length ? (
              <ol className="mt-5 space-y-2">
                {categoryOrder.map((category, index) => (
                  <li
                    key={category.id}
                    className="flex min-w-0 items-center gap-3 rounded-xl border bg-background p-3"
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                      {category.name}
                    </span>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      disabled={index === 0}
                      aria-label={`Mover ${category.name} para cima`}
                      onClick={() => moveCategory(index, -1)}
                    >
                      <ArrowUp size={15} />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      disabled={index === categoryOrder.length - 1}
                      aria-label={`Mover ${category.name} para baixo`}
                      onClick={() => moveCategory(index, 1)}
                    >
                      <ArrowDown size={15} />
                    </Button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-5 rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
                As categorias aparecerão aqui conforme você as usar nos produtos.
              </p>
            )}
            {categoryOrder.length > 1 ? (
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                disabled={savingOrder}
                onClick={() => void saveCategoryOrder()}
              >
                {savingOrder ? <Loader2 className="animate-spin" size={16} /> : null}
                Salvar ordem
              </Button>
            ) : null}
          </section>
          {error && (
            <p role="alert" className="field-error">
              {error}
            </p>
          )}
          <Button type="submit" disabled={form.formState.isSubmitting || uploading}>
            {form.formState.isSubmitting && <Loader2 className="animate-spin" size={16} />}Salvar
            alterações
          </Button>
        </form>
        <aside className="min-w-0 space-y-5">
          <section className="rounded-xl border bg-card p-6">
            <span className="mb-4 inline-flex rounded-lg bg-brand-settings p-2 text-primary">
              <LinkIcon size={20} />
            </span>
            <h2 className="font-semibold">Sua loja, em um link</h2>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Compartilhe nas redes sociais e leve seus produtos até seus clientes.
            </p>
            <p className="my-4 break-all rounded-lg bg-muted p-3 text-xs">{store.url}</p>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(store.url);
                  toast.success("Link copiado.");
                } catch {
                  toast.error("Não foi possível copiar. Selecione o endereço acima.");
                }
              }}
            >
              Copiar link
            </Button>
          </section>
          <section className="rounded-xl border bg-card p-6">
            <h2 className="font-semibold">Do balcão para a vitrine</h2>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Use o QR code em embalagens, cartões ou na sua loja física.
            </p>
            {qr ? (
              <>
                <Image
                  src={qr}
                  alt={`QR code da loja ${store.name}`}
                  width={216}
                  height={216}
                  className="mx-auto my-4"
                />
                <Button asChild variant="outline" className="w-full">
                  <a href={qr} download={`${store.slug}-qrcode.png`}>
                    <Download size={15} />
                    Baixar PNG
                  </a>
                </Button>
              </>
            ) : (
              <Button
                type="button"
                className="mt-5 w-full"
                variant="outline"
                onClick={() => void generateQr()}
              >
                Gerar QR code
              </Button>
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
              Antes de imprimir, aponte a câmera do celular e confira se sua vitrine abre.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
