import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/nunito/wght.css';
import '@fontsource/montserrat-alternates/cyrillic-ext-700.css';
import '@fontsource/montserrat-alternates/cyrillic-700.css';
import '@fontsource/montserrat-alternates/latin-700.css';
import '@fontsource/montserrat-alternates/cyrillic-ext-800.css';
import '@fontsource/montserrat-alternates/cyrillic-800.css';
import '@fontsource/montserrat-alternates/latin-800.css';
import './styles/theme.css';
import './styles/ui.css';
import './styles/pages.css';
import './styles/teacher.css';
import './styles/responsive.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
