import type { PublishedTourStop } from './tourTypes';

export interface MobileBarVisibilityContext {
  pathname: string;
  keyboardOpen: boolean;
}

export interface MobileBarStopContext {
  current: PublishedTourStop;
  prev: PublishedTourStop | null;
  next: PublishedTourStop | null;
}

/**
 * Hides the mobile bottom navigation bar on `/give` flows or while an input keyboard is open.
 */
export function shouldHideMobileBar(context: MobileBarVisibilityContext): boolean {
  const normalizedPath = context.pathname.trim().toLowerCase();
  if (
    normalizedPath === '/give' ||
    normalizedPath.startsWith('/give/') ||
    normalizedPath.startsWith('/admin')
  ) {
    return true;
  }
  return Boolean(context.keyboardOpen);
}

/**
 * Detects whether an active DOM element is likely summoning an on-screen text keyboard.
 */
export function isTextInputElement(element: Element | null): boolean {
  if (!element) {
    return false;
  }
  const tagName = element.tagName.toUpperCase();
  if (tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true;
  }
  if (tagName === 'INPUT') {
    const inputType =
      element.getAttribute('type')?.trim().toLowerCase() || 'text';
    return !['button', 'checkbox', 'radio', 'submit', 'reset', 'file'].includes(
      inputType,
    );
  }
  return element.getAttribute('contenteditable') === 'true';
}

/**
 * Resolves current, previous, and next stop metadata for the mobile bottom bar.
 */
export function resolveMobileBarStop(
  stops: readonly PublishedTourStop[],
  activeSlug?: string,
): MobileBarStopContext | null {
  if (stops.length === 0) {
    return null;
  }

  const index = activeSlug
    ? stops.findIndex((stop) => stop.slug === activeSlug)
    : 0;
  const resolvedIndex = index >= 0 ? index : 0;
  const current = stops[resolvedIndex];
  if (!current) {
    return null;
  }

  return {
    current,
    prev: resolvedIndex > 0 ? (stops[resolvedIndex - 1] ?? null) : null,
    next:
      resolvedIndex < stops.length - 1
        ? (stops[resolvedIndex + 1] ?? null)
        : null,
  };
}
