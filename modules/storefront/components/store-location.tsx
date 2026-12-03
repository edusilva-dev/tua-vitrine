import { AtSign, Clock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StoreDTO } from "@/modules/stores/contracts";
import { mapsLink, storeRegion, storeStreet } from "@/modules/stores/profile";

export function StoreLocation({ store }: { store: StoreDTO }) {
  const region = storeRegion(store);
  const street = storeStreet(store);

  if (!region && !store.businessHours && !store.instagram) return null;

  return (
    <section
      id="onde-encontrar"
      aria-labelledby="onde-encontrar-titulo"
      className="mt-16 scroll-mt-24 rounded-3xl border bg-card p-7 sm:p-9"
    >
      <h2
        id="onde-encontrar-titulo"
        className="font-heading text-xl font-semibold tracking-tight [overflow-wrap:anywhere]"
      >
        Encontre {store.name}
      </h2>
      <ul className="mt-5 flex flex-col gap-4 text-sm leading-relaxed sm:flex-row sm:flex-wrap sm:gap-x-12">
        {region ? (
          <li className="flex min-w-0 items-start gap-3">
            <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            <address className="min-w-0 not-italic [overflow-wrap:anywhere]">
              {street ? <span className="block">{street}</span> : null}
              {region}
            </address>
          </li>
        ) : null}
        {store.businessHours ? (
          <li className="flex min-w-0 items-start gap-3">
            <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <span className="sr-only">Horário de atendimento: </span>
              {store.businessHours}
            </span>
          </li>
        ) : null}
        {store.instagram ? (
          <li className="flex min-w-0 items-start gap-3">
            <AtSign aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            <a
              href={`https://www.instagram.com/${store.instagram}/`}
              target="_blank"
              rel="noreferrer"
              className="min-w-0 underline-offset-4 [overflow-wrap:anywhere] hover:underline"
            >
              <span className="sr-only">Instagram: </span>
              {store.instagram}
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
          </li>
        ) : null}
      </ul>
      {street ? (
        <Button variant="outline" className="mt-6" asChild>
          <a href={mapsLink(store)} target="_blank" rel="noreferrer">
            <MapPin />
            Ver no mapa
            <span className="sr-only"> (abre em nova aba)</span>
          </a>
        </Button>
      ) : null}
    </section>
  );
}
