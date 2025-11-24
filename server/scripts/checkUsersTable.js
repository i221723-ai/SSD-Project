const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '..', 'database', 'ecommerce.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    process.exit(1);
  }
});

db.all('PRAGMA table_info(users)', (err, rows) => {
  if (err) {
    console.error('Error:', err);
  } else {
    console.log('Users table columns:');
    rows.forEach(r => {
      console.log(`  - ${r.name} (${r.type})`);
    });
  }
  db.close();
});

