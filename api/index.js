// Vercel Serverless Function entry point
const server = require('../src/server');

module.exports = (req, res) => {
  if (typeof server.requestHandler === 'function') {
    return server.requestHandler(req, res);
  }
  return server.emit('request', req, res);
};
