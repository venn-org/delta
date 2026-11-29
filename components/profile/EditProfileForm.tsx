"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/Button";
import { QuickReplyChips } from "@/components/QuickReplyChips";
import { GENDER_LABELS, GENDERS } from "@/lib/gender";
import type { EditableProfile, UpdateProfileResult } from "@/server/profile";

type Field = keyof EditableProfile;

/**
 * The identity fields on /profile/edit. Errors come back per field from the
 * server's validation, which is the one that counts; the input attributes
 * here only make the keyboard right.
 */
export function EditProfileForm({
  initial,
  action,
}: {
  initial: EditableProfile;
  action: (input: Record<Field, string>) => Promise<UpdateProfileResult>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  function submit(form: FormData) {
    const input = {
      displayName: String(form.get("displayName") ?? ""),
      age: String(form.get("age") ?? ""),
      gender: String(form.get("gender") ?? ""),
      occupation: String(form.get("occupation") ?? ""),
      employer: String(form.get("employer") ?? ""),
      idealSunday: String(form.get("idealSunday") ?? ""),
    };
    setErrors({});
    setFormError(null);
    startTransition(async () => {
      const result = await action(input);
      if (result.ok) {
        router.push("/profile");
        return;
      }
      setErrors(result.errors);
      setFormError(result.error ?? null);
    });
  }

  return (
    <form action={submit} className="flex flex-col gap-4">
      <TextField
        name="displayName"
        label="Name"
        hint="What your matches see."
        defaultValue={initial.displayName}
        error={errors.displayName}
        autoComplete="given-name"
        required
      />
      <AgeStepper initial={initial.age} error={errors.age} />
      <GenderPicker initial={initial.gender} error={errors.gender} />
      <TextField
        name="occupation"
        label="What you do"
        placeholder="SDE intern"
        defaultValue={initial.occupation ?? ""}
        error={errors.occupation}
      />
      <TextField
        name="employer"
        label="Where"
        placeholder="TCS"
        defaultValue={initial.employer ?? ""}
        error={errors.employer}
        autoComplete="organization"
      />
      <TextField
        name="idealSunday"
        label="Your ideal Sunday"
        placeholder="Brunch, then a long walk by the lake"
        defaultValue={initial.idealSunday ?? ""}
        error={errors.idealSunday}
        multiline
      />

      {formError && (
        <p role="alert" className="text-[14px] text-danger">
          {formError}
        </p>
      )}

      <Button type="submit" block disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}

const AGE_MIN = 18;
const AGE_MAX = 99;
/** Where the stepper starts when no age is set: a typical first-flat age. */
const AGE_START = 22;

const stepButton =
  "flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-full border-[1.5px] border-mist bg-white text-[22px] leading-none font-semibold text-ink " +
  "transition-[transform,opacity] duration-150 hover:-translate-y-px active:scale-[0.96] disabled:pointer-events-none disabled:opacity-40";

/**
 * Age as a − / + stepper. The number in the middle is also a plain number
 * input, so someone can type 31 instead of tapping thirteen times. The server
 * re-validates 18–99; the clamp here only keeps the buttons honest.
 */
function AgeStepper({ initial, error }: { initial: number | null; error?: string }) {
  const [age, setAge] = useState<string>(initial?.toString() ?? "");
  const n = age === "" ? null : Number(age);

  const step = (delta: number) => {
    const base = n == null || Number.isNaN(n) ? AGE_START - delta : n;
    setAge(String(Math.min(AGE_MAX, Math.max(AGE_MIN, base + delta))));
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="field-age" className="font-mono text-[11px] tracking-[0.12em] text-slate uppercase">
        Age
      </label>
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Decrease age"
          className={stepButton}
          disabled={n != null && n <= AGE_MIN}
          onClick={() => step(-1)}
        >
          −
        </button>
        <input
          id="field-age"
          name="age"
          type="number"
          inputMode="numeric"
          min={AGE_MIN}
          max={AGE_MAX}
          placeholder="—"
          value={age}
          onChange={(e) => setAge(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? "field-age-error" : undefined}
          className={
            "min-h-11 w-20 [appearance:textfield] rounded-field border-[1.5px] bg-white px-2 py-2 text-center font-display text-[22px] font-bold text-ink outline-none focus:border-blue [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none " +
            (error ? "border-danger" : "border-mist")
          }
        />
        <button
          type="button"
          aria-label="Increase age"
          className={stepButton}
          disabled={n != null && n >= AGE_MAX}
          onClick={() => step(1)}
        >
          +
        </button>
      </div>
      {error && (
        <p id="field-age-error" className="text-[13px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const GENDER_OPTIONS = GENDERS.map((value) => ({ value, label: GENDER_LABELS[value] }));

/** One-of-four pills; tapping the selected one again clears it. */
function GenderPicker({ initial, error }: { initial: string | null; error?: string }) {
  const [gender, setGender] = useState<string>(initial ?? "");
  return (
    <div className="flex flex-col gap-1.5">
      <span id="field-gender-label" className="font-mono text-[11px] tracking-[0.12em] text-slate uppercase">
        Gender
      </span>
      <input type="hidden" name="gender" value={gender} />
      <QuickReplyChips
        options={GENDER_OPTIONS}
        selected={gender}
        onSelect={(value) => setGender((current) => (current === value ? "" : value))}
      />
      {error && <p className="text-[13px] text-danger">{error}</p>}
    </div>
  );
}

function TextField({
  name,
  label,
  hint,
  error,
  multiline = false,
  ...props
}: {
  name: Field;
  label: string;
  hint?: string;
  error?: string;
  multiline?: boolean;
  defaultValue: string;
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
  inputMode?: "numeric";
}) {
  const id = `field-${name}`;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const classes =
    "w-full rounded-field border-[1.5px] bg-white px-4 py-3 text-[15px] text-ink outline-none placeholder:text-slate/60 focus:border-blue " +
    (error ? "border-danger" : "border-mist");

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-mono text-[11px] tracking-[0.12em] text-slate uppercase">
        {label}
      </label>
      {multiline ? (
        <textarea
          id={id}
          name={name}
          rows={3}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          className={`${classes} resize-none`}
          {...props}
        />
      ) : (
        <input
          id={id}
          name={name}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          className={`${classes} min-h-11`}
          {...props}
        />
      )}
      {error ? (
        <p id={`${id}-error`} className="text-[13px] text-danger">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-[13px] text-slate">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
