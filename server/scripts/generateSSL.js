/**
 * Generate self-signed SSL certificate for development
 * Run with: node scripts/generateSSL.js
 * 
 * For production, use Let's Encrypt or a proper CA
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const sslDir = path.join(__dirname, '..', 'ssl');
const keyPath = path.join(sslDir, 'server.key');
const certPath = path.join(sslDir, 'server.crt');

// Create ssl directory if it doesn't exist
if (!fs.existsSync(sslDir)) {
  fs.mkdirSync(sslDir, { recursive: true });
  console.log('✅ Created ssl directory');
}

// Check if certificates already exist
if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
  console.log('⚠️  SSL certificates already exist.');
  console.log(`   Key: ${keyPath}`);
  console.log(`   Cert: ${certPath}`);
  console.log('\n   To regenerate, delete these files first.\n');
  process.exit(0);
}

console.log('🔐 Generating self-signed SSL certificate for development...\n');

try {
  // Generate private key
  console.log('Generating private key...');
  execSync(
    `openssl genrsa -out "${keyPath}" 2048`,
    { stdio: 'inherit' }
  );

  // Generate certificate signing request and self-signed certificate
  console.log('Generating certificate...');
  execSync(
    `openssl req -new -x509 -key "${keyPath}" -out "${certPath}" -days 365 -subj "/C=US/ST=State/L=City/O=Organization/CN=localhost"`,
    { stdio: 'inherit' }
  );

  console.log('\n✅ SSL certificate generated successfully!');
  console.log(`\n   Key: ${keyPath}`);
  console.log(`   Cert: ${certPath}`);
  console.log('\n⚠️  NOTE: This is a self-signed certificate for development only.');
  console.log('   For production, use Let\'s Encrypt or a proper CA.\n');
} catch (error) {
  console.error('\n❌ Error generating SSL certificate:');
  console.error('   Make sure OpenSSL is installed on your system.');
  console.error('   Windows: Install OpenSSL from https://slproweb.com/products/Win32OpenSSL.html');
  console.error('   macOS: brew install openssl');
  console.error('   Linux: sudo apt-get install openssl\n');
  process.exit(1);
}

