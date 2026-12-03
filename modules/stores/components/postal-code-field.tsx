"use client";
import { Loader2, Search } from "lucide-react";
import { type Ref, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/client/http";
import type { PostalAddressDTO } from "../contracts";
import { formatPostalCode } from "../profile";

export function PostalCodeField({
  id,
  value,
  onChange,
  onFound,
  ref,
  error,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onFound: (address: PostalAddressDTO) => void;
  ref?: Ref<HTMLInputElement>;
  error?: string | undefined;
}) {
  const latest = useRef("");
  const [loading, setLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const digits = value.replace(/\D/g, "");
  const message = error ?? lookupError;

  async function lookup(postalCode: string) {
    latest.current = postalCode;
    setLookupError("");
    setLoading(true);

    try {
      const address = await api<PostalAddressDTO>(`/api/admin/cep/${postalCode}`);

      if (latest.current === postalCode) onFound(address);
    } catch (cause) {
      if (latest.current === postalCode)
        setLookupError(cause instanceof Error ? cause.message : "Não foi possível buscar o CEP.");
    } finally {
      if (latest.current === postalCode) setLoading(false);
    }
  }

  function change(next: string) {
    const formatted = formatPostalCode(next);
    const nextDigits = formatted.replace(/\D/g, "");

    onChange(formatted);

    if (nextDigits === digits) return;

    if (nextDigits.length === 8) {
      void lookup(nextDigits);

      return;
    }

    latest.current = "";
    setLoading(false);
    setLookupError("");
  }

  return (
    <div className="min-w-0">
      <Label htmlFor={id}>CEP</Label>
      <div className="mt-2 flex gap-2">
        <Input
          id={id}
          ref={ref}
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="00000-000"
          value={value}
          onChange={(event) => change(event.target.value)}
          aria-invalid={Boolean(message)}
          aria-describedby={`${id}-help`}
        />
        <Button
          type="button"
          variant="outline"
          disabled={digits.length !== 8 || loading}
          onClick={() => void lookup(digits)}
        >
          {loading ? <Loader2 className="animate-spin" /> : <Search />}
          Buscar
          <span className="sr-only"> endereço pelo CEP</span>
        </Button>
      </div>
      <p
        id={`${id}-help`}
        aria-live="polite"
        className={message ? "field-error" : "mt-2 text-xs text-muted-foreground"}
      >
        {message || (loading ? "Buscando o endereço…" : "Preenchemos o endereço para você.")}
      </p>
    </div>
  );
}
