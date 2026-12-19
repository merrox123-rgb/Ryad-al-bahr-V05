import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/playfair-display/wght.css';
import Mini from './Mini';
import './mini.css';
createRoot(document.getElementById('mini-root')!).render(<Mini />);
