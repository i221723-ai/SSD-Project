const argon2 = require('argon2');
const validator = require('validator');
const crypto = require('crypto');

/**
 * Password hashing with Argon2id (64MB memory, GPU-resistant)
 */
const hashPassword = async (password) => {
  try {
    const hash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 65536, // 64MB
      timeCost: 3,
      parallelism: 1,
    });
    return hash;
  } catch (error) {
    throw new Error('Password hashing failed');
  }
};

/**
 * Verify password against Argon2id hash
 */
const verifyPassword = async (hash, password) => {
  try {
    return await argon2.verify(hash, password);
  } catch (error) {
    return false;
  }
};

/**
 * Validate password strength (12+ chars, mixed case, number, special)
 */
const validatePasswordStrength = (password) => {
  const errors = [];
  
  if (password.length < 12) {
    errors.push('Password must be at least 12 characters long');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Validate and sanitize email
 */
const validateEmail = (email) => {
  if (!email || typeof email !== 'string') {
    return { isValid: false, error: 'Email is required' };
  }
  
  const sanitized = validator.normalizeEmail(email);
  if (!sanitized || !validator.isEmail(sanitized)) {
    return { isValid: false, error: 'Invalid email format' };
  }
  
  return { isValid: true, email: sanitized };
};

/**
 * Sanitize input to prevent XSS
 */
const sanitizeInput = (input) => {
  if (typeof input !== 'string') return input;
  
  return validator.escape(input.trim());
};

/**
 * Generate OTP (6-digit)
 */
const generateOTP = () => {
  return crypto.randomInt(100000, 999999).toString();
};

/**
 * Generate secure random token
 */
const generateSecureToken = (length = 32) => {
  return crypto.randomBytes(length).toString('hex');
};

/**
 * Generate password reset token
 */
const generateResetToken = () => {
  return generateSecureToken(32);
};

/**
 * Validate password reset token expiration (1 hour)
 */
const isTokenExpired = (createdAt, expiryHours = 1) => {
  const expiryTime = new Date(createdAt);
  expiryTime.setHours(expiryTime.getHours() + expiryHours);
  return new Date() > expiryTime;
};

/**
 * Check if OTP is expired (15 minutes)
 */
const isOTPExpired = (createdAt, expiryMinutes = 15) => {
  const expiryTime = new Date(createdAt);
  expiryTime.setMinutes(expiryTime.getMinutes() + expiryMinutes);
  return new Date() > expiryTime;
};

/**
 * Get encryption key from environment or generate one
 */
const getEncryptionKey = () => {
  const key = process.env.ENCRYPTION_KEY || 'default-encryption-key-change-in-production-32-chars!!';
  // Ensure key is 32 bytes for AES-256
  return crypto.createHash('sha256').update(key).digest();
};

/**
 * Encrypt sensitive data (AES-256-CBC)
 */
const encryptData = (text) => {
  try {
    const key = getEncryptionKey();
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return {
      encrypted: encrypted,
      iv: iv.toString('hex')
    };
  } catch (error) {
    throw new Error('Encryption failed');
  }
};

/**
 * Decrypt sensitive data (AES-256-CBC)
 */
const decryptData = (encryptedData, ivHex) => {
  try {
    const key = getEncryptionKey();
    const iv = Buffer.from(ivHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
    let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (error) {
    throw new Error('Decryption failed');
  }
};

/**
 * Validate phone number
 */
const validatePhoneNumber = (phone) => {
  if (!phone || typeof phone !== 'string') {
    return { isValid: false, error: 'Phone number is required' };
  }
  
  // Remove common formatting characters
  const cleaned = phone.replace(/[\s\-\(\)]/g, '');
  
  // Check if it's a valid phone number (10-15 digits, may start with +)
  if (!/^\+?[1-9]\d{9,14}$/.test(cleaned)) {
    return { isValid: false, error: 'Invalid phone number format' };
  }
  
  return { isValid: true, phone: cleaned };
};

/**
 * Validate credit card number using Luhn algorithm
 */
const validateCreditCard = (cardNumber) => {
  if (!cardNumber || typeof cardNumber !== 'string') {
    return { isValid: false, error: 'Card number is required' };
  }
  
  // Remove spaces and dashes
  const cleaned = cardNumber.replace(/[\s\-]/g, '');
  
  // Check if it's all digits and correct length
  if (!/^\d{13,19}$/.test(cleaned)) {
    return { isValid: false, error: 'Invalid card number format' };
  }
  
  // Luhn algorithm
  let sum = 0;
  let isEven = false;
  
  for (let i = cleaned.length - 1; i >= 0; i--) {
    let digit = parseInt(cleaned[i]);
    
    if (isEven) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    
    sum += digit;
    isEven = !isEven;
  }
  
  if (sum % 10 !== 0) {
    return { isValid: false, error: 'Invalid card number (Luhn check failed)' };
  }
  
  return { isValid: true, cardNumber: cleaned };
};

/**
 * Detect credit card brand
 */
const detectCardBrand = (cardNumber) => {
  const cleaned = cardNumber.replace(/[\s\-]/g, '');
  
  if (/^4/.test(cleaned)) {
    return 'visa';
  } else if (/^5[1-5]/.test(cleaned)) {
    return 'mastercard';
  } else if (/^3[47]/.test(cleaned)) {
    return 'amex';
  } else if (/^6(?:011|5)/.test(cleaned)) {
    return 'discover';
  } else if (/^3[068]/.test(cleaned)) {
    return 'diners';
  } else if (/^35(?:2[89]|[3-8][0-9])/.test(cleaned)) {
    return 'jcb';
  }
  
  return 'unknown';
};

/**
 * Validate card expiry date (MM/YY or MM/YYYY)
 */
const validateExpiryDate = (expiry) => {
  if (!expiry || typeof expiry !== 'string') {
    return { isValid: false, error: 'Expiry date is required' };
  }
  
  const cleaned = expiry.replace(/[\s\/\-]/g, '');
  let month, year;
  
  if (cleaned.length === 4) {
    // MMYY format
    month = parseInt(cleaned.substring(0, 2));
    year = parseInt('20' + cleaned.substring(2, 4));
  } else if (cleaned.length === 6) {
    // MMYYYY format
    month = parseInt(cleaned.substring(0, 2));
    year = parseInt(cleaned.substring(2, 6));
  } else {
    return { isValid: false, error: 'Invalid expiry date format' };
  }
  
  if (month < 1 || month > 12) {
    return { isValid: false, error: 'Invalid month' };
  }
  
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return { isValid: false, error: 'Card has expired' };
  }
  
  return { isValid: true, month, year, formatted: `${String(month).padStart(2, '0')}/${String(year).substring(2)}` };
};

/**
 * Mask credit card number (show only last 4 digits)
 */
const maskCardNumber = (cardNumber) => {
  if (!cardNumber || cardNumber.length < 4) {
    return '****';
  }
  return '**** **** **** ' + cardNumber.slice(-4);
};

module.exports = {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  validateEmail,
  sanitizeInput,
  generateOTP,
  generateSecureToken,
  generateResetToken,
  isTokenExpired,
  isOTPExpired,
  encryptData,
  decryptData,
  validatePhoneNumber,
  validateCreditCard,
  detectCardBrand,
  validateExpiryDate,
  maskCardNumber,
};

