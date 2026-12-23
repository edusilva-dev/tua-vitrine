"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Camera, ImagePlus, Loader2, Package, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { CurrencyInput } from "@/components/currency-input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api } from "@/lib/client/http";
import { money } from "@/lib/format";
import {
  type AssetDTO,
  type CategoryDTO,
  type ProductDTO,
  type ProductInput,
  type ProductListDTO,
  productInputSchema,
} from "@/modules/catalog/contracts";
import { describeLegacyVariants } from "@/modules/catalog/variations";
import { analytics } from "@/modules/observability/client/analytics";
import { ProductImportDialog } from "./product-import-dialog";
import { ProductPublicationDialog } from "./product-publication-dialog";

const emptyProduct: ProductInput = {
  name: "",
  description: "",
  priceCents: 0,
  discountPriceCents: null,
  priceStartsAt: false,
  available: true,
  categoryName: "",
  assetIds: [],
  variations: [],
  variants: [],
};

export function ProductForm({
  product,
  onSaved,
  onDirtyChange,
  imagesPerProductLimit = 5,
}: {
  product?: ProductDTO;
  onSaved: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  imagesPerProductLimit?: number;
}) {
  const [images, setImages] = useState<AssetDTO[]>(product?.images ?? []);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [limitReached, setLimitReached] = useState(false);
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const uploadLock = useRef(false);
  const [variations, setVariations] = useState<{ id: string; value: string }[]>(() => {
    const saved = product?.variations.length
      ? product.variations
      : describeLegacyVariants(product?.variants ?? []);

    return (saved.length ? saved : [""]).map((value) => ({ id: crypto.randomUUID(), value }));
  });
  const requestId = useRef(crypto.randomUUID());
  const form = useForm<ProductInput>({
    resolver: zodResolver(productInputSchema),
    defaultValues: product
      ? {
          name: product.name,
          description: product.description,
          priceCents: product.priceCents,
          discountPriceCents: product.discountPriceCents,
          priceStartsAt: product.priceStartsAt,
          available:
            product.available &&
            (!product.variants.length || product.variants.some((variant) => variant.available)),
          categoryName: product.category?.name ?? "",
          assetIds: product.images.map((image) => image.id),
          variations: [],
          variants: [],
        }
      : emptyProduct,
  });
  const { errors, isSubmitting } = form.formState;

  async function upload(files: File[]) {
    if (!files.length || uploadLock.current) return;

    const remaining = imagesPerProductLimit - images.length;

    if (remaining <= 0) {
      setError(
        `Seu plano permite até ${imagesPerProductLimit} ${imagesPerProductLimit === 1 ? "imagem" : "imagens"} por produto.`
      );

      return;
    }

    uploadLock.current = true;
    setUploading(true);
    setError("");

    try {
      const selected = files.slice(0, remaining);
      const uploads = await Promise.allSettled(
        selected.map((file) => {
          const body = new FormData();

          body.append("file", file);

          return api<AssetDTO>("/api/admin/assets", { method: "POST", body });
        })
      );
      const uploaded = uploads.flatMap((result) =>
        result.status === "fulfilled" ? [result.value] : []
      );
      const next = [...images, ...uploaded];

      setImages(next);
      form.setValue(
        "assetIds",
        next.map((image) => image.id),
        { shouldDirty: true }
      );
      onDirtyChange?.(true);

      const failed = uploads.length - uploaded.length;

      if (failed || files.length > remaining) {
        const details = [
          failed ? `${failed} ${failed === 1 ? "imagem falhou" : "imagens falharam"}` : "",
          files.length > remaining ? `${files.length - remaining} excederam o limite do plano` : "",
        ].filter(Boolean);

        setError(`Algumas imagens não foram enviadas: ${details.join(" e ")}.`);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível enviar as imagens.");
    } finally {
      uploadLock.current = false;
      setUploading(false);
    }
  }

  async function save(value: ProductInput) {
    if (uploadLock.current) {
      setError("Aguarde o envio da foto antes de salvar.");

      return;
    }

    setError("");
    setLimitReached(false);

    try {
      const normalizedVariations = variations.map((item) => item.value.trim()).filter(Boolean);

      await api<ProductDTO>(product ? `/api/admin/products/${product.id}` : "/api/admin/products", {
        method: product ? "PATCH" : "POST",
        headers: { "Idempotency-Key": requestId.current },
        body: JSON.stringify({ ...value, variations: normalizedVariations, variants: [] }),
      });
      toast.success(product ? "Produto atualizado." : "Produto adicionado à vitrine.");
      onDirtyChange?.(false);
      onSaved();
    } catch (cause) {
      if (cause instanceof ApiError && cause.fieldErrors) {
        for (const [field, messages] of Object.entries(cause.fieldErrors)) {
          if (field in value)
            form.setError(field as keyof ProductInput, {
              message: messages[0] ?? "Confira este campo.",
            });
        }
      }

      setLimitReached(cause instanceof ApiError && cause.code === "PRODUCT_LIMIT");
      setError(cause instanceof Error ? cause.message : "Não foi possível salvar o produto.");
    }
  }

  return (
    <form
      onSubmit={form.handleSubmit(save)}
      onChange={() => onDirtyChange?.(true)}
      className="space-y-5"
    >
      <div>
        <Label htmlFor="product-name">Nome do produto</Label>
        <Input
          id="product-name"
          className="mt-2"
          placeholder="Ex.: Vaso de cerâmica artesanal"
          {...form.register("name")}
          aria-invalid={!!errors.name}
        />
        {errors.name && <p className="field-error">{errors.name.message}</p>}
      </div>
      <div>
        <Label htmlFor="product-description">Descrição</Label>
        <Textarea
          id="product-description"
          className="mt-2 h-32 min-h-32 max-h-32 resize-none overflow-y-auto field-sizing-fixed"
          placeholder="Conte os detalhes que tornam esse produto especial."
          {...form.register("description")}
        />
        {errors.description && <p className="field-error">{errors.description.message}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="product-price">Preço normal (R$)</Label>
          <Controller
            control={form.control}
            name="priceCents"
            render={({ field }) => (
              <CurrencyInput
                id="product-price"
                value={field.value}
                invalid={!!errors.priceCents}
                onChange={(value) => {
                  field.onChange(value ?? 0);
                  onDirtyChange?.(true);
                }}
              />
            )}
          />
          {errors.priceCents && <p className="field-error">Informe um preço válido.</p>}
        </div>
        <div>
          <Label htmlFor="product-discount-price">Preço com desconto</Label>
          <Controller
            control={form.control}
            name="discountPriceCents"
            render={({ field }) => (
              <CurrencyInput
                id="product-discount-price"
                value={field.value}
                optional
                invalid={!!errors.discountPriceCents}
                onChange={(value) => {
                  field.onChange(value);
                  onDirtyChange?.(true);
                }}
              />
            )}
          />
          {errors.discountPriceCents && (
            <p className="field-error">{errors.discountPriceCents.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="product-category">Categoria</Label>
          <Input
            id="product-category"
            className="mt-2"
            placeholder="Ex.: Decoração"
            {...form.register("categoryName")}
          />
          {errors.categoryName && <p className="field-error">{errors.categoryName.message}</p>}
        </div>
      </div>
      <label
        htmlFor="product-price-starts-at"
        className="flex items-start gap-3 rounded-lg border p-3 text-sm"
      >
        <Controller
          control={form.control}
          name="priceStartsAt"
          render={({ field }) => (
            <Checkbox
              checked={field.value ?? false}
              onCheckedChange={(value) => {
                field.onChange(value === true);
                onDirtyChange?.(true);
              }}
              id="product-price-starts-at"
              aria-label="O preço começa no valor informado"
            />
          )}
        />
        <span>
          <span className="block font-medium">Preço começa neste valor</span>
          <span className="mt-0.5 block text-muted-foreground">
            Use quando o valor final depender do tamanho, serviço ou escolha do cliente.
          </span>
        </span>
      </label>
      <div>
        <Label>
          Fotos do produto{" "}
          <span className="font-normal text-muted-foreground">
            ({images.length}/{imagesPerProductLimit})
          </span>
        </Label>
        <div className="mt-2 flex flex-wrap gap-3">
          {images.map((image, index) => (
            <div key={image.id} className="relative size-24 overflow-hidden rounded-lg border">
              <Image
                src={image.url}
                alt={`Foto ${index + 1}`}
                fill
                unoptimized
                className="object-cover"
              />
              <Button
                type="button"
                variant="secondary"
                size="icon"
                className="absolute right-1 top-1 size-11 rounded-full"
                disabled={uploading || isSubmitting}
                aria-label={`Remover foto ${index + 1}`}
                onClick={() => {
                  const next = images.filter((item) => item.id !== image.id);

                  setImages(next);
                  form.setValue(
                    "assetIds",
                    next.map((item) => item.id),
                    { shouldDirty: true }
                  );
                  onDirtyChange?.(true);
                }}
              >
                <X size={12} />
              </Button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={uploading || isSubmitting || images.length >= imagesPerProductLimit}
            onClick={() => cameraInput.current?.click()}
          >
            <Camera size={18} /> Tirar foto
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={uploading || isSubmitting || images.length >= imagesPerProductLimit}
            onClick={() => galleryInput.current?.click()}
          >
            <ImagePlus size={18} /> Escolher da galeria
          </Button>
          <input
            ref={cameraInput}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            aria-label="Tirar foto do produto"
            disabled={uploading || isSubmitting || images.length >= imagesPerProductLimit}
            onChange={(event) => {
              void upload(event.target.files ? Array.from(event.target.files) : []);
              event.target.value = "";
            }}
          />
          <input
            ref={galleryInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            aria-label="Escolher fotos da galeria"
            disabled={uploading || isSubmitting || images.length >= imagesPerProductLimit}
            onChange={(event) => {
              void upload(event.target.files ? Array.from(event.target.files) : []);
              event.target.value = "";
            }}
          />
        </div>
        {uploading && (
          <p role="status" className="mt-2 flex items-center gap-2 text-sm">
            <Loader2 className="animate-spin" size={16} /> Enviando fotos…
          </p>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          JPG, PNG ou WebP. Até {imagesPerProductLimit}{" "}
          {imagesPerProductLimit === 1 ? "imagem" : "imagens"} por produto.
        </p>
      </div>
      <section className="min-w-0 rounded-xl border p-4" aria-labelledby="product-variations">
        <h3 id="product-variations" className="text-sm font-medium">
          Variações do produto
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Escreva cada opção em uma linha, do jeito que seus clientes precisam ver.
        </p>
        <div className="mt-4 space-y-3">
          {variations.map((variation, index) => (
            <div key={variation.id} className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <Label htmlFor={`product-variation-${index}`}>Variação {index + 1}</Label>
                <Input
                  id={`product-variation-${index}`}
                  className="mt-2"
                  maxLength={5000}
                  value={variation.value}
                  placeholder={
                    index === 0 ? "Ex.: Tamanho: P, M, G e GG" : "Ex.: Cor: Azul, Preto e Branco"
                  }
                  onChange={(event) => {
                    setVariations(
                      variations.map((item, position) =>
                        position === index ? { ...item, value: event.target.value } : item
                      )
                    );
                    onDirtyChange?.(true);
                  }}
                />
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-11 shrink-0"
                aria-label={`Remover variação ${index + 1}`}
                onClick={() => {
                  const next = variations.filter((_, position) => position !== index);

                  setVariations(next.length ? next : [{ id: crypto.randomUUID(), value: "" }]);
                  onDirtyChange?.(true);
                }}
              >
                <Trash2 size={16} />
              </Button>
            </div>
          ))}
        </div>
        {variations.length < 100 ? (
          <Button
            type="button"
            variant="outline"
            className="mt-3 min-h-11"
            onClick={() => {
              setVariations([...variations, { id: crypto.randomUUID(), value: "" }]);
              onDirtyChange?.(true);
            }}
          >
            <Plus size={16} /> Adicionar variação
          </Button>
        ) : null}
      </section>
      <label
        htmlFor="product-available"
        className="flex items-center gap-3 rounded-lg border p-3 text-sm"
      >
        <Controller
          control={form.control}
          name="available"
          render={({ field }) => (
            <Checkbox
              checked={field.value}
              onCheckedChange={(value) => {
                field.onChange(value === true);
                onDirtyChange?.(true);
              }}
              id="product-available"
              aria-label="Produto disponível para venda"
            />
          )}
        />
        <span>Produto disponível para venda</span>
      </label>
      {error && (
        <div role="alert" className="field-error rounded-lg bg-destructive/5 p-3">
          <p>{error}</p>
          {limitReached ? (
            <Button asChild size="sm" variant="outline" className="mt-3">
              <Link href="/admin/billing">Ver planos</Link>
            </Button>
          ) : null}
        </div>
      )}
      <div className="flex justify-end pt-1">
        <Button type="submit" disabled={isSubmitting || uploading}>
          {(isSubmitting || uploading) && <Loader2 className="animate-spin" size={16} />}{" "}
          {product ? "Salvar alterações" : "Adicionar produto"}
        </Button>
      </div>
    </form>
  );
}

export function ProductManager({
  storeId,
  products,
  categories,
  canImportProducts = false,
  productLimit,
  catalogProducts,
  imagesPerProductLimit,
  needsProductSelection = false,
  initialQuery = "",
  initialCategory = "",
}: {
  storeId: string;
  products: ProductListDTO;
  categories: CategoryDTO[];
  canImportProducts?: boolean;
  productLimit: number;
  catalogProducts: number;
  imagesPerProductLimit: number;
  needsProductSelection?: boolean;
  initialQuery?: string;
  initialCategory?: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<ProductDTO | null | undefined>(undefined);
  const [dirty, setDirty] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [deleting, setDeleting] = useState<ProductDTO | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory || "all");

  function openProductCreation() {
    analytics.productCreationStarted({ storeId, source: "admin" });
    setEditing(null);
    setDirty(false);
  }

  function navigate(page = 1, nextCategory = category) {
    const params = new URLSearchParams();

    if (query) params.set("q", query);

    if (nextCategory !== "all") params.set("category", nextCategory);

    if (page > 1) params.set("page", String(page));

    setSelectedIds(new Set());
    router.push(`/admin/products?${params.toString()}`);
  }

  function selectProduct(id: string, selected: boolean) {
    setSelectedIds((current) => {
      const next = new Set(current);

      if (selected) next.add(id);
      else next.delete(id);

      return next;
    });
  }

  async function removeProduct() {
    if (!deleting) return;

    setBusy(true);

    try {
      await api(`/api/admin/products/${deleting.id}`, { method: "DELETE" });
      toast.success("Produto excluído.");
      selectProduct(deleting.id, false);
      setDeleting(null);
      router.refresh();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Não foi possível excluir.");
    } finally {
      setBusy(false);
    }
  }

  async function removeSelectedProducts() {
    const productIds = [...selectedIds];

    if (!productIds.length) return;

    setBusy(true);

    try {
      const result = await api<{ archived: number }>("/api/admin/products", {
        method: "DELETE",
        body: JSON.stringify({ productIds }),
      });

      toast.success(
        `${result.archived} ${result.archived === 1 ? "produto excluído" : "produtos excluídos"}.`
      );
      setSelectedIds(new Set());
      setBulkDeleteOpen(false);
      router.refresh();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Não foi possível excluir os produtos.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`space-y-7 ${selectedIds.size ? "pb-36 sm:pb-24" : ""}`}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">O QUE SUA LOJA TEM DE MELHOR</p>
          <h1 className="page-title">
            Meus produtos{" "}
            <span className="ml-1 align-middle text-base font-normal text-muted-foreground">
              {products.pagination.total}
            </span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Um catálogo cheio de possibilidades para seus clientes.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {catalogProducts} de {productLimit} produtos do seu plano
            {catalogProducts >= productLimit ? (
              <>
                {" · "}
                <Link href="/admin/billing" className="font-medium text-primary underline">
                  Ver planos para cadastrar mais
                </Link>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ProductPublicationDialog required={needsProductSelection} limit={productLimit} />
          <ProductImportDialog enabled={canImportProducts} />
          <Button onClick={openProductCreation}>
            <Plus size={17} />
            Adicionar produto
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            navigate();
          }}
          className="relative min-w-56 flex-1"
        >
          <Search size={17} className="absolute left-3 top-3 text-muted-foreground" />
          <Input
            aria-label="Buscar produtos"
            placeholder="Buscar no seu catálogo..."
            className="h-11 bg-card pl-10"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </form>
        <Select
          value={category}
          onValueChange={(value) => {
            setCategory(value);
            navigate(1, value);
          }}
        >
          <SelectTrigger className="h-11 min-w-44 bg-card">
            <SelectValue placeholder="Todas as categorias" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as categorias</SelectItem>
            {categories.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {products.data.length ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {products.data.map((product) => (
            <article
              key={product.id}
              className={`group overflow-hidden rounded-xl border bg-card transition-shadow ${selectedIds.has(product.id) ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}
            >
              <div className="relative aspect-[4/3] bg-brand-product-surface">
                {product.images[0] ? (
                  <Image
                    src={product.images[0].url}
                    alt={product.name}
                    fill
                    unoptimized
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-brand-disabled">
                    <Package size={42} strokeWidth={1} />
                    <span className="text-xs">Seu produto em destaque</span>
                  </div>
                )}
                <Badge
                  variant="secondary"
                  className={`absolute left-3 top-3 bg-white/90 ${product.published ? "text-brand-ink-published" : "text-amber-700"}`}
                >
                  {!product.published
                    ? "Rascunho"
                    : product.available
                      ? "Publicado"
                      : "Publicado · indisponível"}
                </Badge>
                <div
                  className={`absolute right-3 top-3 z-10 grid size-9 place-items-center rounded-lg border bg-background/95 shadow-sm transition-opacity ${selectedIds.has(product.id) ? "opacity-100" : "opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"}`}
                >
                  <Checkbox
                    checked={selectedIds.has(product.id)}
                    onCheckedChange={(checked) => selectProduct(product.id, checked === true)}
                    aria-label={`Selecionar ${product.name}`}
                  />
                </div>
              </div>
              <div className="p-5">
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {product.category?.name ?? "Sem categoria"}
                </p>
                <h2 className="truncate font-semibold">{product.name}</h2>
                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-baseline gap-2">
                    {product.priceStartsAt || product.variants.length ? (
                      <span className="text-xs text-muted-foreground">a partir de</span>
                    ) : null}
                    <strong className="text-lg text-primary">
                      {money(product.discountPriceCents ?? product.priceCents)}
                    </strong>
                    {product.discountPriceCents ? (
                      <span className="text-xs text-muted-foreground line-through">
                        {money(product.priceCents)}
                      </span>
                    ) : null}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {product.variations.length || product.variants.length
                      ? `${product.variations.length || product.variants.length} ${(product.variations.length || product.variants.length) === 1 ? "variação" : "variações"}`
                      : ""}
                  </span>
                </div>
                <div className="mt-5 flex gap-2 border-t pt-4">
                  <Button
                    variant="outline"
                    className="flex-1"
                    size="sm"
                    onClick={() => {
                      setEditing(product);
                      setDirty(false);
                    }}
                  >
                    <Pencil size={14} />
                    Editar produto
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-destructive"
                    aria-label={`Excluir ${product.name}`}
                    onClick={() => setDeleting(product)}
                  >
                    <Trash2 size={15} />
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed bg-card px-6 py-20 text-center">
          <span className="mx-auto mb-5 grid size-16 place-items-center rounded-2xl bg-brand-soft text-primary">
            <Package size={30} strokeWidth={1.5} />
          </span>
          <h2 className="font-heading text-xl font-semibold">
            {query || category !== "all"
              ? "Nenhum produto encontrado"
              : "Sua vitrine começa com um produto"}
          </h2>
          <p className="mx-auto mt-3 max-w-sm text-sm text-muted-foreground">
            {query || category !== "all"
              ? "Tente outra busca ou escolha uma categoria diferente."
              : "Adicione uma boa foto, conte os detalhes e deixe seus clientes se apaixonarem."}
          </p>
          <Button className="mt-6" onClick={openProductCreation}>
            <Plus size={16} />
            Adicionar produto
          </Button>
        </div>
      )}
      {products.pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-4">
          <Button
            variant="outline"
            disabled={products.pagination.page === 1}
            onClick={() => navigate(products.pagination.page - 1)}
          >
            Anterior
          </Button>
          <span className="text-sm">
            {products.pagination.page} de {products.pagination.totalPages}
          </span>
          <Button
            variant="outline"
            disabled={products.pagination.page >= products.pagination.totalPages}
            onClick={() => navigate(products.pagination.page + 1)}
          >
            Próxima
          </Button>
        </div>
      )}
      {selectedIds.size > 0 && (
        <div className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-2xl flex-wrap items-center gap-2 rounded-xl border bg-background/95 p-3 shadow-xl backdrop-blur sm:flex-nowrap">
          <p className="mr-auto min-w-fit text-sm font-medium" aria-live="polite">
            {selectedIds.size}{" "}
            {selectedIds.size === 1 ? "produto selecionado" : "produtos selecionados"}
          </p>
          {products.data.some((product) => !selectedIds.has(product.id)) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setSelectedIds((current) => {
                  const next = new Set(current);

                  for (const product of products.data) next.add(product.id);

                  return next;
                })
              }
            >
              Selecionar página
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>
            Limpar
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => setBulkDeleteOpen(true)}
          >
            <Trash2 size={15} />
            Excluir
          </Button>
        </div>
      )}
      <Dialog
        open={editing !== undefined}
        onOpenChange={(open) => {
          if (open) return;

          if (dirty) {
            setDiscard(true);

            return;
          }

          setEditing(undefined);
        }}
      >
        <DialogContent className="subtle-scrollbar max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar produto" : "Um novo produto na vitrine"}</DialogTitle>
            <DialogDescription>
              Preencha os detalhes. Uma boa apresentação faz a diferença.
            </DialogDescription>
          </DialogHeader>
          {editing !== undefined && (
            <ProductForm
              key={editing?.id ?? "new"}
              {...(editing ? { product: editing } : {})}
              onDirtyChange={setDirty}
              imagesPerProductLimit={imagesPerProductLimit}
              onSaved={() => {
                setEditing(undefined);
                setDirty(false);
                router.refresh();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      <AlertDialog open={discard} onOpenChange={setDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Descartar alterações?</AlertDialogTitle>
            <AlertDialogDescription>
              Os detalhes que ainda não foram salvos serão perdidos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continuar editando</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setDiscard(false);
                setEditing(undefined);
                setDirty(false);
              }}
            >
              Descartar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open && !busy) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir este produto?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deleting?.name}” será removido da sua vitrine. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
            <Button variant="destructive" disabled={busy} onClick={() => void removeProduct()}>
              {busy && <Loader2 className="animate-spin" size={16} />}Excluir produto
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog
        open={bulkDeleteOpen}
        onOpenChange={(open) => {
          if (!busy) setBulkDeleteOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Excluir {selectedIds.size} {selectedIds.size === 1 ? "produto" : "produtos"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Os produtos selecionados serão removidos da sua vitrine. Esta ação não pode ser
              desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() => void removeSelectedProducts()}
            >
              {busy && <Loader2 className="animate-spin" size={16} />}
              {selectedIds.size === 1 ? "Excluir produto" : "Excluir produtos"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
