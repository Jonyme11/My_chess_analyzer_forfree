import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// The app is cached for offline use, so a visit after a new release first shows the cached
// copy. With registerType "autoUpdate", this registers the service worker, checks for a new
// version on load, and reloads the page once the new version has taken over, so users
// get updates without having to refresh manually.
if ('serviceWorker' in navigator) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(<App />);
