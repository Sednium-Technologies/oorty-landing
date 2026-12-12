import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from './server.js';

function request(server, reqPath) {
  const { port } = server.address();
  return new Promise((resolve, reject) => {
    const req = http.get(`http://127.0.0.1:${port}${reqPath}`, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          contentType: res.headers['content-type'] || '',
          body: Buffer.concat(chunks).toString('utf8'),
        });
      });
    });
    req.on('error', reject);
  });
}

test('serves landing page, static assets, and public SEO files safely', async (t) => {
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  t.after(() => new Promise((resolve) => server.close(resolve)));

  const home = await request(server, '/');
  assert.equal(home.status, 200);
  assert.match(home.contentType, /text\/html/);
  assert.match(home.body, /Sednium Oorty/);

  for (const assetPath of [
    '/css/styles.css',
    '/js/script.js',
    '/assets/logo.jpg',
    '/assets/fonts/SuperWarming.ttf',
    '/robots.txt',
    '/sitemap.xml',
    '/ai.txt',
    '/llm.txt',
  ]) {
    const res = await request(server, assetPath);
    assert.equal(res.status, 200, `Expected 200 for ${assetPath}`);
  }

  const missingAsset = await request(server, '/assets/nonexistent.png');
  assert.equal(missingAsset.status, 404);

  const serverFile = await request(server, '/server.js');
  assert.doesNotMatch(serverFile.body, /createApp/);
});
