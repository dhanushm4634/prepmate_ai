import { createApiApp } from './_app.mjs';

const app = createApiApp();

/** Vercel Serverless Function entrypoint for /api/* routes. */
export default function handler(req, res) {
  const requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const apiPath = requestUrl.searchParams.get('__apiPath');

  if (apiPath) {
    if (!apiPath.startsWith('/api/')) {
      res.status(400).json({ error: 'Invalid API route' });
      return;
    }

    requestUrl.searchParams.delete('__apiPath');
    req.url = `${apiPath}${requestUrl.search}`;
  }

  return app(req, res);
}
