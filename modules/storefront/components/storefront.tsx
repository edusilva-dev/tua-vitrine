"use client";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  Heart,
  ListFilter,
  MapPin,
  MessageCircle,
  MessageSquareHeart,
  Search,
  ShoppingBag,
  Store,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type CSSProperties, Fragment, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { money } from "@/lib/format";
import type { BillingPlan } from "@/modules/billing/contracts";
import type {
  CategoryDTO,
  ProductDTO,
  ProductFilters,
  ProductListDTO,
  ProductOptionFilterDTO,
} from "@/modules/catalog/contracts";
import { encodeVariantFilter } from "@/modules/catalog/contracts";
import { productPrice } from "@/modules/catalog/pricing";
import { StorefrontFeedbackDialog } from "@/modules/feedback/components/storefront-feedback-dialog";
import { analytics } from "@/modules/observability/client/analytics";
import type { PublicPromotionCampaignDTO } from "@/modules/promotions/contracts";
import type { StoreDTO } from "@/modules/stores/contracts";
import { storeRegion } from "@/modules/stores/profile";
import { PRODUCT_QUERY_PARAM, productHref } from "../product-link";
import { type CartLine, lineKey } from "../selection";
import { useSelections } from "../use-selections";
import { whatsappLink } from "../whatsapp";
import { CartSheet } from "./cart-sheet";
import { ProductDetail } from "./product-detail";
import { ProductGallery } from "./product-gallery";
import { StoreLocation } from "./store-location";

const FREE_BRANDING_HREF = "/?utm_source=vitrine&utm_medium=selo_free&utm_campaign=criado_com";

function selectedVariantFilter(filters: ProductFilters, name: string): string {
  const value = filters.variants?.[name];

  return value ? encodeVariantFilter(name, value) : "all";
}

