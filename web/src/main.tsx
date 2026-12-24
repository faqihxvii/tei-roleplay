import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionRoot } from './motion';
import { Phone } from './Phone';
import '@fontsource-variable/geist/wght.css';
import '@fontsource-variable/gelasio/wght.css';
import '@fontsource-variable/gelasio/wght-italic.css';
import './styles/index.css';

// The host screen pulls in the QR encoder; phones never download it (GDD: phone payload ≤ 300 KB).
const Host = lazy(() => import('./Host').then(m => ({ default: m.Host })));

const isHost = location.pathname.replace(/\/+$/, '') === '/host';
// Each surface has its own base size, so one layout fits every window (styles/tokens.css).
document.documentElement.dataset.surface = isHost ? 'proyektor' : 'hp';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionRoot>
    {isHost ? (
      <Suspense fallback={<main className="flex min-h-dvh items-center justify-center">Memuat…</main>}>
        <Host />
      </Suspense>
    ) : (
      <Phone />
    )}
    </MotionRoot>
  </StrictMode>,
);
