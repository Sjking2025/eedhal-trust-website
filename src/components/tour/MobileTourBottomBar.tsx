'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  isTextInputElement,
  resolveMobileBarStop,
  shouldHideMobileBar,
} from '@/tour/mobileBarState';
import { saveTourResumeState } from '@/tour/tourResumeStorage';
import type { PublishedTourStop } from '@/tour/tourTypes';

export interface MobileTourBottomBarProps {
  stops: readonly PublishedTourStop[];
  /** Fixed active stop when rendered inside `/visit/{stop}`. */
  activeSlug?: string;
  /** True on `/` so Previous/Next anchor smoothly between storyboard scenes. */
  isHomepage?: boolean;
}

/**
 * Sticky mobile bottom navigation bar displaying Previous, current stop name, Next,
 * and Give at >= 44x44px tap targets. Auto-hides on `/give` or when an input keyboard opens,
 * and persists the active stop locally for 30-day return resume.
 */
export function MobileTourBottomBar({
  stops,
  activeSlug,
  isHomepage = true,
}: MobileTourBottomBarProps) {
  const pathname = usePathname() ?? '/';
  const [observedSlug, setObservedSlug] = useState<string | undefined>(
    activeSlug ?? stops[0]?.slug,
  );
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const effectiveSlug = activeSlug ?? observedSlug;
  const stopContext = resolveMobileBarStop(stops, effectiveSlug);

  useEffect(() => {
    if (activeSlug || !isHomepage || typeof IntersectionObserver !== 'function') {
      return;
    }

    const sections = Array.from(
      document.querySelectorAll<HTMLElement>('[data-scene-stage][data-stop-slug]'),
    );
    if (sections.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const slug = visible?.target.getAttribute('data-stop-slug');
        if (slug) {
          setObservedSlug(slug);
        }
      },
      { threshold: [0.35, 0.6] },
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [activeSlug, isHomepage]);

  useEffect(() => {
    if (!stopContext) {
      return;
    }
    saveTourResumeState(stopContext.current);
  }, [stopContext]);

  useEffect(() => {
    const syncKeyboardState = () => {
      const inputFocused = isTextInputElement(document.activeElement);
      const vv = window.visualViewport;
      const viewportShrunk = vv ? vv.height < window.innerHeight * 0.75 : false;
      setKeyboardOpen(inputFocused || viewportShrunk);
    };

    const handleFocusOut = () => {
      window.setTimeout(syncKeyboardState, 40);
    };

    syncKeyboardState();
    document.addEventListener('focusin', syncKeyboardState);
    document.addEventListener('focusout', handleFocusOut);
    window.visualViewport?.addEventListener('resize', syncKeyboardState);

    return () => {
      document.removeEventListener('focusin', syncKeyboardState);
      document.removeEventListener('focusout', handleFocusOut);
      window.visualViewport?.removeEventListener('resize', syncKeyboardState);
    };
  }, []);

  if (!stopContext || shouldHideMobileBar({ pathname, keyboardOpen })) {
    return null;
  }

  const { current, prev, next } = stopContext;
  const prevHref = prev
    ? isHomepage
      ? `#${prev.slug}`
      : `/visit/${prev.slug}`
    : null;
  const nextHref = next
    ? isHomepage
      ? `#${next.slug}`
      : `/visit/${next.slug}`
    : null;

  return (
    <nav
      aria-label="Mobile Tour Navigation"
      className="mobile-tour-bar"
      data-active-slug={current.slug}
      data-hidden="false"
    >
      {prevHref ? (
        <Link href={prevHref} className="mobile-bar-btn" aria-label="Previous stop">
          &larr; Prev
        </Link>
      ) : (
        <span className="mobile-bar-btn mobile-bar-btn-disabled" aria-disabled="true">
          &larr; Prev
        </span>
      )}

      <div className="mobile-bar-status">
        <span className="mobile-bar-counter tabular-nums">
          Stop {current.stopNumber}/{current.totalStops}
        </span>
        <strong className="mobile-bar-title">{current.title}</strong>
      </div>

      {nextHref ? (
        <Link href={nextHref} className="mobile-bar-btn" aria-label="Next stop">
          Next &rarr;
        </Link>
      ) : (
        <span className="mobile-bar-btn mobile-bar-btn-disabled" aria-disabled="true">
          Next &rarr;
        </span>
      )}

      <Link href="/give" className="btn btn-primary mobile-bar-give">
        Give
      </Link>
    </nav>
  );
}
