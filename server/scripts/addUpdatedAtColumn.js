const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '..', 'database', 'ecommerce.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    process.exit(1);
  }
  console.log('Connected to SQLite database');
});

// Check if updated_at column exists
db.all('PRAGMA table_info(users)', (err, columns) => {
  if (err) {
    console.error('Error checking table info:', err);
    db.close();
    process.exit(1);
  }
  
  const hasUpdatedAt = columns.some(col => col.name === 'updated_at');
  
  if (hasUpdatedAt) {
    console.log('✓ updated_at column already exists in users table');
    db.close();
    process.exit(0);
  }
  
  console.log('Adding updated_at column to users table...');
  // SQLite doesn't support CURRENT_TIMESTAMP as default in ALTER TABLE
  // So we add it without default and set it manually
  db.run('ALTER TABLE users ADD COLUMN updated_at DATETIME', (err) => {
    if (err) {
      console.error('Error adding updated_at column:', err.message);
      db.close();
      process.exit(1);
    }
    // Set updated_at to created_at for existing records
    db.run('UPDATE users SET updated_at = created_at WHERE updated_at IS NULL', (err) => {
      if (err) {
        console.error('Error setting initial updated_at values:', err.message);
      }
      console.log('✓ updated_at column added successfully');
      db.close();
      process.exit(0);
    });
  });
});

