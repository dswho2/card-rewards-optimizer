require('dotenv').config();

const express = require('express');
const cors = require('cors');

const app = express();

const allowedOrigins = [
  'http://localhost:3000',
  'https://card-optimizer.vercel.app',
  process.env.FRONTEND_ORIGIN,
].filter(Boolean);

// Also answers preflight OPTIONS requests. Unknown origins get no CORS headers, so browsers block them.
app.use(cors({
  origin: allowedOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use((req, res, next) => {
  console.log(`[${req.method}] ${req.path}`);
  next();
});

app.use(express.json());

app.use('/api/recommend-card', require('./routes/recommend'));
app.use('/api/user-cards', require('./routes/user'));
app.use('/api/signup', require('./routes/signup'));
app.use('/api/login', require('./routes/login'));
app.use('/api/cards', require('./routes/cards'));
app.use('/api/point-values', require('./routes/pointValues'));

app.get('/', (req, res) => {
  res.json({ ok: true });
});

// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
  if (error.status && error.status < 500) {
    return res.status(error.status).json({ success: false, message: 'Invalid request' });
  }
  console.error(`[${req.method}] ${req.path} failed:`, error);
  res.status(500).json({ success: false, error: 'Internal server error', message: 'Internal server error' });
});

// Vercel imports the app; only listen when run directly with `node index.js`.
if (require.main === module) {
  const PORT = process.env.PORT || 4000;
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

module.exports = app;
