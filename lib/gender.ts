/**
 * profiles.gender values, matching the column's check constraint
 * (migration 0017), with their display labels. Shared by the server's
 * validation and the edit form, so the two cannot list different options.
 */
export const GENDER_LABELS = {
  woman: "Woman",
  man: "Man",
  non_binary: "Non-binary",
  prefer_not_to_say: "Prefer not to say",
} as const;

export type Gender = keyof typeof GENDER_LABELS;

export const GENDERS = Object.keys(GENDER_LABELS) as Gender[];

export const isGender = (value: unknown): value is Gender =>
  typeof value === "string" && value in GENDER_LABELS;
