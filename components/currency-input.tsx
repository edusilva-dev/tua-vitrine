"use client";

import { Input } from "@/components/ui/input";
import { money } from "@/lib/format";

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
      onChange={(event) => {
        const digits = event.target.value.replace(/\D/g, "");

        onChange(optional && !digits ? null : Math.min(Number(digits), maxCents));
      }}
      aria-invalid={invalid}
    />
  );
}
