const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../lib/db');
const createToken = require('../lib/authToken');
const asyncHandler = require('../lib/asyncHandler');

const router = express.Router();

router.post('/', asyncHandler(async (req, res) => {
  const { username, password } = req.body;

  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return res.status(400).json({ success: false, message: 'Missing credentials' });
  }

  const result = await pool.query(
    'SELECT id, username, hashed_password FROM users WHERE username = $1',
    [username]
  );
  const user = result.rows[0];

  if (!user || !(await bcrypt.compare(password, user.hashed_password))) {
    return res.status(401).json({ success: false, message: 'Invalid credentials' });
  }

  res.json({ success: true, token: createToken(user) });
}));

module.exports = router;
