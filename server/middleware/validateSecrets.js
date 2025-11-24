/**
 * JWT Secret Validation Middleware
 * Ensures strong secrets are used and fails on startup if weak/default secrets are detected
 */

const weakSecrets = [
  'your-secret-key-change-in-production',
  'secret',
  'password',
  '123456',
  'default',
  'changeme'
];

/**
 * Validate JWT secret strength
 * @param {string} secret - The secret to validate
 * @returns {Object} - Validation result
 */
const validateSecret = (secret) => {
  if (!secret) {
    return {
      isValid: false,
      error: 'JWT_SECRET is required and must be set in environment variables'
    };
  }

  // Check for weak/default secrets
  if (weakSecrets.includes(secret.toLowerCase())) {
    return {
      isValid: false,
      error: `JWT_SECRET cannot be a default or weak secret. Please generate a strong secret.`
    };
  }

  // Check minimum length (64 characters recommended)
  if (secret.length < 32) {
    return {
      isValid: false,
      error: `JWT_SECRET must be at least 32 characters long (recommended: 64+ characters). Current length: ${secret.length}`
    };
  }

  // Check for sufficient entropy (at least some variety in characters)
  const uniqueChars = new Set(secret).size;
  if (uniqueChars < 10) {
    return {
      isValid: false,
      error: 'JWT_SECRET must contain sufficient character variety for security'
    };
  }

  return {
    isValid: true
  };
};

/**
 * Validate all required secrets on startup
 * @param {Object} secrets - Object containing all secrets to validate
 * @throws {Error} - If any secret is invalid
 */
const validateSecrets = (secrets) => {
  const errors = [];
  
  if (secrets.JWT_SECRET) {
    const jwtValidation = validateSecret(secrets.JWT_SECRET);
    if (!jwtValidation.isValid) {
      errors.push(`JWT_SECRET: ${jwtValidation.error}`);
    }
  } else {
    errors.push('JWT_SECRET: Required environment variable is missing');
  }

  if (secrets.REFRESH_TOKEN_SECRET) {
    const refreshValidation = validateSecret(secrets.REFRESH_TOKEN_SECRET);
    if (!refreshValidation.isValid) {
      errors.push(`REFRESH_TOKEN_SECRET: ${refreshValidation.error}`);
    }
    
    // Ensure refresh token secret is different from JWT secret
    if (secrets.JWT_SECRET && secrets.REFRESH_TOKEN_SECRET === secrets.JWT_SECRET) {
      errors.push('REFRESH_TOKEN_SECRET: Must be different from JWT_SECRET');
    }
  }

  if (errors.length > 0) {
    console.error('\n❌ SECURITY ERROR: Invalid or missing secrets\n');
    errors.forEach(error => console.error(`  - ${error}`));
    console.error('\n💡 To generate strong secrets, run: node scripts/generateSecrets.js\n');
    throw new Error('Invalid secrets configuration. Application cannot start.');
  }

  console.log('✅ All secrets validated successfully');
};

module.exports = {
  validateSecret,
  validateSecrets
};

