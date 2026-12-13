import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  // Serve static site directories explicitly without exposing server/config files
  app.use('/assets', express.static(path.join(__dirname, 'assets')));
  app.use('/css', express.static(path.join(__dirname, 'css')));
  app.use('/js', express.static(path.join(__dirname, 'js')));

  // Serve SEO/public files at root (robots.txt, sitemap.xml, ai.txt, llm.txt)
  app.use(express.static(path.join(__dirname, 'public')));

  // Return 404 for missing static assets instead of falling back to HTML
  app.use(['/assets', '/css', '/js'], (_req, res) => {
    res.status(404).send('Not Found');
  });

  // Serve main landing page
  app.get(['/', '/index.html'], (_req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
  });

  // Fallback for unknown routes
  app.get('*', (_req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
  });

  return app;
}

const app = createApp();

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = '0.0.0.0';

  app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

export default app;
