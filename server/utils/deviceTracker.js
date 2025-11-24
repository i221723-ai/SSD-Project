const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const UAParser = require('ua-parser-js');

const dbPath = path.join(__dirname, '..', 'database', 'ecommerce.db');
const db = new sqlite3.Database(dbPath);

/**
 * Initialize devices table
 */
const initDevices = () => {
  db.run(`CREATE TABLE IF NOT EXISTS devices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    device_id TEXT NOT NULL,
    device_name TEXT,
    browser TEXT,
    os TEXT,
    ip_address TEXT,
    is_trusted INTEGER DEFAULT 0,
    last_used_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE(user_id, device_id)
  )`);
};

/**
 * Initialize login history table
 */
const initLoginHistory = () => {
  db.run(`CREATE TABLE IF NOT EXISTS login_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    device_id TEXT,
    ip_address TEXT,
    user_agent TEXT,
    browser TEXT,
    os TEXT,
    login_status TEXT DEFAULT 'success',
    failure_reason TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);
};

/**
 * Parse user agent and extract device info
 */
const parseUserAgent = (userAgent) => {
  const parser = new UAParser(userAgent);
  const result = parser.getResult();
  
  return {
    browser: `${result.browser.name || 'Unknown'} ${result.browser.version || ''}`.trim(),
    os: `${result.os.name || 'Unknown'} ${result.os.version || ''}`.trim(),
    device: result.device.model || result.device.type || 'Desktop',
  };
};

/**
 * Generate device ID from user agent and IP
 */
const generateDeviceId = (userAgent, ipAddress) => {
  const crypto = require('crypto');
  const data = `${userAgent}-${ipAddress}`;
  return crypto.createHash('sha256').update(data).digest('hex').substring(0, 32);
};

/**
 * Track device for user
 */
const trackDevice = (userId, userAgent, ipAddress, callback) => {
  const deviceInfo = parseUserAgent(userAgent);
  const deviceId = generateDeviceId(userAgent, ipAddress);
  const deviceName = `${deviceInfo.device} - ${deviceInfo.browser}`;

  // Check if device exists
  db.get(
    'SELECT * FROM devices WHERE user_id = ? AND device_id = ?',
    [userId, deviceId],
    (err, existing) => {
      if (err) {
        return callback(err, null);
      }

      if (existing) {
        // Update last used
        db.run(
          'UPDATE devices SET last_used_at = CURRENT_TIMESTAMP WHERE id = ?',
          [existing.id],
          (err) => {
            if (err) return callback(err, null);
            callback(null, { ...existing, deviceInfo });
          }
        );
      } else {
        // Insert new device
        db.run(
          `INSERT INTO devices (user_id, device_id, device_name, browser, os, ip_address)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [userId, deviceId, deviceName, deviceInfo.browser, deviceInfo.os, ipAddress],
          function(err) {
            if (err) return callback(err, null);
            callback(null, {
              id: this.lastID,
              deviceId,
              deviceInfo,
              isNew: true
            });
          }
        );
      }
    }
  );
};

/**
 * Record login history
 */
const recordLogin = (userId, deviceId, ipAddress, userAgent, status, failureReason = null, callback) => {
  const deviceInfo = parseUserAgent(userAgent);
  
  db.run(
    `INSERT INTO login_history 
     (user_id, device_id, ip_address, user_agent, browser, os, login_status, failure_reason)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, deviceId, ipAddress, userAgent, deviceInfo.browser, deviceInfo.os, status, failureReason],
    (err) => {
      if (callback) callback(err);
    }
  );
};

/**
 * Get user's devices
 */
const getUserDevices = (userId, callback) => {
  db.all(
    'SELECT * FROM devices WHERE user_id = ? ORDER BY last_used_at DESC',
    [userId],
    callback
  );
};

/**
 * Get user's login history
 */
const getUserLoginHistory = (userId, limit = 50, callback) => {
  db.all(
    'SELECT * FROM login_history WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
    [userId, limit],
    callback
  );
};

/**
 * Trust/untrust a device
 */
const setDeviceTrust = (userId, deviceId, isTrusted, callback) => {
  db.run(
    'UPDATE devices SET is_trusted = ? WHERE user_id = ? AND device_id = ?',
    [isTrusted ? 1 : 0, userId, deviceId],
    callback
  );
};

/**
 * Remove device
 */
const removeDevice = (userId, deviceId, callback) => {
  db.run(
    'DELETE FROM devices WHERE user_id = ? AND device_id = ?',
    [userId, deviceId],
    callback
  );
};

module.exports = {
  initDevices,
  initLoginHistory,
  parseUserAgent,
  generateDeviceId,
  trackDevice,
  recordLogin,
  getUserDevices,
  getUserLoginHistory,
  setDeviceTrust,
  removeDevice,
};

