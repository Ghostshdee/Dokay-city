import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/onest/400.css';
import '@fontsource/onest/600.css';
import '@fontsource/onest/700.css';
import '@fontsource/oswald/500.css';
import '@fontsource/oswald/600.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/city.css';
import './styles/people.css';
import './styles/ger.css';
import './styles/panels.css';
import './styles/pages.css';
import './styles/finance.css';
import { App } from './App.js';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
