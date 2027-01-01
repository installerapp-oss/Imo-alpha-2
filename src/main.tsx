import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';
import { initCapacitorNative } from './lib/native';

const HeadlessBroadcasterApp = lazy(() =>
  import('./components/HeadlessBroadcasterApp').then((m) => ({
    default: m.HeadlessBroadcasterApp,
  }))
);

const AdminCallConsole = lazy(() =>
  import('./components/AdminCallConsole').then((m) => ({
    default: m.AdminCallConsole,
  }))
);

const searchParams =
  typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
const isHeadlessBroadcaster = searchParams?.get('headlessBroadcaster') === '1';
const isAdminCallRoute = searchParams?.get('admin-call') === '1';

if (!isHeadlessBroadcaster) {
  initCapacitorNative();
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    {isHeadlessBroadcaster ? (
      <Suspense fallback={null}>
        <HeadlessBroadcasterApp />
      </Suspense>
    ) : isAdminCallRoute ? (
      <Suspense
        fallback={
          <div className="h-screen w-screen bg-[#060B14] flex items-center justify-center text-white text-sm">
            Loading...
          </div>
        }
      >
        <AdminCallConsole />
      </Suspense>
    ) : (
      <App />
    )}
  </ErrorBoundary>
);
