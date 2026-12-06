/**
 * Shared test cases for the input normalisers (PLAN §2). The backend's normaliser tests
 * use the same table, so if a rule changes, change it here and copy this file to the
 * API repo (or the other way round). `null` means "rejected".
 */
type Case = [input: string, expected: string | null];

export const NORMALIZE_CASES: Record<
  "phone" | "email" | "state" | "zip" | "url" | "instagram" | "facebook",
  Case[]
> = {
  phone: [
    ["7755550142", "7755550142"],
    ["(775) 555-0142", "7755550142"],
    ["775.555.0142", "7755550142"],
    ["+1 775 555 0142", "7755550142"],
    ["1-775-555-0142", "7755550142"],
    ["  775 555 0142  ", "7755550142"],
    ["555-0142", null],
    ["27755550142", null], // 11 digits not starting with 1
    ["775555014299", null],
    ["phone", null],
  ],
  email: [
    ["owner@example.com", "owner@example.com"],
    ["  Owner@Example.COM ", "owner@example.com"],
    ["first.last+tag@sub.example.co", "first.last+tag@sub.example.co"],
    ["owner@example", null],
    ["owner@@example.com", null],
    ["owner example@example.com", null],
    ["@example.com", null],
    ["", null],
  ],
  state: [
    ["NV", "NV"],
    ["nv", "NV"],
    [" Nevada ", "NV"],
    ["new  york", "NY"],
    ["District of Columbia", "DC"],
    ["dc", "DC"],
    ["XX", null],
    ["Nev", null],
    ["PR", null], // territories are not in the list
  ],
  zip: [
    ["89501", "89501"],
    [" 89501 ", "89501"],
    ["89501-1234", "89501"],
    ["895011234", "89501"],
    ["8950", null],
    ["89501-12", null],
    ["ABCDE", null],
  ],
  url: [
    ["example.com", "https://example.com"],
    ["  www.example.com/shop ", "https://www.example.com/shop"],
    ["http://example.com", "http://example.com"],
    ["https://example.com/path?q=1", "https://example.com/path?q=1"],
    ["ftp://example.com", null],
    ["javascript:alert(1)", null],
    ["localhost", null],
    ["not a url", null],
    ["https://example.", null],
  ],
  instagram: [
    ["@the.nest_reno", "https://www.instagram.com/the.nest_reno"],
    ["thenestreno", "https://www.instagram.com/thenestreno"],
    ["https://www.instagram.com/thenestreno/", "https://www.instagram.com/thenestreno"],
    ["instagram.com/thenestreno?hl=en", "https://www.instagram.com/thenestreno"],
    ["https://facebook.com/thenestreno", null],
    ["has spaces", null],
    ["@", null],
  ],
  facebook: [
    ["@thenestreno", "https://www.facebook.com/thenestreno"],
    ["thenestreno", "https://www.facebook.com/thenestreno"],
    ["https://www.facebook.com/thenestreno/", "https://www.facebook.com/thenestreno"],
    ["facebook.com/profile.php?id=1234", "https://www.facebook.com/profile.php?id=1234"],
    ["https://m.facebook.com/pages/The-Nest/123", "https://www.facebook.com/pages/The-Nest/123"],
    ["https://instagram.com/thenestreno", null],
    ["https://www.facebook.com/", null],
    ["has spaces", null],
  ],
};
