"use client";

import { Input } from "@/components/ui/input";
import { money } from "@/lib/format";

/**
 * A máscara monta o valor a partir dos dígitos, como numa calculadora: cada dígito novo
 * entra no fim. Por isso o cursor fica sempre no fim, senão o dígito digitado no meio
 * troca de lugar quando a máscara reformata o valor.
 */
function caretToEnd(input: HTMLInputElement) {
  const end = input.value.length;

  if (input.selectionStart === input.selectionEnd && input.selectionStart !== end) {
    input.setSelectionRange(end, end);
  }
}

const MAX_PRODUCT_CENTS = 999_999_999;

export function CurrencyInput({
  id,
  value,
  onChange,
  invalid,
  optional = false,
  maxCents = MAX_PRODUCT_CENTS,
}: {
  id: string;
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  invalid?: boolean;
  optional?: boolean;
  maxCents?: number;
}) {
  return (
    <Input
      id={id}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      className="mt-2"
      value={value == null ? "" : money(value)}
      placeholder={optional ? "Sem desconto" : undefined}
      onSelect={(event) => caretToEnd(event.currentTarget)}
      onChange={(event) => {
        const input = event.currentTarget;
        const digits = input.value.replace(/\D/g, "");

        onChange(optional && !digits ? null : Math.min(Number(digits), maxCents));
        requestAnimationFrame(() => caretToEnd(input));
      }}
      aria-invalid={invalid}
    />
  );
}
