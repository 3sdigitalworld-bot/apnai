// Catch-all Vercel Serverless Function for all /api/* routes
const server = require('../src/server');

module.exports = (req, res) => {
  // If slug query exists, reconstruct the route path
  if (req.query && req.query.slug) {
    const slugParts = Array.isArray(req.query.slug) ? req.query.slug : [req.query.slug];
    const pathFromSlug = '/api/' + slugParts.join('/');
    const search = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    req.url = pathFromSlug + search;
  }

  const origPath = req.headers['x-matched-path'] || req.headers['x-forwarded-uri'] || req.headers['x-original-url'];
  if (origPath && (req.url.startsWith('/api/[...slug]') || req.url === '/api' || req.url === '/api/')) {
    req.url = origPath;
  }

  if (typeof server.requestHandler === 'function') {
    return server.requestHandler(req, res);
  }
  return server.emit('request', req, res);
};
