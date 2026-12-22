import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Шрифти з кирилицею підключено локально (Fontsource): сайт не залежить від Google Fonts
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/500.css';
import '@fontsource/manrope/600.css';
import '@fontsource/manrope/700.css';
import '@fontsource/oswald/500.css';
import '@fontsource/oswald/600.css';
import '@fontsource/oswald/700.css';
import '@fontsource/unbounded/800.css';
import '@fontsource/unbounded/900.css';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
