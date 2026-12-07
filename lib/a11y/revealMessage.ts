import { prefersReducedMotion } from "@/lib/useMediaQuery";

/**
 * For a short message that has just replaced what the person was using (a card form giving
 * way to "Payment received"): moves focus to it, so screen readers read it out, and scrolls
 * it into view, because the page may have shrunk and left it off-screen. Give the element
 * tabIndex={-1}. Scrolls without animation for anyone who asked for reduced motion.
 */
export function revealMessage(element: HTMLElement | null, block: ScrollLogicalPosition = "center"): void {
  if (!element) return;
  element.focus({ preventScroll: true });
  element.scrollIntoView?.({ block, behavior: prefersReducedMotion() ? "instant" : "smooth" });
}
