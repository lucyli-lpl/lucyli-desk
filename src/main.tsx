import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { installFonts, fontEmbedCSS } from './lib/fonts';
import App from './App';
import { LangProvider } from './i18n';

installFonts();
// Prepare the inlined fonts ahead of time so the first tear doesn't wait for them.
window.addEventListener('load', () => setTimeout(() => void fontEmbedCSS(), 1500));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LangProvider>
      <App />
    </LangProvider>
  </StrictMode>
);
