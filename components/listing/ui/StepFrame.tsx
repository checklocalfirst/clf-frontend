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

  const percent = position ? Math.round((position.index / position.total) * 100) : 0;

  return (
    <div className="flex flex-col gap-6 w-full">
      <div className="flex items-center gap-3 font-body text-[12px] text-[#596155]">
        <span className="font-semibold text-[#423926]">{phase}</span>
        {position && (
          <>
            <div
              role="progressbar"
              aria-label={`${phase} progress`}
              aria-valuemin={0}
              aria-valuemax={position.total}
              aria-valuenow={position.index}
              aria-valuetext={`Step ${position.index} of ${position.total}`}
              className="flex-1 h-[6px] rounded-full bg-[#e8ebe6] overflow-hidden"
            >
              <div className="h-full bg-[#2c4a34] rounded-full transition-[width] duration-300" style={{ width: `${percent}%` }} />
            </div>
            <span className="whitespace-nowrap">
              {position.index} of {position.total}
            </span>
          </>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="font-display font-bold text-[24px] md:text-[28px] leading-tight text-[#423926] outline-none"
        >
          {title}
        </h1>
        {subtitle && <p className="font-body text-[14px] leading-[1.6] text-[#596155]">{subtitle}</p>}
      </div>

      {children}
    </div>
  );
}
