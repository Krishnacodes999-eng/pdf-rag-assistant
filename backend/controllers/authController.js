const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { validationResult } = require('express-validator');
const { getDb, logActivity } = require('../database/db');

const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// POST /api/auth/register
const register = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, password } = req.body;
    const db = getDb();

    // Check if email already exists
    const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase());
    if (existingUser) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user
    const userId = uuidv4();
    db.prepare(
      'INSERT INTO users (id, name, email, password) VALUES (?, ?, ?, ?)'
    ).run(userId, name.trim(), email.toLowerCase(), hashedPassword);

    const token = generateToken(userId);
    logActivity({
      userId,
      action: 'register',
      details: `Registered user ${email.toLowerCase()}`,
      req,
    });

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: { id: userId, name: name.trim(), email: email.toLowerCase() },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/login
const login = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;
    const db = getDb();
    const normalizedEmail = email.toLowerCase();

    // Find user
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
    if (!user) {
      logActivity({
        action: 'login_failed',
        details: `Failed login for unknown email ${normalizedEmail}`,
        req,
      });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Verify password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      logActivity({
        userId: user.id,
        action: 'login_failed',
        details: `Failed login for ${user.email}`,
        req,
      });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = generateToken(user.id);
    logActivity({
      userId: user.id,
      action: 'login',
      details: `User logged in as ${user.email}`,
      req,
    });

    res.json({
      message: 'Login successful',
      token,
      user: { id: user.id, name: user.name, email: user.email, created_at: user.created_at },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/profile
const getProfile = (req, res) => {
  const db = getDb();
  const docCount = db.prepare('SELECT COUNT(*) as count FROM documents WHERE user_id = ?').get(req.user.id);
  const chatCount = db.prepare('SELECT COUNT(*) as count FROM chat_history WHERE user_id = ?').get(req.user.id);

  res.json({
    user: {
      ...req.user,
      document_count: docCount.count,
      chat_count: chatCount.count,
    },
  });
};

module.exports = { register, login, getProfile };
