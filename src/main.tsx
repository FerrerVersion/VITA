import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/fraunces';
import './styles/index.css';
import App from './app/App';
import { installViewportGuard } from './app/viewportGuard';

installViewportGuard();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
