"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * One screen of a step-by-step setup (signup's "Join" and the "Build your listing" wizard):
 * progress, a heading, an optional line under it, then the step's content.
 *
 * Focus moves to the heading when the step changes, so keyboard and screen-reader users
 * start at the top of the new screen instead of on a button that no longer exists.
 */
export default function StepFrame({
  phase,
  position,
  title,
  subtitle,
  stepKey,
  children,
}: {
  /** "Join" or "Build your listing". */
  phase: string;
  /** "2 of 6". Omit for screens outside the numbered flow. */
  position?: { index: number; total: number } | null;
  title: string;
  subtitle?: ReactNode;
  /** Changes when the step does; moves focus to the heading. */
  stepKey: string;
  children: ReactNode;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    // Not on first load: the page itself just opened, and stealing focus there is jarring.
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    // A new step is a new screen: start at the top (the URL may not change, so the
    // route-change scroll in ScrollToTop doesn't run), then put focus on its heading.
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, [stepKey]);

  return (
    <div className="flex flex-col gap-8 w-full">
      <div className="flex flex-col gap-3 font-body text-[12px] text-[#596155]">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-semibold text-[#2c4a34]">{phase}</span>
          {position && (
            <span className="whitespace-nowrap">
              Step {position.index} of {position.total}
            </span>
          )}
        </div>
        {position && (
            <div
              role="progressbar"
              aria-label={`${phase} progress`}
              aria-valuemin={0}
              aria-valuemax={position.total}
              aria-valuenow={position.index}
              aria-valuetext={`Step ${position.index} of ${position.total}`}
              className="flex gap-[6px]"
            >
              {Array.from({ length: position.total }, (_, i) => (
                <span key={i} className={`h-[8px] flex-1 rounded-full ${i < position.index ? "bg-[#2c4a34]" : "bg-[#e3e7e0]"}`} />
              ))}
            </div>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="font-display font-bold text-[28px] md:text-[36px] leading-[1.15] text-[#423926] outline-none"
        >
          {title}
        </h1>
        {subtitle && <p className="font-body text-balance text-[18px] leading-[1.55] text-[#596155]">{subtitle}</p>}
      </div>

      {children}
    </div>
  );
}
