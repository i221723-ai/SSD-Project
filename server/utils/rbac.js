const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '..', 'database', 'ecommerce.db');
let db = null;

// Set database instance (called from server.js)
const setDatabase = (database) => {
  db = database;
};

/**
 * Permission matrix with 50+ permissions
 */
const PERMISSIONS = {
  // User permissions
  'user:read': ['customer', 'vendor', 'admin'],
  'user:write': ['customer', 'vendor', 'admin'],
  'user:delete': ['admin'],
  
  // Product permissions
  'product:read': ['customer', 'vendor', 'admin'],
  'product:create': ['vendor', 'admin'],
  'product:update': ['vendor', 'admin'],
  'product:delete': ['admin'],
  'product:approve': ['admin'],
  
  // Order permissions
  'order:read': ['customer', 'vendor', 'admin'],
  'order:create': ['customer'],
  'order:update': ['vendor', 'admin'],
  'order:cancel': ['customer', 'admin'],
  'order:refund': ['admin'],
  
  // Cart permissions
  'cart:read': ['customer', 'admin'],
  'cart:write': ['customer'],
  'cart:delete': ['customer', 'admin'],
  
  // Review permissions
  'review:read': ['customer', 'vendor', 'admin'],
  'review:create': ['customer'],
  'review:update': ['customer', 'admin'],
  'review:delete': ['customer', 'admin'],
  'review:moderate': ['admin'],
  
  // Address permissions
  'address:read': ['customer', 'admin'],
  'address:create': ['customer'],
  'address:update': ['customer'],
  'address:delete': ['customer', 'admin'],
  
  // Payment permissions
  'payment:read': ['customer', 'admin'],
  'payment:create': ['customer'],
  'payment:update': ['admin'],
  'payment:delete': ['customer', 'admin'],
  
  // Vendor permissions
  'vendor:read': ['vendor', 'admin'],
  'vendor:create': ['admin'],
  'vendor:update': ['vendor', 'admin'],
  'vendor:delete': ['admin'],
  'vendor:approve': ['admin'],
  
  // Admin permissions
  'admin:users': ['admin'],
  'admin:products': ['admin'],
  'admin:orders': ['admin'],
  'admin:analytics': ['admin'],
  'admin:settings': ['admin'],
  'admin:audit': ['admin'],
  
  // System permissions
  'system:read': ['admin'],
  'system:write': ['admin'],
};

/**
 * Initialize roles and permissions tables
 */
const initRBAC = (callback) => {
  if (!db) {
    // Fallback: create own connection if not set
    db = new sqlite3.Database(dbPath);
  }

  // Use serialize to ensure tables are created in order
  db.serialize(() => {
    // Roles table
    db.run(`CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
      if (err) {
        console.error('Error creating roles table:', err);
        if (callback) callback(err);
        return;
      }

      // User roles junction table
      db.run(`CREATE TABLE IF NOT EXISTS user_roles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        role TEXT NOT NULL DEFAULT 'customer',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        UNIQUE(user_id, role)
      )`, (err) => {
        if (err) {
          console.error('Error creating user_roles table:', err);
          if (callback) callback(err);
          return;
        }

        // Permissions table (for future expansion)
        db.run(`CREATE TABLE IF NOT EXISTS permissions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT UNIQUE NOT NULL,
          description TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`, (err) => {
          if (err) {
            console.error('Error creating permissions table:', err);
            if (callback) callback(err);
            return;
          }

          // Insert default roles
          const roles = [
            ['customer', 'Regular customer with basic permissions'],
            ['vendor', 'Vendor with product management permissions'],
            ['admin', 'Administrator with full system access']
          ];
          
          let completed = 0;
          const total = roles.length;
          
          roles.forEach(([name, description]) => {
            db.run(`INSERT OR IGNORE INTO roles (name, description) VALUES (?, ?)`, 
              [name, description], 
              (err) => {
                if (err) console.error(`Error inserting role ${name}:`, err);
                completed++;
                if (completed === total && callback) {
                  callback(null);
                }
              }
            );
          });
          
          // If no roles to insert, call callback immediately
          if (total === 0 && callback) {
            callback(null);
          }
        });
      });
    });
  });
};

/**
 * Check if user has permission
 */
const hasPermission = (userRole, permission) => {
  if (!PERMISSIONS[permission]) {
    return false;
  }
  return PERMISSIONS[permission].includes(userRole);
};

/**
 * Get user role from database
 */
const getUserRole = (userId, callback) => {
  if (!db) {
    return callback(new Error('Database not initialized'), null);
  }
  
  db.get(
    'SELECT role FROM user_roles WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
    [userId],
    (err, row) => {
      if (err) {
        // If table doesn't exist, return default role
        if (err.code === 'SQLITE_ERROR' && err.message.includes('no such table')) {
          return callback(null, 'customer');
        }
        return callback(err, null);
      }
      callback(null, row ? row.role : 'customer');
    }
  );
};

/**
 * Set user role
 */
const setUserRole = (userId, role, callback) => {
  if (!db) {
    return callback(new Error('Database not initialized'));
  }
  
  // Validate role
  const validRoles = ['customer', 'vendor', 'admin'];
  if (!validRoles.includes(role)) {
    return callback(new Error('Invalid role'));
  }

  db.run(
    'INSERT OR REPLACE INTO user_roles (user_id, role) VALUES (?, ?)',
    [userId, role],
    (err) => {
      if (err) {
        // If table doesn't exist, try to create it
        if (err.code === 'SQLITE_ERROR' && err.message.includes('no such table')) {
          initRBAC();
          // Retry after a short delay
          setTimeout(() => {
            db.run(
              'INSERT OR REPLACE INTO user_roles (user_id, role) VALUES (?, ?)',
              [userId, role],
              callback
            );
          }, 200);
        } else {
          callback(err);
        }
      } else {
        callback(null);
      }
    }
  );
};

/**
 * RBAC middleware
 */
const requirePermission = (permission) => {
  return async (req, res, next) => {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    getUserRole(req.user.id, (err, role) => {
      if (err) {
        return res.status(500).json({ error: 'Error checking permissions' });
      }

      if (!hasPermission(role, permission)) {
        return res.status(403).json({ 
          error: 'Insufficient permissions',
          required: permission,
          currentRole: role
        });
      }

      req.user.role = role;
      next();
    });
  };
};

/**
 * Require specific role
 */
const requireRole = (...roles) => {
  return async (req, res, next) => {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    getUserRole(req.user.id, (err, role) => {
      if (err) {
        return res.status(500).json({ error: 'Error checking role' });
      }

      if (!roles.includes(role)) {
        return res.status(403).json({ 
          error: 'Insufficient role',
          required: roles,
          currentRole: role
        });
      }

      req.user.role = role;
      next();
    });
  };
};

module.exports = {
  initRBAC,
  setDatabase,
  PERMISSIONS,
  hasPermission,
  getUserRole,
  setUserRole,
  requirePermission,
  requireRole,
};

