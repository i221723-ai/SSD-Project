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

// Add missing columns to users table
db.serialize(() => {
  // Check if columns exist and add them if they don't
  const columnsToAdd = [
    { name: 'role', type: 'TEXT DEFAULT \'customer\'' },
    { name: 'email_verified', type: 'INTEGER DEFAULT 0' },
    { name: 'email_verified_at', type: 'DATETIME' },
    { name: 'is_active', type: 'INTEGER DEFAULT 1' },
    { name: 'failed_login_attempts', type: 'INTEGER DEFAULT 0' },
    { name: 'locked_until', type: 'DATETIME' },
    { name: 'updated_at', type: 'DATETIME DEFAULT CURRENT_TIMESTAMP' }
  ];

  // Get existing columns
  db.all('PRAGMA table_info(users)', (err, existingColumns) => {
    if (err) {
      console.error('Error getting table info:', err);
      db.close();
      process.exit(1);
    }

    const existingColumnNames = existingColumns.map(col => col.name.toLowerCase());
    let addedCount = 0;

    columnsToAdd.forEach(({ name, type }) => {
      if (!existingColumnNames.includes(name.toLowerCase())) {
        db.run(`ALTER TABLE users ADD COLUMN ${name} ${type}`, (err) => {
          if (err) {
            console.error(`Error adding column ${name}:`, err.message);
          } else {
            console.log(`✓ Added column: ${name}`);
            addedCount++;
          }
        });
      } else {
        console.log(`- Column ${name} already exists`);
      }
    });

    setTimeout(() => {
      console.log(`\nMigration complete. ${addedCount} column(s) added.`);
      db.close((err) => {
        if (err) {
          console.error('Error closing database:', err);
        } else {
          console.log('Database connection closed');
        }
        process.exit(0);
      });
    }, 500);
  });
});

