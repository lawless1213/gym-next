// Pure helpers for number inputs that keep the raw text while typing (SetInput).
// Mobile keyboards and locales differ: "62,5" (comma) and an unfinished "62." must not be lost.

export type NumberInputKind = "decimal" | "integer";

const MAX_DECIMALS = 2;

/** Keeps only what the field may contain while typing: digits and, for decimals, one separator (`,` or `.`). */
export function sanitizeNumberText(text: string, kind: NumberInputKind): string {
  if (kind === "integer") return text.replace(/\D/g, "");

  let seenSeparator = false;
  let result = "";
  for (const char of text) {
    if (char >= "0" && char <= "9") {
      result += char;
    } else if ((char === "." || char === ",") && !seenSeparator) {
      seenSeparator = true;
      result += char;
    }
  }
  return result;
}

/** Text → non-negative number. Empty or unparsable text is 0; decimals are rounded to 2 places. */
export function parseNumberText(text: string, kind: NumberInputKind): number {
  const normalized = text.trim().replace(",", ".");
  const value = kind === "integer" ? parseInt(normalized, 10) : parseFloat(normalized);
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (kind === "integer") return value;
  const factor = 10 ** MAX_DECIMALS;
  return Math.round(value * factor) / factor;
}

/** Number → field text. 0 is shown as an empty field (the placeholder is visible). */
export function formatNumberText(value: number | undefined): string {
  return value ? String(value) : "";
}

/**
 * Moves to the next point of the step grid in the direction of `delta`: 60 + 2.5 → 62.5, 62.3 + 2.5 → 62.5, 62.3 − 2.5 → 60.
 * Never goes below 0.
 */
export function stepNumber(value: number, delta: number): number {
  const step = Math.abs(delta);
  if (step === 0) return value;
  const snapped =
    delta > 0 ? Math.floor(value / step + 1e-9) * step + step : Math.ceil(value / step - 1e-9) * step - step;
  return Math.max(0, Math.round(snapped * 100) / 100);
}
