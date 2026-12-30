const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../lib/db');
const createToken = require('../lib/authToken');
const asyncHandler = require('../lib/asyncHandler');

const router = express.Router();
const UNIQUE_VIOLATION = '23505';
const MIN_PASSWORD_LENGTH = 8;

router.post('/', asyncHandler(async (req, res) => {
  const { username, password } = req.body;

  if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
    return res.status(400).json({ success: false, message: 'Missing credentials' });
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return res.status(400).json({
      success: false,
      message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await pool.query(
      'INSERT INTO users (username, hashed_password) VALUES ($1, $2) RETURNING id, username',
      [username, hashedPassword]
    );
    res.status(201).json({ success: true, token: createToken(result.rows[0]) });
  } catch (error) {
    if (error.code === UNIQUE_VIOLATION) {
      return res.status(409).json({ success: false, message: 'Username already exists' });
    }
    throw error;
  }
}));

module.exports = router;
