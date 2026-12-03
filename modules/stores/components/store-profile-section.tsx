"use client";
import { Controller, type UseFormReturn, useFormState } from "react-hook-form";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { PostalAddressDTO, StoreSettingsInput } from "../contracts";
import { brazilianStates } from "../profile";
import { OptionSelect } from "./option-select";
import { PostalCodeField } from "./postal-code-field";
import { TextField } from "./text-field";

type ProfileTextField =
  | "city"
  | "neighborhood"
  | "addressLine"
  | "addressNumber"
  | "addressComplement"
  | "businessHours";

export function StoreProfileSection({ form }: { form: UseFormReturn<StoreSettingsInput> }) {
  const { errors, isSubmitted } = useFormState({ control: form.control });

  function fillAddress(address: PostalAddressDTO) {
    const options = { shouldDirty: true, shouldValidate: isSubmitted };
    const current = form.getValues();
    const sameCity = current.city === address.city && current.state === address.state;
    const keepTyped = sameCity && !address.addressLine;

    if (!keepTyped) {
      if (current.addressLine !== address.addressLine) {
        form.setValue("addressNumber", "", { shouldDirty: true });
        form.setValue("addressComplement", "", { shouldDirty: true });
      }

      form.setValue("addressLine", address.addressLine, options);
      form.setValue("neighborhood", address.neighborhood, options);
    }

    form.setValue("city", address.city, options);
    form.setValue("state", address.state, options);
    form.setFocus(form.getValues("addressLine") ? "addressNumber" : "addressLine");
  }

  function textField(
    name: ProfileTextField,
    label: string,
    placeholder: string,
    maxLength: number
  ) {
    return (
      <TextField
        id={`settings-${name}`}
        label={label}
        placeholder={placeholder}
        maxLength={maxLength}
        error={errors[name]?.message}
        {...form.register(name)}
      />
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
        Comece pelo CEP e complete com o número. O endereço é opcional e ajuda seus clientes a
        chegar até você.
      </p>
      <div className="mt-5 space-y-4">
        <Controller
          control={form.control}
          name="postalCode"
          render={({ field, fieldState }) => (
            <PostalCodeField
              id="settings-postalCode"
              value={field.value}
              onChange={field.onChange}
              onFound={fillAddress}
              ref={field.ref}
              error={fieldState.error?.message}
            />
          )}
        />
        {textField("addressLine", "Rua", "Ex.: Rua das Flores", 160)}
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("addressNumber", "Número", "Ex.: 120 ou s/n", 20)}
          {textField("addressComplement", "Complemento (opcional)", "Ex.: Loja 3", 80)}
        </div>
        {textField("neighborhood", "Bairro", "Ex.: Centro", 80)}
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
        {switchField(
          "showFullAddress",
          "Mostrar rua e número na vitrine",
          "Se você atende em casa, pode desligar: seus clientes verão só o bairro e a cidade."
        )}
        {textField(
          "businessHours",
          "Horário de atendimento (opcional)",
          "Ex.: Seg. a sex., das 9h às 18h",
          160
        )}
        {switchField(
          "directoryOptIn",
          "Quero aparecer no catálogo de lojas",
          "Estamos preparando uma página para reunir as lojas da tua vitrine. Você pode mudar essa escolha quando quiser."
        )}
      </div>
    </section>
  );
}
