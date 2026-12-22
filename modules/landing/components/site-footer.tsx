import { AtSign } from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { BRAND_INSTAGRAM_HANDLE, BRAND_INSTAGRAM_URL } from "@/lib/brand";
import { GUIDES_PATH } from "../guides";

export function SiteFooter() {
  return (
    <footer className="bg-brand-forest-deep text-white/60">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-8 sm:flex-row sm:items-center sm:justify-between lg:px-8">
        <Link href="/" className="font-heading text-lg font-bold text-white">
          <BrandLogo className="text-brand-lime" />
        </Link>
        <p className="text-xs">Sua loja online, simples e do seu jeito.</p>
        <div className="flex flex-wrap gap-x-5 gap-y-3 text-xs">
          <a
            href={BRAND_INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-white"
          >
            <AtSign className="size-3.5" aria-hidden="true" />
            <span className="sr-only">Instagram: </span>
            {BRAND_INSTAGRAM_HANDLE}
            <span className="sr-only"> (abre em nova aba)</span>
          </a>
          <Link href={GUIDES_PATH} className="hover:text-white">
            Catálogo digital
          </Link>
          <Link href="/privacidade" className="hover:text-white">
            Privacidade
          </Link>
          <Link href="/entrar" className="hover:text-white">
            Acessar painel
          </Link>
          <Link
            href="/cadastro"
            className="hover:text-white"
            data-analytics-cta="create_store"
            data-analytics-location="footer"
          >
            Criar conta
          </Link>
        </div>
      </div>
    </footer>
  );
}
