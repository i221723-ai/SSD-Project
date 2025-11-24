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

db.serialize(() => {
  console.log('Starting Module 2 database migration...');

  // Add profile fields to users table
  console.log('Adding profile fields to users table...');
  db.run(`ALTER TABLE users ADD COLUMN first_name TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Error adding first_name:', err.message);
    }
  });
  
  db.run(`ALTER TABLE users ADD COLUMN last_name TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Error adding last_name:', err.message);
    }
  });
  
  db.run(`ALTER TABLE users ADD COLUMN phone TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Error adding phone:', err.message);
    }
  });
  
  db.run(`ALTER TABLE users ADD COLUMN date_of_birth DATE`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Error adding date_of_birth:', err.message);
    }
  });
  
  db.run(`ALTER TABLE users ADD COLUMN profile_picture TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Error adding profile_picture:', err.message);
    }
  });
  
  db.run(`ALTER TABLE users ADD COLUMN bio TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Error adding bio:', err.message);
    }
  });

  // User settings table
  console.log('Creating user_settings table...');
  db.run(`CREATE TABLE IF NOT EXISTS user_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    email_notifications INTEGER DEFAULT 1,
    sms_notifications INTEGER DEFAULT 0,
    marketing_emails INTEGER DEFAULT 0,
    privacy_profile_visible INTEGER DEFAULT 1,
    privacy_show_email INTEGER DEFAULT 0,
    privacy_show_phone INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`, (err) => {
    if (err) {
      console.error('Error creating user_settings:', err.message);
    } else {
      console.log('✓ user_settings table created');
    }
  });

  // Addresses table
  console.log('Creating addresses table...');
  db.run(`CREATE TABLE IF NOT EXISTS addresses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    label TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    address_line1 TEXT NOT NULL,
    address_line2 TEXT,
    city TEXT NOT NULL,
    state TEXT NOT NULL,
    postal_code TEXT NOT NULL,
    country TEXT NOT NULL DEFAULT 'US',
    is_default INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`, (err) => {
    if (err) {
      console.error('Error creating addresses:', err.message);
    } else {
      console.log('✓ addresses table created');
    }
  });

  // Payment methods table
  console.log('Creating payment_methods table...');
  db.run(`CREATE TABLE IF NOT EXISTS payment_methods (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('card', 'digital_wallet', 'bank_transfer')),
    card_number_encrypted TEXT,
    card_number_iv TEXT,
    card_holder_name TEXT,
    card_brand TEXT,
    card_last4 TEXT,
    expiry_month INTEGER,
    expiry_year INTEGER,
    cvv_encrypted TEXT,
    cvv_iv TEXT,
    digital_wallet_type TEXT,
    digital_wallet_id TEXT,
    bank_name TEXT,
    bank_account_encrypted TEXT,
    bank_account_iv TEXT,
    bank_routing_encrypted TEXT,
    bank_routing_iv TEXT,
    is_default INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`, (err) => {
    if (err) {
      console.error('Error creating payment_methods:', err.message);
    } else {
      console.log('✓ payment_methods table created');
    }
  });

  // Account deletion requests table
  console.log('Creating account_deletion_requests table...');
  db.run(`CREATE TABLE IF NOT EXISTS account_deletion_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    reason TEXT,
    requested_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    scheduled_deletion_date DATETIME,
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'cancelled', 'completed')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`, (err) => {
    if (err) {
      console.error('Error creating account_deletion_requests:', err.message);
    } else {
      console.log('✓ account_deletion_requests table created');
    }
  });

  // Create indexes for better performance
  console.log('Creating indexes...');
  db.run(`CREATE INDEX IF NOT EXISTS idx_addresses_user_id ON addresses(user_id)`, (err) => {
    if (err) console.error('Error creating index:', err.message);
  });
  
  db.run(`CREATE INDEX IF NOT EXISTS idx_payment_methods_user_id ON payment_methods(user_id)`, (err) => {
    if (err) console.error('Error creating index:', err.message);
  });

  console.log('\n✓ Module 2 database migration completed!');
  console.log('\nTables created/updated:');
  console.log('  - users (extended with profile fields)');
  console.log('  - user_settings');
  console.log('  - addresses');
  console.log('  - payment_methods');
  console.log('  - account_deletion_requests');
  
  db.close((err) => {
    if (err) {
      console.error('Error closing database:', err.message);
    } else {
      console.log('\nDatabase connection closed.');
    }
    process.exit(0);
  });
});

