import { useEffect, useState } from 'react';

const ARM_MS = 700;

/**
 * A button that appears right under a thumb waits a moment before it counts, so the second half of a
 * double tap on the previous screen never presses it. `disarm` starts the wait again.
 */
export function useArmed(): [armed: boolean, disarm: () => void] {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (armed) return;
    const id = setTimeout(() => setArmed(true), ARM_MS);
    return () => clearTimeout(id);
  }, [armed]);
  return [armed, () => setArmed(false)];
}
