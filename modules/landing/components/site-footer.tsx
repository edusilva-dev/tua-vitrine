import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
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
