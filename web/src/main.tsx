import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { VirtuharApp } from './App.tsx';
import './index.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Elemento #root não encontrado');
}

const root = createRoot(rootElement);

if (import.meta.env.DEV) {
  if (window.location.pathname.replace(/\/+$/, '') === '/dev/assets') {
    const devInspectorModule = './components/AssetInspector.tsx';
    void import(/* @vite-ignore */ devInspectorModule).then(
      ({ AssetInspector }: typeof import('./components/AssetInspector.tsx')) => {
        root.render(
          <StrictMode>
            <AssetInspector />
          </StrictMode>,
        );
      },
    );
  } else {
    root.render(
      <StrictMode>
        <VirtuharApp />
      </StrictMode>,
    );
  }
} else {
  root.render(
    <StrictMode>
      <VirtuharApp />
    </StrictMode>,
  );
}
