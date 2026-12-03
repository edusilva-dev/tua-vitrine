"use client";
import { Controller, type UseFormReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { StoreSettingsInput } from "../contracts";
import { brazilianStates, storeSegments } from "../profile";
import { OptionSelect } from "./option-select";

type TextField = "city" | "neighborhood" | "addressLine" | "businessHours" | "instagram";

export function StoreProfileSection({ form }: { form: UseFormReturn<StoreSettingsInput> }) {
  const errors = form.formState.errors;

  function textField(name: TextField, label: string, placeholder: string, maxLength: number) {
    const id = `settings-${name}`;
    const error = errors[name]?.message;

    return (
      <div className="min-w-0">
        <Label htmlFor={id}>{label}</Label>
        <Input
          id={id}
          className="mt-2"
          placeholder={placeholder}
          maxLength={maxLength}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...form.register(name)}
        />
        {error ? (
          <p id={`${id}-error`} className="field-error">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  function switchField(
    name: "showFullAddress" | "directoryOptIn",
    label: string,
    description: string
  ) {
    const id = `settings-${name}`;

    return (
      <div className="flex items-start justify-between gap-4 rounded-xl border bg-background p-4">
        <div className="min-w-0">
          <Label htmlFor={id}>{label}</Label>
          <p id={`${id}-help`} className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
        <Controller
          control={form.control}
          name={name}
          render={({ field }) => (
            <Switch
              id={id}
              ref={field.ref}
              checked={field.value}
              onCheckedChange={field.onChange}
              aria-describedby={`${id}-help`}
            />
          )}
        />
      </div>
    );
  }

  return (
    <section className="rounded-xl border bg-card p-6">
      <h2 className="font-semibold">Onde encontrar sua loja</h2>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        Ajude seus clientes a conhecer a loja de perto. Cidade, estado, bairro, horário e Instagram
        aparecem na sua vitrine.
      </p>
      <div className="mt-5 space-y-4">
        <Controller
          control={form.control}
          name="segment"
          render={({ field, fieldState }) => (
            <OptionSelect
              id="settings-segment"
              label="O que sua loja vende"
              placeholder="Escolha uma opção"
              options={storeSegments}
              value={field.value}
              onChange={field.onChange}
              ref={field.ref}
              error={fieldState.error?.message}
            />
          )}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("city", "Cidade", "Ex.: Campinas", 80)}
          <Controller
            control={form.control}
            name="state"
            render={({ field, fieldState }) => (
              <OptionSelect
                id="settings-state"
                label="Estado"
                placeholder="Escolha o estado"
                options={brazilianStates}
                value={field.value}
                onChange={field.onChange}
                ref={field.ref}
                error={fieldState.error?.message}
              />
            )}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("neighborhood", "Bairro (opcional)", "Ex.: Centro", 80)}
          {textField("addressLine", "Rua e número (opcional)", "Ex.: Rua das Flores, 120", 160)}
        </div>
        {switchField(
          "showFullAddress",
          "Mostrar rua e número na vitrine",
          "Se você atende em casa, deixe desligado: seus clientes verão só o bairro e a cidade."
        )}
        {textField(
          "businessHours",
          "Horário de atendimento (opcional)",
          "Ex.: Seg. a sex., das 9h às 18h",
          160
        )}
        {textField("instagram", "Instagram (opcional)", "@sualoja", 120)}
        {switchField(
          "directoryOptIn",
          "Quero aparecer no catálogo de lojas",
          "Estamos preparando uma página para reunir as lojas da tua vitrine. Você pode mudar essa escolha quando quiser."
        )}
      </div>
    </section>
  );
}
