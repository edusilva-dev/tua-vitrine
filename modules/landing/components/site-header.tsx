import { LogIn } from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-foreground/8 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-5 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 font-heading text-xl font-bold tracking-tight"
        >
          <BrandLogo className="h-8 text-primary sm:h-10" />
        </Link>
        <nav aria-label="Navegação principal" className="hidden items-center gap-8 md:flex">
          <Link href="/#recursos" className="text-sm text-brand-copy hover:text-brand-forest">
            Recursos
          </Link>
          <Link href="/#como-funciona" className="text-sm text-brand-copy hover:text-brand-forest">
            Como funciona
          </Link>
          <Link href="/#planos" className="text-sm text-brand-copy hover:text-brand-forest">
            Planos
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" className="px-2.5 sm:px-4">
            <Link href="/entrar">
              <LogIn aria-hidden="true" />
              <span className="sm:hidden">Entrar</span>
              <span className="hidden sm:inline">Acessar painel</span>
            </Link>
          </Button>
          <Button asChild className="bg-brand-forest px-3 sm:px-5 hover:bg-primary">
            <Link href="/cadastro" data-analytics-cta="start_free" data-analytics-location="header">
              <span className="sm:hidden">Criar</span>
              <span className="hidden sm:inline">Começar grátis</span>
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
