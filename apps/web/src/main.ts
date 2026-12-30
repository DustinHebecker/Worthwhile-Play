import '@wp/ui/styles.css';
import './styles.css';
import { startApp } from './app';

startApp(document.getElementById('app') as HTMLElement).catch((error: unknown) => {
  console.error(error);
  // `public/boot.js` starts afresh as soon as that can help.
  window.dispatchEvent(new Event('wp-start-failed'));
});
