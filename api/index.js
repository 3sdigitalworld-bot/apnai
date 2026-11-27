// Vercel Serverless Function entry point
const server = require('../src/server');

module.exports = (req, res) => {
  // Restore original request URL if rewritten by Vercel
  const origPath = req.headers['x-matched-path'] || req.headers['x-forwarded-uri'] || req.headers['x-original-url'];
  if (origPath && (req.url === '/api/index.js' || req.url === '/api' || req.url === '/api/')) {
    req.url = origPath;
  }

  if (typeof server.requestHandler === 'function') {
    return server.requestHandler(req, res);
  }
  return server.emit('request', req, res);
};
