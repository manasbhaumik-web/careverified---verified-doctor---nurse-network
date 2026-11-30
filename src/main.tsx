import {StrictMode} from 'react';
import SharedSummary from './components/SharedSummary.tsx';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import VerifyDocument from './domains/verification/VerifyDocument';
import PrivacyCentre from './components/PrivacyCentre.tsx';
import PwaManager from './components/PwaManager.tsx';
import './index.css';
import { getLocale, loadCatalog } from './locale';

// Register MediCred Clinical-Safe PWA Service Worker
if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        if (reg.waiting) {
          window.dispatchEvent(new CustomEvent('medicred-sw-update', { detail: reg.waiting }));
        }
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              window.dispatchEvent(new CustomEvent('medicred-sw-update', { detail: worker }));
            }
          });
        });
      })
      .catch(() => {
        // Non-fatal: app runs normally without service worker
      });
  });
}

// Public pages (prescription / certificate checks, pharmacy console) need no sign-in.
const shareMatch = window.location.pathname.match(/^\/share\/([^/]+)\/?$/);
const isPublicPage = /^\/(rx|cert)\/[^/]+\/?$/.test(window.location.pathname) || window.location.pathname === '/pharmacy';

// Fetch the saved language's phrases first so the page does not flash English.
const ready = Promise.race([loadCatalog(getLocale().lang), new Promise(r => setTimeout(r, 1500))]);

ready.finally(() => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {shareMatch ? <SharedSummary token={shareMatch[1]} /> : isPublicPage ? <VerifyDocument path={window.location.pathname} /> : <App />}
    <PrivacyCentre />
    <PwaManager />
  </StrictMode>,
));
