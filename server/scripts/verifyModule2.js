const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '..', 'database', 'ecommerce.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    process.exit(1);
  }
  console.log('Connected to SQLite database\n');
});

let checks = {
  passed: 0,
  failed: 0,
  warnings: 0
};

const check = (name, condition, message) => {
  if (condition) {
    console.log(`✅ ${name}: PASS`);
    checks.passed++;
  } else {
    console.log(`❌ ${name}: FAIL - ${message}`);
    checks.failed++;
  }
};

const warn = (name, message) => {
  console.log(`⚠️  ${name}: WARNING - ${message}`);
  checks.warnings++;
};

console.log('='.repeat(60));
console.log('Module 2: User Profile Management - Verification');
console.log('='.repeat(60));
console.log('');

// Check users table columns
db.all('PRAGMA table_info(users)', (err, columns) => {
  if (err) {
    console.error('Error checking users table:', err);
    db.close();
    process.exit(1);
  }
  
  const columnNames = columns.map(c => c.name);
  
  console.log('📋 Database Schema Checks:');
  console.log('-'.repeat(60));
  
  check('Users table exists', columns.length > 0, 'Users table not found');
  check('first_name column exists', columnNames.includes('first_name'), 'Missing first_name column');
  check('last_name column exists', columnNames.includes('last_name'), 'Missing last_name column');
  check('phone column exists', columnNames.includes('phone'), 'Missing phone column');
  check('date_of_birth column exists', columnNames.includes('date_of_birth'), 'Missing date_of_birth column');
  check('profile_picture column exists', columnNames.includes('profile_picture'), 'Missing profile_picture column');
  check('bio column exists', columnNames.includes('bio'), 'Missing bio column');
  check('updated_at column exists', columnNames.includes('updated_at'), 'Missing updated_at column - Run: npm run add-updated-at');
  
  console.log('');
  
  // Check Module 2 tables
  db.all("SELECT name FROM sqlite_master WHERE type='table'", (err, tables) => {
    if (err) {
      console.error('Error checking tables:', err);
      db.close();
      process.exit(1);
    }
    
    const tableNames = tables.map(t => t.name);
    
    console.log('📊 Module 2 Tables:');
    console.log('-'.repeat(60));
    
    check('user_settings table exists', tableNames.includes('user_settings'), 'Missing user_settings table');
    check('addresses table exists', tableNames.includes('addresses'), 'Missing addresses table');
    check('payment_methods table exists', tableNames.includes('payment_methods'), 'Missing payment_methods table');
    check('account_deletion_requests table exists', tableNames.includes('account_deletion_requests'), 'Missing account_deletion_requests table');
    
    console.log('');
    
    // Check user_settings table structure
    if (tableNames.includes('user_settings')) {
      db.all('PRAGMA table_info(user_settings)', (err, columns) => {
        if (!err) {
          const colNames = columns.map(c => c.name);
          console.log('⚙️  user_settings Table Structure:');
          console.log('-'.repeat(60));
          check('email_notifications column', colNames.includes('email_notifications'), 'Missing email_notifications');
          check('sms_notifications column', colNames.includes('sms_notifications'), 'Missing sms_notifications');
          check('marketing_emails column', colNames.includes('marketing_emails'), 'Missing marketing_emails');
          check('privacy_profile_visible column', colNames.includes('privacy_profile_visible'), 'Missing privacy_profile_visible');
          console.log('');
        }
      });
    }
    
    // Check addresses table structure
    if (tableNames.includes('addresses')) {
      db.all('PRAGMA table_info(addresses)', (err, columns) => {
        if (!err) {
          const colNames = columns.map(c => c.name);
          console.log('📍 addresses Table Structure:');
          console.log('-'.repeat(60));
          check('label column', colNames.includes('label'), 'Missing label');
          check('first_name column', colNames.includes('first_name'), 'Missing first_name');
          check('address_line1 column', colNames.includes('address_line1'), 'Missing address_line1');
          check('is_default column', colNames.includes('is_default'), 'Missing is_default');
          console.log('');
        }
      });
    }
    
    // Check payment_methods table structure
    if (tableNames.includes('payment_methods')) {
      db.all('PRAGMA table_info(payment_methods)', (err, columns) => {
        if (!err) {
          const colNames = columns.map(c => c.name);
          console.log('💳 payment_methods Table Structure:');
          console.log('-'.repeat(60));
          check('type column', colNames.includes('type'), 'Missing type');
          check('card_number_encrypted column', colNames.includes('card_number_encrypted'), 'Missing card_number_encrypted');
          check('card_number_iv column', colNames.includes('card_number_iv'), 'Missing card_number_iv');
          check('cvv_encrypted column', colNames.includes('cvv_encrypted'), 'Missing cvv_encrypted');
          check('cvv_iv column', colNames.includes('cvv_iv'), 'Missing cvv_iv');
          check('bank_account_encrypted column', colNames.includes('bank_account_encrypted'), 'Missing bank_account_encrypted');
          check('is_default column', colNames.includes('is_default'), 'Missing is_default');
          check('is_active column', colNames.includes('is_active'), 'Missing is_active');
          console.log('');
        }
      });
    }
    
    // Check indexes
    db.all("SELECT name FROM sqlite_master WHERE type='index' AND name LIKE 'idx_%'", (err, indexes) => {
      if (!err) {
        const indexNames = indexes.map(i => i.name);
        console.log('🔍 Database Indexes:');
        console.log('-'.repeat(60));
        check('idx_addresses_user_id exists', indexNames.includes('idx_addresses_user_id'), 'Missing index on addresses.user_id');
        check('idx_payment_methods_user_id exists', indexNames.includes('idx_payment_methods_user_id'), 'Missing index on payment_methods.user_id');
        console.log('');
      }
    });
    
    // Check for sample data (optional)
    db.get('SELECT COUNT(*) as count FROM users', (err, result) => {
      if (!err) {
        console.log('📈 Sample Data:');
        console.log('-'.repeat(60));
        if (result.count > 0) {
          console.log(`✅ Users table has ${result.count} user(s)`);
          
          // Check if any user has profile data
          db.get('SELECT COUNT(*) as count FROM users WHERE first_name IS NOT NULL OR last_name IS NOT NULL', (err, result) => {
            if (!err && result.count > 0) {
              console.log(`✅ ${result.count} user(s) have profile data`);
            } else {
              warn('Profile Data', 'No users have profile data yet');
            }
            
            // Check addresses
            db.get('SELECT COUNT(*) as count FROM addresses', (err, result) => {
              if (!err) {
                if (result.count > 0) {
                  console.log(`✅ ${result.count} address(es) found`);
                } else {
                  warn('Addresses', 'No addresses found (this is OK if none added yet)');
                }
                
                // Check payment methods
                db.get('SELECT COUNT(*) as count FROM payment_methods', (err, result) => {
                  if (!err) {
                    if (result.count > 0) {
                      console.log(`✅ ${result.count} payment method(s) found`);
                      
                      // Check encryption
                      db.get('SELECT card_number_encrypted, card_number_iv FROM payment_methods WHERE type = "card" LIMIT 1', (err, row) => {
                        if (!err && row) {
                          const isEncrypted = row.card_number_encrypted && row.card_number_iv && 
                                            row.card_number_encrypted.length > 20; // Encrypted data is longer
                          check('Payment data encryption', isEncrypted, 'Payment data may not be encrypted');
                        }
                      });
                    } else {
                      warn('Payment Methods', 'No payment methods found (this is OK if none added yet)');
                    }
                    
                    // Final summary
                    console.log('');
                    console.log('='.repeat(60));
                    console.log('📊 Verification Summary:');
                    console.log('='.repeat(60));
                    console.log(`✅ Passed: ${checks.passed}`);
                    console.log(`❌ Failed: ${checks.failed}`);
                    console.log(`⚠️  Warnings: ${checks.warnings}`);
                    console.log('');
                    
                    if (checks.failed === 0) {
                      console.log('🎉 All critical checks passed! Module 2 is properly set up.');
                    } else {
                      console.log('⚠️  Some checks failed. Please review and fix the issues above.');
                    }
                    
                    console.log('');
                    console.log('💡 Next Steps:');
                    console.log('   1. Test the frontend pages: /profile, /addresses, /payment-methods');
                    console.log('   2. Test API endpoints using the testing guide');
                    console.log('   3. Verify security features (encryption, validation)');
                    console.log('');
                    
                    db.close();
                    process.exit(checks.failed > 0 ? 1 : 0);
                  } else {
                    db.close();
                    process.exit(1);
                  }
                });
              } else {
                db.close();
                process.exit(1);
              }
            });
          });
        } else {
          warn('Users', 'No users found in database');
          db.close();
          process.exit(0);
        }
      } else {
        db.close();
        process.exit(1);
      }
    });
  });
});

