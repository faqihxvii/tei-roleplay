import { useEffect, useRef } from 'react';
import { focusTitle } from '../Screen';

/** A new screen inside the same step starts at the top, with focus on its title (the shell does this between steps). */
export function useTitleFocus(screen: string) {
  const seen = useRef(screen);
  useEffect(() => {
    if (seen.current === screen) return;
    seen.current = screen;
    focusTitle();
  }, [screen]);
}
