"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function PromotionLink({ url }: { url: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link da campanha copiado.");
    } catch {
      toast.error("Não foi possível copiar. Selecione o endereço e copie.");
    }
  }

  return (
    <section aria-labelledby="promotion-link" className="rounded-xl border bg-card p-6">
      <h2 id="promotion-link" className="font-semibold">
        Link da campanha
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Leva direto aos produtos da campanha. Envie no WhatsApp ou coloque no Instagram.
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <p className="min-w-0 flex-1 rounded-lg bg-muted p-3 text-xs break-all">{url}</p>
        <Button type="button" variant="outline" onClick={() => void copy()}>
          <Copy aria-hidden="true" />
          Copiar link da campanha
        </Button>
      </div>
    </section>
  );
}
