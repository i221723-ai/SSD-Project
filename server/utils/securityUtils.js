const rateLimit = require('express-rate-limit');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

/**
 * Enhanced rate limiting and security utilities
 */

// Database setup for tracking failed attempts
let db = null;

const setDatabase = (database) => {
  db = database;
};

/**
 * Initialize account lockout table
 */
const initAccountLockout = () => {
  if (!db) return;
  
  db.run(`CREATE TABLE IF NOT EXISTS account_lockouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    attempt_count INTEGER DEFAULT 0,
    last_attempt DATETIME,
    locked_until DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(user_id)
  )`, (err) => {
    if (err) {
      console.error('Error creating account_lockouts table:', err);
    } else {
      console.log('✅ Account lockout table initialized');
    }
  });
};

/**
 * Check if account is locked
 */
const isAccountLocked = (userId, callback) => {
  if (!db) return callback(null, false);
  
  db.get(
    `SELECT * FROM account_lockouts WHERE user_id = ? AND locked_until > datetime('now')`,
    [userId],
    (err, row) => {
      if (err) {
        console.error('Error checking account lockout:', err);
        return callback(err, false);
      }
      callback(null, !!row, row);
    }
  );
};

/**
 * Record failed login attempt
 */
const recordFailedAttempt = (userId, callback) => {
  if (!db) return callback(null);
  
  const lockoutDuration = 30 * 60 * 1000; // 30 minutes
  const lockedUntil = new Date(Date.now() + lockoutDuration);
  
  db.run(
    `INSERT INTO account_lockouts (user_id, attempt_count, last_attempt, locked_until)
     VALUES (?, 1, datetime('now'), ?)
     ON CONFLICT(user_id) DO UPDATE SET
       attempt_count = attempt_count + 1,
       last_attempt = datetime('now'),
       locked_until = CASE 
         WHEN attempt_count >= 4 THEN ?
         ELSE locked_until
       END`,
    [userId, lockedUntil.toISOString(), lockedUntil.toISOString()],
    (err) => {
      if (err) {
        console.error('Error recording failed attempt:', err);
      }
      callback(err);
    }
  );
};

/**
 * Clear failed attempts on successful login
 */
const clearFailedAttempts = (userId, callback) => {
  if (!db) return callback(null);
  
  db.run(
    `DELETE FROM account_lockouts WHERE user_id = ?`,
    [userId],
    (err) => {
      if (err) {
        console.error('Error clearing failed attempts:', err);
      }
      callback(err);
    }
  );
};

/**
 * Create refresh token table
 */
const initRefreshTokens = () => {
  if (!db) return;
  
  db.run(`CREATE TABLE IF NOT EXISTS refresh_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token TEXT UNIQUE NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    revoked INTEGER DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`, (err) => {
    if (err) {
      console.error('Error creating refresh_tokens table:', err);
    } else {
      console.log('✅ Refresh tokens table initialized');
    }
  });
};

/**
 * Store refresh token
 */
const storeRefreshToken = (userId, token, expiresAt, callback) => {
  if (!db) return callback(new Error('Database not initialized'));
  
  db.run(
    `INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)`,
    [userId, token, expiresAt],
    (err) => {
      if (err) {
        console.error('Error storing refresh token:', err);
        return callback(err);
      }
      callback(null);
    }
  );
};

/**
 * Validate refresh token
 */
const validateRefreshToken = (userId, token, callback) => {
  if (!db) return callback(new Error('Database not initialized'));
  
  db.get(
    `SELECT * FROM refresh_tokens 
     WHERE user_id = ? AND token = ? AND revoked = 0 AND expires_at > datetime('now')`,
    [userId, token],
    (err, row) => {
      if (err) {
        console.error('Error validating refresh token:', err);
        return callback(err, false);
      }
      callback(null, !!row);
    }
  );
};

/**
 * Revoke refresh token
 */
const revokeRefreshToken = (token, callback) => {
  if (!db) return callback(new Error('Database not initialized'));
  
  db.run(
    `UPDATE refresh_tokens SET revoked = 1 WHERE token = ?`,
    [token],
    (err) => {
      if (err) {
        console.error('Error revoking refresh token:', err);
      }
      callback(err);
    }
  );
};

/**
 * Revoke all tokens for a user (logout)
 */
const revokeAllUserTokens = (userId, callback) => {
  if (!db) return callback(new Error('Database not initialized'));
  
  db.run(
    `UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?`,
    [userId],
    (err) => {
      if (err) {
        console.error('Error revoking user tokens:', err);
      }
      callback(err);
    }
  );
};

/**
 * Rate limiters
 */

// Custom handler to return JSON instead of HTML
const handleRateLimitExceeded = (req, res, options) => {
  res.status(options.statusCode || 429).json({
    error: options.message || 'Too many requests, please try again later.'
  });
};

// Login rate limiter: 5 attempts per 15 minutes
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  handler: handleRateLimitExceeded,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Only count failed attempts (not successful logins)
    return req.method !== 'POST';
  }
});

// Registration rate limiter: 3 attempts per hour
const registrationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  handler: handleRateLimitExceeded,
  standardHeaders: true,
  legacyHeaders: false,
});

// Password reset rate limiter: 5 attempts per hour
const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  handler: handleRateLimitExceeded,
  standardHeaders: true,
  legacyHeaders: false,
});

// OTP rate limiter: 10 attempts per 30 minutes
const otpLimiter = rateLimit({
  windowMs: 30 * 60 * 1000,
  max: 10,
  handler: handleRateLimitExceeded,
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = {
  setDatabase,
  initAccountLockout,
  isAccountLocked,
  recordFailedAttempt,
  clearFailedAttempts,
  initRefreshTokens,
  storeRefreshToken,
  validateRefreshToken,
  revokeRefreshToken,
  revokeAllUserTokens,
  loginLimiter,
  registrationLimiter,
  passwordResetLimiter,
  otpLimiter,
};
