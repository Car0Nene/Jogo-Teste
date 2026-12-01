import {createRoot} from 'react-dom/client';
import App from './App.tsx';
// fontes servidas junto com o jogo (antes vinham do Google: em rede que bloqueia, o jogo abria com a letra padrão)
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/barlow-condensed/800-italic.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import './index.css';
import { initInstall } from './platform/install';
import { installUiNav } from './input/uiNav';
import { installErrorCapture } from './services/errorLog';
import { ErrorBoundary } from './components/ErrorBoundary';

installErrorCapture();
initInstall();
installUiNav();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const workerPath = location.pathname.includes('/prototype-2.5d/') ? '../sw.js' : './sw.js';
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(workerPath).catch((error) => {
      console.warn('Não foi possível ativar o modo offline.', error);
    });
  });
}
