/**
 * Generate strong random secrets for JWT and refresh tokens
 * Run with: node scripts/generateSecrets.js
 */

const crypto = require('crypto');

/**
 * Generate a cryptographically secure random secret
 * @param {number} length - Length of the secret in bytes (default: 32 = 64 hex chars)
 * @returns {string} - Hex-encoded secret
 */
const generateSecret = (length = 32) => {
  return crypto.randomBytes(length).toString('hex');
};

console.log('\n🔐 Generating Strong Security Secrets\n');
console.log('Copy these to your .env file:\n');
console.log('='.repeat(60));
console.log(`JWT_SECRET=${generateSecret(32)}`);
console.log(`REFRESH_TOKEN_SECRET=${generateSecret(32)}`);
console.log('='.repeat(60));
console.log('\n⚠️  IMPORTANT:');
console.log('  - Never commit these secrets to version control');
console.log('  - Store them securely in production (use secrets manager)');
console.log('  - Keep them separate from your codebase');
console.log('  - Rotate them periodically\n');

