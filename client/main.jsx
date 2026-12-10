// main.jsx — the starting point of the web page.
// It finds the empty <div id="root"> in index.html and tells React to draw <App /> inside it.

import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(<App />);
