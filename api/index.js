// Vercel Node.js Serverless Function catch-all entry point.
// vercel.json rewrites incoming paths here while preserving the original URL.
const handler = require('../server.js');
module.exports = handler;
