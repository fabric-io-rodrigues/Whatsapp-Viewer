import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { applyThemePreference, readThemePreference } from './lib/theme';
import { setupIncomingFiles } from './pwa/incoming';
import './index.css';

applyThemePreference(readThemePreference());
setupIncomingFiles();

const root = document.getElementById('root');
if (!root) throw new Error('Elemento #root não encontrado');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
