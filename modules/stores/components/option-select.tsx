"use client";
import type { Ref } from "react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function OptionSelect<T extends string>({
  id,
  label,
  placeholder,
  options,
  value,
  onChange,
  ref,
  error,
}: {
  id: string;
  label: string;
  placeholder: string;
  options: Record<T, string>;
  value: T | null | undefined;
  onChange: (value: T) => void;
  ref?: Ref<HTMLButtonElement>;
  error?: string | undefined;
}) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value ?? ""} onValueChange={(next) => onChange(next as T)}>
        <SelectTrigger
          id={id}
          ref={ref}
          className="mt-2 w-full"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent position="popper">
          {(Object.entries(options) as [T, string][]).map(([key, text]) => (
            <SelectItem key={key} value={key}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error ? (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