export function Storefront({
  store,
  catalog,
  categories,
  optionFilters,
  filters,
  plan,
  preview = false,
  showFreeBranding = false,
  promotion = null,
  promotionActive = false,
  initialProduct = null,
}: {
  store: StoreDTO;
  catalog: ProductListDTO;
  categories: CategoryDTO[];
  optionFilters: ProductOptionFilterDTO[];
  filters: ProductFilters;
  plan: BillingPlan;
  preview?: boolean;
  showFreeBranding?: boolean;
  promotion?: PublicPromotionCampaignDTO | null;
  promotionActive?: boolean;
  initialProduct?: ProductDTO | null;
}) {
  const router = useRouter();
  const selection = useSelections(store.id, store.slug, preview);
  const [selected, setSelected] = useState<ProductDTO | null>(initialProduct);
  const [cartOpen, setCartOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteProducts, setFavoriteProducts] = useState<ProductDTO[]>([]);
  const [favoritesLoading, setFavoritesLoading] = useState(false);
  const [favoritesFailed, setFavoritesFailed] = useState(false);
  const [search, setSearch] = useState(filters.q ?? "");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const impression = useRef<string | null>(null);
  const firstEvent = useRef<Promise<unknown>>(Promise.resolve());
  const campaignViewed = useRef(false);
  const catalogViewed = useRef(false);
  const sharedProductViewed = useRef(false);
  const favoriteIds = selection.likes.join(",");
  const favoriteIdList = useMemo(() => (favoriteIds ? favoriteIds.split(",") : []), [favoriteIds]);
  const basePath = preview ? "/admin/preview" : `/${store.slug}`;
  const activeFilterCount =
    Number(Boolean(filters.category)) +
    Number(Boolean(filters.available)) +
    Object.keys(filters.variants ?? {}).length;
  const showCategorySections =
    store.catalogGrouping === "sections" &&
    !favoritesOnly &&
    !promotionActive &&
    !filters.q &&
    !filters.category &&
    !filters.available &&
    !Object.keys(filters.variants ?? {}).length;

  useEffect(() => {
    setSearch(filters.q ?? "");
  }, [filters.q]);

  useEffect(() => {
    if (preview || catalogViewed.current) return;

    catalogViewed.current = true;

    analytics.catalogViewed({
      storeId: store.id,
      plan,
      source: promotionActive ? "campaign" : "direct",
    });
  }, [plan, preview, promotionActive, store.id]);

  function trackWhatsapp(
    location: "store_hero" | "product_card" | "product_detail" | "cart",
    productId?: string,
    cartSize?: number
  ) {
    if (preview) return;

    void track("WHATSAPP_CLICK");
    analytics.whatsappClicked({
      storeId: store.id,
      location,
      ...(productId ? { productId } : {}),
      ...(cartSize === undefined ? {} : { cartSize }),
    });
  }

  useEffect(() => {
    if (search === (filters.q ?? "")) return;

    const timeout = window.setTimeout(() => {
      const params = new URLSearchParams();
      const normalizedSearch = search.trim();

      if (normalizedSearch) params.set("q", normalizedSearch);

      if (filters.category) params.set("category", filters.category);

      if (filters.available) params.set("available", filters.available);

      for (const [name, value] of Object.entries(filters.variants ?? {})) {
        params.append("variant", encodeVariantFilter(name, value));
      }

      if (promotionActive) params.set("campaign", "1");

      const query = params.toString();

      router.replace(query ? `${basePath}?${query}` : basePath, { scroll: false });
    }, 400);

    return () => window.clearTimeout(timeout);
  }, [basePath, filters, promotionActive, router, search]);

  async function track(
    type: "PRODUCT_VIEW" | "WHATSAPP_CLICK" | "CAMPAIGN_VIEW" | "BANNER_CLICK",
    productId?: string,
    eventId = crypto.randomUUID()
  ) {
    if (preview) return;

    // A primeira visita cria a sessão anônima; enviar junto com ela abriria duas sessões.
    await firstEvent.current;

    const payload = JSON.stringify({ eventId, type, ...(productId ? { productId } : {}) });

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch(`/api/stores/${store.slug}/events`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          // O clique no WhatsApp sai da página antes de a resposta chegar.
          keepalive: true,
        });

        if (response.ok || response.status < 500) return;
      } catch {
        // Analytics is deliberately best-effort and never blocks shopping.
      }
    }
  }

  useEffect(() => {
    if (preview || impression.current) return;

    const eventId = crypto.randomUUID();

    impression.current = eventId;
    const payload = JSON.stringify({ eventId, type: "STORE_VIEW" });

    firstEvent.current = fetch(`/api/stores/${store.slug}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
    }).catch(() => undefined);
  }, [preview, store.slug]);

  useEffect(() => {
    if (campaignViewed.current === promotionActive) return;

    campaignViewed.current = promotionActive;

    if (!promotionActive) return;

    void track("CAMPAIGN_VIEW");
  });

  useEffect(() => {
    if (!favoritesOnly) return;

    const controller = new AbortController();

    async function load() {
      setFavoritesLoading(true);
      setFavoritesFailed(false);

      try {
        if (!favoriteIds) {
          setFavoriteProducts([]);

          return;
        }

        const batches = Array.from({ length: Math.ceil(favoriteIdList.length / 100) }, (_, index) =>
          favoriteIdList.slice(index * 100, index * 100 + 100)
        );
        const responses = await Promise.all(
          batches.map(async (ids) => {
            const response = await fetch(
              `/api/stores/${store.slug}/products?ids=${ids.join(",")}`,
              { signal: controller.signal }
            );

            if (!response.ok) throw new Error("favorites");

            return (await response.json()).data as ProductDTO[];
          })
        );
        const productsById = new Map(responses.flat().map((product) => [product.id, product]));

        setFavoriteProducts(favoriteIdList.flatMap((id) => productsById.get(id) ?? []));
      } catch {
        if (!controller.signal.aborted) setFavoritesFailed(true);
      } finally {
        if (!controller.signal.aborted) setFavoritesLoading(false);
      }
    }

    void load();

    return () => controller.abort();
  }, [favoriteIdList, favoriteIds, favoritesOnly, store.slug]);

  function syncProductUrl(productId: string | null) {
    const url = new URL(window.location.href);

    if (productId) url.searchParams.set(PRODUCT_QUERY_PARAM, productId);
    else url.searchParams.delete(PRODUCT_QUERY_PARAM);

    window.history.replaceState(null, "", url);
  }

  function trackProductView(productId: string, source: "direct" | "campaign" | "share") {
    void track("PRODUCT_VIEW", productId);

    if (!preview) analytics.productViewed({ storeId: store.id, productId, source });
  }

  useEffect(() => {
    if (!initialProduct || sharedProductViewed.current) return;

    sharedProductViewed.current = true;
    trackProductView(initialProduct.id, "share");
  });

  function openProduct(product: ProductDTO) {
    setSelected(product);
    syncProductUrl(product.id);
    trackProductView(product.id, promotionActive ? "campaign" : "direct");
  }

  function closeProduct() {
    setSelected(null);
    syncProductUrl(null);
  }

  function addToCart(line: CartLine) {
    const existing = selection.cart.find((item) => lineKey(item) === lineKey(line));

    if (!existing && selection.cart.length >= 100) {
      toast.error("Seu carrinho pode ter até 100 produtos diferentes.");

      return;
    }

    // Favoritos e links diretos podem mostrar, na página da campanha, produtos de fora dela.
    const fromCampaign =
      existing?.fromCampaign ||
      (promotionActive && promotion?.productIds.includes(line.productId)) ||
      false;

    selection.setCart(
      existing
        ? selection.cart.map((item) =>
            lineKey(item) === lineKey(line)
              ? { ...item, quantity: Math.min(99, item.quantity + line.quantity), fromCampaign }
              : item
          )
        : [...selection.cart, { ...line, fromCampaign }]
    );
    toast.success("Produto adicionado ao carrinho.");
  }

  function pageUrl(page: number) {
    const params = new URLSearchParams();

    if (filters.q) params.set("q", filters.q);

    if (filters.category) params.set("category", filters.category);

    if (filters.available) params.set("available", filters.available);

    for (const [name, value] of Object.entries(filters.variants ?? {})) {
      params.append("variant", encodeVariantFilter(name, value));
    }

    if (promotionActive) params.set("campaign", "1");

    params.set("page", String(page));

    return `${basePath}?${params}`;
  }

  const products = favoritesOnly ? favoriteProducts : catalog.data;
  const list = store.template === "list";
  const totalItems = selection.cart.reduce((sum, line) => sum + line.quantity, 0);
  const color = store.primaryColor;
  const luminance =
    parseInt(color.slice(1, 3), 16) * 0.299 +
    parseInt(color.slice(3, 5), 16) * 0.587 +
    parseInt(color.slice(5, 7), 16) * 0.114;
  const theme = {
    "--primary": color,
    "--primary-foreground": luminance > 155 ? "#102b2b" : "#ffffff",
    "--ring": color,
  } as CSSProperties;

  return (
    <div style={theme} className="min-h-screen bg-background">
      {preview ? (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-foreground px-4 py-2 text-center text-xs text-background">
          <span>Prévia da sua vitrine · visitas e curtidas não entram nas métricas</span>
          <Link href="/admin" className="underline underline-offset-4">
            Voltar ao painel
          </Link>
        </div>
      ) : null}
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link href={basePath} className="flex min-w-0 items-center gap-3">
            {store.logo ? (
              <Image
                src={store.logo.url}
                alt=""
                width={42}
                height={42}
                className="size-11 rounded-xl object-cover"
                unoptimized
              />
            ) : (
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Store className="size-5" />
              </span>
            )}
            <span className="truncate font-heading text-lg font-semibold tracking-tight">
              {store.name}
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Button
              variant={favoritesOnly ? "secondary" : "ghost"}
              size="icon"
              aria-label="Ver favoritos"
              aria-pressed={favoritesOnly}
              onClick={() => setFavoritesOnly(!favoritesOnly)}
              disabled={!selection.ready}
            >
              <Heart className={favoritesOnly ? "fill-current" : ""} />
            </Button>
            <Button
              variant="outline"
              className="gap-2"
              onClick={() => setCartOpen(true)}
              disabled={!selection.ready}
              aria-label={`Abrir carrinho, ${totalItems} itens`}
            >
              <ShoppingBag />
              <span className="hidden sm:inline">Carrinho</span>
              <span className="flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs text-primary-foreground">
                {totalItems}
              </span>
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        {!promotionActive ? (
          <section className="relative my-7 overflow-hidden rounded-3xl border bg-card px-7 py-9 sm:my-9 sm:px-10 sm:py-12">
            <div className="pointer-events-none absolute -right-16 -top-32 size-96 rounded-full border-[55px] border-primary/5" />
            <h1 className="relative max-w-xl font-heading text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              <span className="mb-3 block text-sm font-medium tracking-normal text-primary [overflow-wrap:anywhere]">
                {store.name}
                <span className="sr-only">: </span>
              </span>
              {store.customization.tagline || "Encontre seu próximo favorito."}
            </h1>
            <p className="relative mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
              Explore nossa seleção e fale direto com a gente. Suas escolhas, com um atendimento de
              verdade.
            </p>
            {storeRegion(store) ? (
              <a
                href="#onde-encontrar"
                className="relative mt-4 flex w-fit max-w-full items-start gap-1.5 text-sm font-medium underline-offset-4 hover:underline"
              >
                <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                <span className="min-w-0 [overflow-wrap:anywhere]">{storeRegion(store)}</span>
              </a>
            ) : null}
            {store.whatsapp ? (
              <Button variant="outline" className="relative mt-6 bg-background" asChild>
                <a
                  href={whatsappLink(
                    store.whatsapp,
                    `Olá, ${store.name}! Vim pela vitrine e gostaria de conversar.`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => trackWhatsapp("store_hero")}
                >
                  <MessageCircle />
                  Conversar com a loja
                  <ArrowRight className="ml-3 size-4" />
                </a>
              </Button>
            ) : null}
          </section>
        ) : null}
        {promotion ? (
          <section
            className={`${promotionActive ? "my-7 sm:my-9" : "mb-7 sm:mb-9"} overflow-hidden rounded-3xl border bg-primary text-primary-foreground`}
          >
            <div className="grid items-center gap-6 p-7 sm:p-9 md:grid-cols-[1fr_auto]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] opacity-75">
                  Campanha em destaque
                </p>
                <h2 className="mt-2 font-heading text-2xl font-semibold">{promotion.title}</h2>
                {promotion.description ? (
                  <p className="mt-2 max-w-2xl text-sm opacity-85">{promotion.description}</p>
                ) : null}
                {!promotionActive ? (
                  <Button
                    className="mt-5 bg-background text-foreground hover:bg-background/90"
                    asChild
                  >
                    <Link
                      href={`${basePath}?campaign=1`}
                      onClick={() => void track("BANNER_CLICK")}
                    >
                      {promotion.ctaLabel}
                      <ArrowRight />
                    </Link>
                  </Button>
                ) : null}
              </div>
              {promotion.bannerUrl ? (
                <Image
                  src={promotion.bannerUrl}
                  alt=""
                  width={360}
                  height={180}
                  unoptimized
                  className="h-36 w-full rounded-2xl object-cover md:w-72"
                />
              ) : null}
            </div>
          </section>
        ) : null}
        {selection.storageFailed ? (
          <p
            className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
            role="status"
          >
            Seu navegador não permitiu salvar as escolhas. Elas ficam disponíveis somente nesta
            página.
          </p>
        ) : null}
        <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            {promotionActive ? (
              <Button variant="link" className="mb-2 h-auto p-0" asChild>
                <Link href={basePath}>
                  <ArrowLeft />
                  Voltar para todos os produtos
                </Link>
              </Button>
            ) : null}
            <p className="mb-1 text-xs uppercase tracking-widest text-muted-foreground">
              Nossa seleção
            </p>
            <h2 className="font-heading text-2xl font-semibold">
              {favoritesOnly
                ? "Seus favoritos"
                : promotionActive && promotion
                  ? promotion.title
                  : "Todos os produtos"}{" "}
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {favoritesOnly ? products.length : catalog.pagination.total}
              </span>
            </h2>
          </div>
          {!favoritesOnly ? (
            <div className="flex w-full items-center gap-2 md:w-auto">
              <div className="relative min-w-0 flex-1 md:w-72">
                <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar produtos"
                  aria-label="Buscar produtos"
                  className="h-10 bg-card pl-9"
                />
              </div>
              <Popover open={filtersOpen} onOpenChange={setFiltersOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="relative size-10 shrink-0 bg-card"
                    aria-label={
                      activeFilterCount
                        ? `Abrir filtros, ${activeFilterCount} ativos`
                        : "Abrir filtros"
                    }
                  >
                    <ListFilter />
                    {activeFilterCount ? (
                      <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                        {activeFilterCount}
                      </span>
                    ) : null}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2.5rem))] p-0">
                  <div className="border-b px-4 py-3">
                    <p className="font-heading font-semibold">Filtrar produtos</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Refine a seleção por categoria, disponibilidade e variações.
                    </p>
                  </div>
                  <form action={basePath} className="grid gap-4 p-4">
                    {search.trim() ? <input type="hidden" name="q" value={search.trim()} /> : null}
                    {promotionActive ? <input type="hidden" name="campaign" value="1" /> : null}
                    <div className="grid gap-1.5">
                      <Label htmlFor="storefront-category" className="text-xs">
                        Categoria
                      </Label>
                      <Select name="category" defaultValue={filters.category || "all"}>
                        <SelectTrigger id="storefront-category" className="w-full bg-card">
                          <SelectValue placeholder="Categorias" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Todas as categorias</SelectItem>
                          {categories.map((category) => (
                            <SelectItem key={category.id} value={category.id}>
                              {category.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="storefront-availability" className="text-xs">
                        Disponibilidade
                      </Label>
                      <Select name="available" defaultValue={filters.available || "all"}>
                        <SelectTrigger id="storefront-availability" className="w-full bg-card">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Todos</SelectItem>
                          <SelectItem value="true">Disponíveis</SelectItem>
                          <SelectItem value="false">Indisponíveis</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {optionFilters.map((option) => {
                      const id = `storefront-option-${option.name}`;

                      return (
                        <div key={option.name} className="grid gap-1.5">
                          <Label htmlFor={id} className="text-xs">
                            {option.name}
                          </Label>
                          <Select
                            name="variant"
                            defaultValue={selectedVariantFilter(filters, option.name)}
                          >
                            <SelectTrigger id={id} className="w-full bg-card">
                              <SelectValue placeholder={option.name} />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">Todos</SelectItem>
                              {option.values.map((value) => (
                                <SelectItem
                                  key={value}
                                  value={encodeVariantFilter(option.name, value)}
                                >
                                  {value}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      );
                    })}
                    <div className="flex items-center justify-between gap-3 border-t pt-4">
                      <Button variant="ghost" asChild>
                        <Link href={promotionActive ? `${basePath}?campaign=1` : basePath}>
                          Limpar filtros
                        </Link>
                      </Button>
                      <Button type="submit">Aplicar filtros</Button>
                    </div>
                  </form>
                </PopoverContent>
              </Popover>
            </div>
          ) : (
            <Button variant="outline" onClick={() => setFavoritesOnly(false)}>
              <X />
              Limpar favoritos do filtro
            </Button>
          )}
        </div>
        {favoritesLoading ? (
          <p role="status" className="py-12 text-center text-muted-foreground">
            Buscando seus favoritos…
          </p>
        ) : null}
        {favoritesFailed ? (
          <p role="alert" className="py-6 text-center text-destructive">
            Não foi possível buscar seus favoritos. Tente abrir esta lista novamente.
          </p>
        ) : null}
        {!favoritesLoading && !products.length ? (
          <div className="rounded-2xl border border-dashed py-20 text-center">
            <Search className="mx-auto mb-4 size-8 text-muted-foreground/50" />
            <h3 className="font-medium">
              {favoritesOnly ? "Seus favoritos aparecem aqui" : "Nenhum produto encontrado"}
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {favoritesOnly
                ? "Toque no coração dos produtos que você gostar."
                : "Experimente outra busca ou volte em breve."}
            </p>
            {!favoritesOnly && !preview ? (
              <StorefrontFeedbackDialog
                slug={store.slug}
                context="SEARCH_EMPTY"
                initialKind="NOT_FOUND"
                trigger={
                  <Button variant="outline" size="sm" className="mt-5">
                    Não encontrou? Conte para a loja
                  </Button>
                }
              />
            ) : null}
          </div>
        ) : null}
        <div
          className={
            list ? "grid gap-4" : "grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3"
          }
        >
          {products.map((product, index) => {
            const liked = selection.likes.includes(product.id);
            const available =
              product.available &&
              (!product.variants.length || product.variants.some((item) => item.available));
            const pricing = productPrice(product);
            const previousCategory = products[index - 1]?.category?.id ?? "uncategorized";
            const currentCategory = product.category?.id ?? "uncategorized";
            const startsCategory =
              showCategorySections && (index === 0 || previousCategory !== currentCategory);

            return (
              <Fragment key={product.id}>
                {startsCategory ? (
                  <div className="col-span-full mt-5 border-b pb-3 first:mt-0">
                    <p className="eyebrow">CATEGORIA</p>
                    <h3 className="mt-1 font-heading text-xl font-semibold">
                      {product.category?.name ?? "Outros produtos"}
                    </h3>
                  </div>
                ) : null}
                <article
                  className={`group relative flex min-w-0 overflow-hidden rounded-2xl border bg-card transition-shadow hover:shadow-md ${list ? "flex-row items-stretch" : "flex-col"}`}
                >
                  <div className={`relative z-10 ${list ? "w-28 shrink-0 sm:w-48" : "w-full"}`}>
                    <ProductGallery
                      images={product.images}
                      name={product.name}
                      layout={list ? "fill" : "square"}
                      className={
                        list
                          ? "h-full w-full"
                          : "transition-transform duration-500 group-hover:scale-[1.025]"
                      }
                      onImageClick={() => openProduct(product)}
                    />
                    {!product.variants.length ? (
                      <Button
                        type="button"
                        size="icon"
                        className={`absolute z-20 rounded-full border-4 border-card shadow-lg transition-transform hover:scale-105 ${list ? "-right-5 top-1/2 -translate-y-1/2" : "-bottom-5 right-4"}`}
                        disabled={!available || !selection.ready}
                        aria-label={`Adicionar ${product.name} ao carrinho`}
                        onClick={() =>
                          addToCart({
                            productId: product.id,
                            variantId: null,
                            quantity: 1,
                            name: product.name,
                          })
                        }
                      >
                        <ShoppingBag />
                      </Button>
                    ) : null}
                  </div>
                  <div
                    className={`absolute top-3 z-30 flex gap-1.5 ${list ? "left-3" : "right-3"}`}
                  >
                    <Button
                      size="icon-sm"
                      variant="secondary"
                      className="border border-white/60 bg-white/90 text-slate-800 shadow-sm hover:bg-white"
                      disabled={!selection.ready}
                      aria-label={liked ? `Descurtir ${product.name}` : `Curtir ${product.name}`}
                      aria-pressed={liked}
                      onClick={() => selection.toggleLike(product.id)}
                    >
                      <Heart className={liked ? "fill-rose-500 text-rose-500" : ""} />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="secondary"
                      className="border border-white/60 bg-white/90 text-slate-800 shadow-sm hover:bg-white"
                      aria-label={`Perguntar sobre ${product.name} no WhatsApp`}
                      disabled={!available || !store.whatsapp}
                      onClick={() => {
                        if (product.variants.length) {
                          openProduct(product);

                          return;
                        }

                        if (store.whatsapp) {
                          trackWhatsapp("product_card", product.id);
                          window.open(
                            whatsappLink(
                              store.whatsapp,
                              `Olá! Tenho interesse em ${product.name} (${money(pricing.currentPriceCents)}).`
                            ),
                            "_blank",
                            "noopener,noreferrer"
                          );
                        }
                      }}
                    >
                      <MessageCircle />
                    </Button>
                  </div>
                  <div
                    className={`flex min-w-0 flex-1 flex-col ${list ? "py-4 pl-8 pr-4 sm:py-5 sm:pl-9 sm:pr-5" : "px-5 pb-5 pt-8"}`}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-[10px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">
                        {product.category?.name ?? "Selecionado para você"}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        {pricing.discountPercent ? (
                          <Badge className="bg-emerald-600 text-[10px] text-white hover:bg-emerald-600">
                            {pricing.discountPercent}% OFF
                          </Badge>
                        ) : null}
                        {!available ? (
                          <Badge variant="secondary" className="text-[10px]">
                            Indisponível
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                    <h3>
                      <Link
                        href={productHref(basePath, product.id)}
                        scroll={false}
                        onClick={(event) => {
                          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
                            return;

                          event.preventDefault();
                          openProduct(product);
                        }}
                        className="max-w-full text-left font-heading text-base font-semibold [overflow-wrap:anywhere] underline-offset-4 hover:underline focus-visible:outline-primary"
                      >
                        {product.name}
                      </Link>
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {product.description || "Conheça os detalhes deste produto."}
                    </p>
                    <div
                      className={`mt-auto flex gap-2 ${list ? "flex-col items-stretch pt-4 sm:flex-row sm:items-end sm:justify-between sm:pt-5" : "items-end justify-between pt-5"}`}
                    >
                      <div className="min-w-0">
                        {product.priceStartsAt || product.variants.length ? (
                          <p className="text-[10px] text-muted-foreground">a partir de</p>
                        ) : null}
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <p className="text-lg font-semibold tracking-tight">
                            {money(pricing.currentPriceCents)}
                          </p>
                          {pricing.originalPriceCents ? (
                            <p className="text-xs text-muted-foreground line-through">
                              {money(pricing.originalPriceCents)}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className={list ? "w-full sm:w-auto" : undefined}
                        onClick={() => openProduct(product)}
                      >
                        Ver detalhes
                        <ArrowRight />
                      </Button>
                    </div>
                  </div>
                </article>
              </Fragment>
            );
          })}
        </div>
        {!favoritesOnly && catalog.pagination.totalPages > 1 ? (
          <nav
            aria-label="Páginas do catálogo"
            className="mt-10 flex items-center justify-center gap-4"
          >
            <Button
              variant="outline"
              disabled={catalog.pagination.page <= 1}
              asChild={catalog.pagination.page > 1}
            >
              {catalog.pagination.page > 1 ? (
                <Link href={pageUrl(catalog.pagination.page - 1)}>
                  <ArrowLeft />
                  Anterior
                </Link>
              ) : (
                <span>Anterior</span>
              )}
            </Button>
            <span className="text-sm text-muted-foreground">
              {catalog.pagination.page} de {catalog.pagination.totalPages}
            </span>
            <Button
              variant="outline"
              disabled={catalog.pagination.page >= catalog.pagination.totalPages}
              asChild={catalog.pagination.page < catalog.pagination.totalPages}
            >
              {catalog.pagination.page < catalog.pagination.totalPages ? (
                <Link href={pageUrl(catalog.pagination.page + 1)}>
                  Próxima
                  <ArrowRight />
                </Link>
              ) : (
                <span>Próxima</span>
              )}
            </Button>
          </nav>
        ) : null}
        <StoreLocation store={store} />
        <footer className="mt-16 flex flex-col items-center gap-3 border-t pt-8 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Check className="size-3" />
            Atendimento direto com {store.name}
          </span>
          {!preview ? (
            <StorefrontFeedbackDialog
              slug={store.slug}
              context="GENERAL"
              trigger={
                <Button variant="ghost" size="sm">
                  <MessageSquareHeart />
                  Avaliar experiência
                </Button>
              }
            />
          ) : null}
          {showFreeBranding ? (
            <a
              href={FREE_BRANDING_HREF}
              target="_blank"
              rel="noopener"
              className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-primary"
            >
              Criado com{" "}
              <span className="font-semibold text-foreground">
                tua <span className="text-primary">vitrine</span>
              </span>
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
          ) : null}
        </footer>
      </main>
      {selected ? (
        <ProductDetail
          key={selected.id}
          product={selected}
          store={store}
          liked={selection.likes.includes(selected.id)}
          ready={selection.ready}
          onLike={() => selection.toggleLike(selected.id)}
          onAdd={addToCart}
          onClose={closeProduct}
          onWhatsapp={() => trackWhatsapp("product_detail", selected.id)}
        />
      ) : null}
      <CartSheet
        open={cartOpen}
        onOpenChange={setCartOpen}
        cart={selection.cart}
        setCart={selection.setCart}
        store={store}
        preview={preview}
        onWhatsapp={(cartSize) => trackWhatsapp("cart", undefined, cartSize)}
      />
    </div>
  );
}
