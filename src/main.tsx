import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// After an update, a page opened before it asks for tool files that no longer exist.
// Reload once to get the new version, instead of leaving a blank page.
window.addEventListener('vite:preloadError', (event) => {
  try {
    const last = Number(sessionStorage.getItem('vectortrim-reloaded'));
    if (Date.now() - last < 30_000) return;
    sessionStorage.setItem('vectortrim-reloaded', String(Date.now()));
  } catch {
    return; // Storage blocked: without it a reload could repeat forever
  }
  event.preventDefault();
  location.reload();
});

createRoot(document.getElementById('root')!).render(<App />);
