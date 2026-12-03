export const PRODUCT_QUERY_PARAM = "produto";

export function productHref(basePath: string, productId: string): string {
  return `${basePath}?${new URLSearchParams({ [PRODUCT_QUERY_PARAM]: productId })}`;
}

export function productIdFromParams(
  params: Record<string, string | string[] | undefined>
): string | null {
  const value = params[PRODUCT_QUERY_PARAM];

  return typeof value === "string" && value ? value : null;
}
