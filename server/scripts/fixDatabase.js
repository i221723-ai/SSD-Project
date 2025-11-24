const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '..', 'database', 'ecommerce.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    process.exit(1);
  } else {
    console.log('Connected to SQLite database');
  }
});

// Create RBAC tables if they don't exist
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
    } else {
      console.log('Roles table created/verified');
    }
  });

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
    } else {
      console.log('User roles table created/verified');
    }
  });

  // Permissions table
  db.run(`CREATE TABLE IF NOT EXISTS permissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`, (err) => {
    if (err) {
      console.error('Error creating permissions table:', err);
    } else {
      console.log('Permissions table created/verified');
    }
  });

  // Insert default roles
  setTimeout(() => {
    const roles = [
      ['customer', 'Regular customer with basic permissions'],
      ['vendor', 'Vendor with product management permissions'],
      ['admin', 'Administrator with full system access']
    ];
    
    let completed = 0;
    roles.forEach(([name, description]) => {
      db.run(`INSERT OR IGNORE INTO roles (name, description) VALUES (?, ?)`, 
        [name, description], 
        (err) => {
          if (err) {
            console.error(`Error inserting role ${name}:`, err);
          } else {
            console.log(`Role ${name} inserted/verified`);
          }
          completed++;
          if (completed === roles.length) {
            console.log('Database fix completed');
            db.close((err) => {
              if (err) {
                console.error('Error closing database:', err);
              } else {
                console.log('Database connection closed');
              }
              process.exit(0);
            });
          }
        }
      );
    });
  }, 100);
});

