const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '..', 'database', 'ecommerce.db');
const db = new sqlite3.Database(dbPath);

/**
 * Initialize audit log table
 */
const initAuditLog = () => {
  db.run(`CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    action TEXT NOT NULL,
    resource_type TEXT,
    resource_id INTEGER,
    ip_address TEXT,
    user_agent TEXT,
    details TEXT,
    status TEXT DEFAULT 'success',
    error_message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);
};

/**
 * Log audit event
 */
const logEvent = (event) => {
  const {
    userId = null,
    action,
    resourceType = null,
    resourceId = null,
    ipAddress = null,
    userAgent = null,
    details = null,
    status = 'success',
    errorMessage = null
  } = event;

  db.run(
    `INSERT INTO audit_logs 
     (user_id, action, resource_type, resource_id, ip_address, user_agent, details, status, error_message)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, action, resourceType, resourceId, ipAddress, userAgent, 
     details ? JSON.stringify(details) : null, status, errorMessage],
    (err) => {
      if (err) {
        console.error('Audit log error:', err);
      }
    }
  );
};

/**
 * Get client IP address from request
 */
const getClientIP = (req) => {
  return req.headers['x-forwarded-for']?.split(',')[0] ||
         req.headers['x-real-ip'] ||
         req.connection?.remoteAddress ||
         req.socket?.remoteAddress ||
         'unknown';
};

/**
 * Get user agent from request
 */
const getUserAgent = (req) => {
  return req.headers['user-agent'] || 'unknown';
};

module.exports = {
  initAuditLog,
  logEvent,
  getClientIP,
  getUserAgent,
};

