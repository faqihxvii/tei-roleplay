import type { ReactNode } from 'react';

/**
 * One phone screen: a title, its content, and the action docked at the bottom within the thumb's
 * reach (it stays there while long content scrolls). The shell moves focus to the title when the
 * step changes, so every screen starts with one.
 */
export function Screen({ title, big = false, action, children, className = '' }: { title?: ReactNode; big?: boolean; action?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <section className={`phone-screen ${className}`}>
      <div className="phone-main">
        {title && <h1 className={`screen-title${big ? ' big' : ''}`} tabIndex={-1}>{title}</h1>}
        {children}
      </div>
      {action && <div className="phone-dock">{action}</div>}
    </section>
  );
}

/** Puts a screen reader or keyboard on the current screen's title, at the top of the page. */
export function focusTitle(root: ParentNode = document) {
  root.querySelector<HTMLElement>('.screen-title')?.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}
