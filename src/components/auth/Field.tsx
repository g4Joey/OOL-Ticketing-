"use client";

import { useId, useState, type InputHTMLAttributes } from "react";
import { Icon } from "@/components/ui/Icon";
import { useHydrated } from "@/hooks/useHydrated";
import { inputClass, labelClass } from "@/lib/ui";

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: string;
  error?: string;
  hint?: string;
}

/** Labelled input with inline error + hint wired via aria-describedby. */
export function Field({ label, error, hint, type = "text", className = "", ...rest }: FieldProps) {
  const id = useId();
  const [reveal, setReveal] = useState(false);
  // The reveal button only works once React has hydrated; on a slow phone
  // connection it would otherwise sit on screen ignoring taps.
  const hydrated = useHydrated();
  const isPassword = type === "password";
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && reveal ? "text" : type}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          className={`${inputClass} ${isPassword ? "pr-14" : ""} ${className}`}
          {...rest}
        />
        {isPassword && hydrated && (
          <button
            type="button"
            onClick={() => setReveal((v) => !v)}
            aria-label={reveal ? "Hide password" : "Show password"}
            aria-pressed={reveal}
            className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-on-surface-variant hover:text-on-surface"
          >
            <Icon name={reveal ? "visibility_off" : "visibility"} />
          </button>
        )}
      </div>
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 flex items-center gap-1 text-sm text-error">
          <Icon name="error" size={16} /> {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-on-surface-variant">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function FormAlert({ tone = "error", children }: { tone?: "error" | "success" | "info"; children: React.ReactNode }) {
  const cls =
    tone === "error"
      ? "bg-error-container text-on-error-container"
      : tone === "success"
        ? "bg-primary-container/40 text-on-primary-fixed"
        : "bg-surface-container text-on-surface";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex gap-2 rounded-2xl px-4 py-3 text-sm ${cls}`}>
      <Icon name={tone === "error" ? "error" : tone === "success" ? "check_circle" : "info"} />
      <div>{children}</div>
    </div>
  );
}
