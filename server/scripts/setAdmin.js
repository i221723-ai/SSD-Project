const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const readline = require('readline');

const dbPath = path.join(__dirname, '..', 'database', 'ecommerce.db');
const db = new sqlite3.Database(dbPath);

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

console.log('=== Set User as Admin ===\n');

// First, show all users
db.all('SELECT id, name, email, role FROM users ORDER BY id', [], (err, users) => {
  if (err) {
    console.error('Error fetching users:', err);
    db.close();
    process.exit(1);
  }

  if (users.length === 0) {
    console.log('No users found. Please register a user first.');
    db.close();
    process.exit(0);
  }

  console.log('Available users:');
  console.log('ID | Name | Email | Current Role');
  console.log('---|------|------|-------------');
  users.forEach(user => {
    console.log(`${user.id} | ${user.name || 'N/A'} | ${user.email} | ${user.role || 'customer'}`);
  });
  console.log('');

  rl.question('Enter the user ID to set as admin: ', (userId) => {
    const userIdInt = parseInt(userId);
    
    if (isNaN(userIdInt)) {
      console.error('Invalid user ID');
      db.close();
      rl.close();
      process.exit(1);
    }

    // Check if user exists
    db.get('SELECT id, email FROM users WHERE id = ?', [userIdInt], (err, user) => {
      if (err) {
        console.error('Error checking user:', err);
        db.close();
        rl.close();
        process.exit(1);
      }

      if (!user) {
        console.error('User not found');
        db.close();
        rl.close();
        process.exit(1);
      }

      // Set user role to admin in user_roles table
      db.run(
        'INSERT OR REPLACE INTO user_roles (user_id, role) VALUES (?, ?)',
        [userIdInt, 'admin'],
        (err) => {
          if (err) {
            console.error('Error setting admin role:', err);
            db.close();
            rl.close();
            process.exit(1);
          }

          // Also update the role in users table if it exists
          db.run(
            'UPDATE users SET role = ? WHERE id = ?',
            ['admin', userIdInt],
            (err) => {
              if (err) {
                console.log('Note: Could not update role in users table (this is okay if column doesn\'t exist)');
              }

              console.log(`\n✅ Successfully set user ${user.email} (ID: ${userIdInt}) as admin!`);
              console.log('You can now login with this account to access the admin dashboard.');
              db.close();
              rl.close();
              process.exit(0);
            }
          );
        }
      );
    });
  });
});

