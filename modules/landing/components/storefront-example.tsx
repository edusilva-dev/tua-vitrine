import { MessageCircle, Package, Store } from "lucide-react";
import { cn } from "@/lib/utils";

export type StorefrontExampleProps = {
  store: string;
  label: string;
  eyebrow: string;
  tagline: string;
  products: { name: string; price: string; tone: "clay" | "sage" }[];
};

export function StorefrontExample({
  store,
  label,
  eyebrow,
  tagline,
  products,
}: StorefrontExampleProps) {
  return (
    <div className="relative overflow-hidden rounded-[1.75rem] border border-white/70 bg-white shadow-[0_28px_80px_rgba(24,60,61,.16)]">
      <div className="flex items-center justify-between border-b bg-brand-forest px-5 py-4 text-white">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-brand-lime text-brand-forest">
            <Store size={17} />
          </span>
          <span className="font-heading text-sm font-semibold">{store}</span>
        </div>
        <span className="rounded-full bg-white/10 px-3 py-1 text-[10px] text-white/70">
          {label}
        </span>
      </div>
      <div className="bg-brand-warm p-5 sm:p-7">
        <div className="rounded-2xl bg-brand-showcase p-5">
          <p className="text-[10px] font-semibold tracking-[.18em] text-brand-label">{eyebrow}</p>
          <p className="mt-2 font-heading text-xl font-semibold">{tagline}</p>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {products.map((product) => (
            <div key={product.name} className="rounded-xl bg-white p-2.5 shadow-sm">
              <div
                className={cn(
                  "aspect-[4/3] rounded-lg",
                  product.tone === "clay" ? "bg-brand-product-clay" : "bg-brand-product-sage"
                )}
              >
                <div className="grid h-full place-items-center">
                  <Package className="text-white/65" size={34} />
                </div>
              </div>
              <p className="mt-3 text-xs font-medium">{product.name}</p>
              <div className="mt-1 flex items-center justify-between">
                <strong className="text-xs">{product.price}</strong>
                <span className="grid size-7 place-items-center rounded-full bg-brand-forest text-white">
                  <MessageCircle size={13} />
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
