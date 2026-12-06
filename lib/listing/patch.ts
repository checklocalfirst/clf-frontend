/**
 * Turns one wizard step's text inputs into its partial update (PLAN §2 and §10.2):
 * - fields with a rule (phone, email, url, instagram, facebook) are cleaned the way the API
 *   stores them, and a bad value becomes a message keyed by the field's name;
 * - a blank optional field becomes null, which tells the API to clear it (unlike
 *   `normalizeFields`, which leaves blanks out because the older forms never cleared);
 * - a blank required field gets its "what to do" message.
 * Only the keys passed in are returned, so a step can't send another step's fields.
 */
import { NORMALIZERS, type NormalizerName } from "@/lib/normalize";

export interface TextFieldRule {
  rule?: NormalizerName;
  /** Message shown when the field is left blank. Omit for optional fields. */
  requiredMessage?: string;
}

export function cleanTextFields<K extends string>(
  values: Readonly<Record<K, string>>,
  rules: Partial<Record<K, TextFieldRule>> = {}
): { patch: Record<K, string | null>; fields: Partial<Record<K, string>> } {
  const patch = {} as Record<K, string | null>;
  const fields: Partial<Record<K, string>> = {};
  for (const key of Object.keys(values) as K[]) {
    const { rule, requiredMessage } = rules[key] ?? {};
    const text = values[key].trim();
    if (text === "") {
      if (requiredMessage) fields[key] = requiredMessage;
      patch[key] = null;
      continue;
    }
    if (!rule) {
      patch[key] = text;
      continue;
    }
    const result = NORMALIZERS[rule](text);
    if (result.ok) patch[key] = result.value;
    else fields[key] = result.error;
  }
  return { patch, fields };
}

/** True when the record has at least one message, i.e. the step shouldn't be sent yet. */
export function hasProblems(fields: Partial<Record<string, string>>): fields is Record<string, string> {
  return Object.values(fields).some(Boolean);
}
