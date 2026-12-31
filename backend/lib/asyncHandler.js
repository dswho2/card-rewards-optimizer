// Express 4 does not catch rejected promises, so a failed query would leave the request hanging.
module.exports = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);
