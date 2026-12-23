'use client';

import { useEffect, useState } from 'react';

export interface SceneMotionControllerProps {
  totalScenes: number;
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Single passive scroll choreography driver controlling:
 * 1) top scroll progress hairline (`0..100%`),
 * 2) `[data-site-header]` transparent -> translucent frosted transition on scroll, and
 * 3) `--scene-p` (`0..1`) normalized viewport progress per `[data-scene-stage]` section.
 */
export function SceneMotionController({
  totalScenes,
}: SceneMotionControllerProps) {
  const [progressPct, setProgressPct] = useState(0);

  useEffect(() => {
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia(REDUCED_MOTION_QUERY).matches;

    let rafId = 0;

    const applyScrollFrame = () => {
      rafId = 0;
      const doc = document.documentElement;
      const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100));
      setProgressPct(Math.round(pct));

      const headerEl = document.querySelector<HTMLElement>('[data-site-header]');
      if (headerEl) {
        headerEl.dataset.scrolled = window.scrollY > 40 ? 'true' : 'false';
      }

      const stages = document.querySelectorAll<HTMLElement>('[data-scene-stage]');
      const viewportHeight = Math.max(1, window.innerHeight);

      stages.forEach((stage) => {
        if (reducedMotion) {
          stage.style.setProperty('--scene-p', '0.5');
          stage.dataset.inView = 'true';
          return;
        }

        const rect = stage.getBoundingClientRect();
        const rawProgress =
          (viewportHeight - rect.top) / (rect.height + viewportHeight);
        const clamped = Math.min(1, Math.max(0, rawProgress));
        stage.style.setProperty('--scene-p', clamped.toFixed(3));
        stage.dataset.inView =
          rect.top < viewportHeight * 0.92 && rect.bottom > viewportHeight * 0.08
            ? 'true'
            : 'false';
      });
    };

    const onScroll = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(applyScrollFrame);
      }
    };

    applyScrollFrame();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const currentChapter = Math.min(
    totalScenes,
    Math.max(1, Math.ceil((Math.max(1, progressPct) / 100) * totalScenes)),
  );

  return (
    <div
      className="storyboard-progress-bar"
      role="region"
      aria-label="Story scroll progress"
      data-progress-pct={String(progressPct)}
    >
      <div
        className="storyboard-progress-fill"
        style={{ transform: `scaleX(${progressPct / 100})` }}
      />
      <span className="storyboard-progress-caption tabular-nums">
        {String(currentChapter).padStart(2, '0')} /{' '}
        {String(totalScenes).padStart(2, '0')}
      </span>
    </div>
  );
}
