'use client';

import { useEffect, useRef, useState } from 'react';

export interface CountUpStatProps {
  target: number;
  suffix?: string;
  label: string;
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Displays verifiable trust impact numbers with tabular numerals.
 * Animates once when the stat enters the viewport under no-reduced-motion;
 * renders the full verified figure immediately on SSR and reduced-motion.
 */
export function CountUpStat({ target, suffix = '', label }: CountUpStatProps) {
  const [displayValue, setDisplayValue] = useState(target);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || hasAnimatedRef.current) {
      return;
    }

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia(REDUCED_MOTION_QUERY).matches;
    if (reducedMotion || typeof IntersectionObserver !== 'function') {
      return;
    }

    let frameId = 0;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry || !entry.isIntersecting || hasAnimatedRef.current) {
          return;
        }
        hasAnimatedRef.current = true;
        observer.disconnect();

        const durationMs = 700;
        const start = performance.now();

        const tick = (now: number) => {
          const elapsed = now - start;
          const progress = Math.min(1, elapsed / durationMs);
          const eased = 1 - Math.pow(1 - progress, 3);
          setDisplayValue(Math.max(1, Math.round(target * eased)));

          if (progress < 1) {
            frameId = window.requestAnimationFrame(tick);
          } else {
            setDisplayValue(target);
          }
        };

        frameId = window.requestAnimationFrame(tick);
      },
      { threshold: 0.35 },
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      if (frameId !== 0) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [target]);

  return (
    <div ref={rootRef} className="impact-stat-tile">
      <strong className="impact-stat-value tabular-nums">
        {displayValue.toLocaleString('en-IN')}
        {suffix}
      </strong>
      <span className="impact-stat-label">{label}</span>
    </div>
  );
}
