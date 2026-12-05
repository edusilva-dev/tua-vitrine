import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { Guide } from "../guides";

export function GuideLinks({ guides, className }: { guides: Guide[]; className?: string }) {
  return (
    <ul className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-6", className)}>
      {guides.map((guide, index) => (
        <li
          key={guide.path}
          className={cn(
            guides.length === 5 && index >= 3 ? "lg:col-span-3" : "lg:col-span-2",
            guides.length === 4 && "lg:col-span-3"
          )}
        >
          <Link
            href={guide.path}
            className="group flex h-full items-start justify-between gap-4 rounded-2xl border border-foreground/8 bg-brand-card-soft p-6 transition-colors hover:border-brand-sage focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <span>
              <span className="block font-heading text-lg font-semibold">{guide.linkLabel}</span>
              <span className="mt-2 block text-sm leading-6 text-brand-copy-muted">
                {guide.linkDescription}
              </span>
            </span>
            <ArrowRight aria-hidden="true" className="mt-1 size-5 shrink-0 text-brand-ink-green" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
