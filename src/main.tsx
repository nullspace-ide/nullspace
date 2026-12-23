import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/400-italic.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/jetbrains-mono/700.css';
import * as monaco from 'monaco-editor';
import { setupMonaco } from './monaco/setup';
import './index.css';
import App from './App';

setupMonaco();

// Ensure Monaco re-measures glyph widths once bundled JetBrains Mono finishes loading
if (typeof document !== 'undefined' && document.fonts) {
  document.fonts.ready.then(() => {
    monaco.editor.remeasureFonts();
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
