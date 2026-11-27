import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Elemento #root não encontrado');
}

const root = createRoot(rootElement);

if (import.meta.env.DEV) {
  if (window.location.pathname.replace(/\/+$/, '') === '/dev/assets') {
    const devInspectorModule = '/web/src/components/AssetInspector.tsx';
    void import(/* @vite-ignore */ devInspectorModule).then(
      ({ AssetInspector }: typeof import('../web/src/components/AssetInspector.tsx')) => {
        root.render(<AssetInspector />);
      },
    );
  } else {
    root.render(<App />);
  }
} else {
  root.render(<App />);
}
