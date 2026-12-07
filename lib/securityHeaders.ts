/**
 * HTTP headers sent with every page and file (next.config.ts `headers()`).
 *
 * Deliberately not a full Content-Security-Policy yet: Stripe.js and Next's own inline
 * scripts need careful allow-listing, and a mistake there breaks checkout. These are the
 * headers that can't break anything the site does today:
 *
 * - nosniff: browsers trust our Content-Type instead of guessing (no "image" run as script).
 * - Referrer-Policy: other sites see only our origin, never a full URL with a reset token
 *   or search in it.
 * - X-Frame-Options + frame-ancestors: no other site can put our pages in a frame and
 *   trick people into clicking (clickjacking). Frames we create ourselves are unaffected:
 *   Stripe's card form and 3-D Secure are Stripe's pages, and the admin email preview is
 *   an `<iframe sandbox srcDoc>`.
 * - Permissions-Policy: turns off device features the site never uses. Geolocation stays
 *   on for this site only ("Near me" on search). `payment` is left alone so Stripe's
 *   wallets (Apple Pay, Google Pay) keep working. Only list features Chrome recognises:
 *   it logs a console warning on every page for any other (it doesn't know `bluetooth`).
 */
export const SECURITY_HEADERS: ReadonlyArray<{ key: string; value: string }> = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(self), usb=(), serial=(), hid=(), browsing-topics=()",
  },
];
