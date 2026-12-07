import { describe, expect, it } from "vitest";
import {
  NORMALIZERS,
  emptyToNull,
  formatPhone,
  normalizeFields,
  normalizePhoneForDisplay,
  type NormalizerName,
} from "./normalize";
import { NORMALIZE_CASES } from "./normalize.cases";

describe.each(Object.keys(NORMALIZE_CASES) as NormalizerName[])("%s", (rule) => {
  it.each(NORMALIZE_CASES[rule])("%j → %j", (input, expected) => {
    const result = NORMALIZERS[rule](input);
    if (expected === null) {
      expect(result.ok).toBe(false);
      // Every rejection tells the person what to do, in a sentence.
      if (!result.ok) expect(result.error).toMatch(/^[A-Z].*\.$/);
    } else {
      expect(result).toEqual({ ok: true, value: expected });
    }
  });
});

describe("phone display", () => {
  it("formats 10 digits as (775) 555-0142", () => {
    expect(formatPhone("7755550142")).toBe("(775) 555-0142");
    expect(normalizePhoneForDisplay("+1 775.555.0142")).toEqual({ ok: true, value: "(775) 555-0142" });
  });

  it("leaves anything that isn't a phone number alone", () => {
    expect(formatPhone("call us")).toBe("call us");
  });
});

describe("emptyToNull", () => {
  it("turns blank optional values into null and trims the rest", () => {
    expect(emptyToNull("")).toBeNull();
    expect(emptyToNull("   ")).toBeNull();
    expect(emptyToNull(undefined)).toBeNull();
    expect(emptyToNull(" Reno ")).toBe("Reno");
  });
});

describe("normalizeFields", () => {
  it("sends a blank clearable field as \"\" so the API clears it", () => {
    const { values, fields } = normalizeFields(
      { phone: "  ", first_name: "Sam" },
      { phone: { rule: "phone", optional: true, clearWhenBlank: true } }
    );
    expect(values).toEqual({ phone: "", first_name: "Sam" });
    expect(fields).toEqual({});
  });

  it("cleans the listed fields and passes the rest through", () => {
    const { values, fields } = normalizeFields(
      { name: " The Nest ", phone: "(775) 555-0142", state: "nevada", zip: "89501-1234" },
      { phone: "phone", state: "state", zip: "zip" }
    );
    expect(fields).toEqual({});
    expect(values).toEqual({ name: " The Nest ", phone: "7755550142", state: "NV", zip: "89501" });
  });

  it("reports a message per bad field, keyed like the API's fields", () => {
    const { fields } = normalizeFields({ phone: "555", email: "nope" }, { phone: "phone", email: "email" });
    expect(Object.keys(fields)).toEqual(["phone", "email"]);
  });

  it("drops blank optional fields instead of sending an empty string", () => {
    const { values, fields } = normalizeFields(
      { firstname: "Tess", phone: "  " },
      { phone: { rule: "phone", optional: true } }
    );
    expect(fields).toEqual({});
    expect(values).toEqual({ firstname: "Tess" });
  });

  it("leaves a blank required field for the API to report", () => {
    const { values, fields } = normalizeFields({ phone: "" }, { phone: "phone" });
    expect(fields).toEqual({});
    expect(values).toEqual({ phone: "" });
  });
});
