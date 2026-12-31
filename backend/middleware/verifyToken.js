const jwt = require('jsonwebtoken');

function readToken(req) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  // Older clients send the literal string "null" when signed out.
  return scheme === 'Bearer' && token && token !== 'null' ? token : null;
}

function authenticate(required) {
  return (req, res, next) => {
    const token = readToken(req);

    if (!token) {
      if (!required) return next();
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    try {
      req.user = jwt.verify(token, process.env.JWT_SECRET);
      next();
    } catch {
      res.status(401).json({ success: false, message: 'Your session has expired. Please sign in again.' });
    }
  };
}

/** Rejects requests without a valid token. */
const verifyToken = authenticate(true);

/** Allows signed-out requests, but still rejects a bad or expired token. */
verifyToken.optional = authenticate(false);

module.exports = verifyToken;
