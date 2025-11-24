require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const jwt = require('jsonwebtoken');
const https = require('https');
const http = require('http');

// Security utilities
const security = require('./utils/security');
const auditLogger = require('./utils/auditLogger');
const deviceTracker = require('./utils/deviceTracker');
const rbac = require('./utils/rbac');
const emailService = require('./utils/emailService');
const securityUtils = require('./utils/securityUtils');
const { validateSecrets } = require('./middleware/validateSecrets');
const { csrfProtection, csrfErrorHandler, getCsrfToken } = require('./middleware/csrf');
const { hstsMiddleware, httpsRedirect, certificatesExist, getSSLCertPaths } = require('./middleware/ssl');

// Validate secrets on startup (will throw error if invalid)
validateSecrets({
  JWT_SECRET: process.env.JWT_SECRET,
  REFRESH_TOKEN_SECRET: process.env.REFRESH_TOKEN_SECRET
});

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET; // No fallback - validation ensures it exists

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "https:", "data:"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));

// HSTS (HTTP Strict Transport Security) - Force HTTPS
app.use(hstsMiddleware);

// Cookie parser (required for CSRF)
app.use(cookieParser(process.env.COOKIE_SECRET || process.env.JWT_SECRET));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ 
  extended: true, 
  limit: '1mb',
  parameterLimit: 100 
}));

// Rate limiting (100 requests per 15 minutes per IP)
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/', limiter);

// Stricter rate limiting for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  handler: (req, res, options) => {
    res.status(options.statusCode || 429).json({
      error: 'Too many authentication attempts, please try again later.'
    });
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Database connection
const dbPath = path.join(__dirname, 'database', 'ecommerce.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database');
  }
});

// Initialize all database tables
const initDatabase = () => {
  // Enhanced Users table
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT DEFAULT 'customer',
    email_verified INTEGER DEFAULT 0,
    email_verified_at DATETIME,
    is_active INTEGER DEFAULT 1,
    failed_login_attempts INTEGER DEFAULT 0,
    locked_until DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Email verification OTP table
  db.run(`CREATE TABLE IF NOT EXISTS email_verifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    email TEXT NOT NULL,
    otp TEXT NOT NULL,
    expires_at DATETIME NOT NULL,
    verified INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);

  // Pending registrations (user not created until OTP verified)
  db.run(`CREATE TABLE IF NOT EXISTS pending_registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME NOT NULL
  )`);

  // Migrate email_verifications table if needed (make user_id nullable)
  db.all("PRAGMA table_info(email_verifications)", (err, columns) => {
    if (!err && columns) {
      const userIdColumn = columns.find(c => c.name === 'user_id');
      if (userIdColumn && userIdColumn.notnull) {
        console.log('Migrating email_verifications table (making user_id nullable)...');
        // SQLite doesn't support ALTER COLUMN, so we need to recreate the table
        db.exec(`
          BEGIN TRANSACTION;
          CREATE TABLE email_verifications_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            email TEXT NOT NULL,
            otp TEXT NOT NULL,
            expires_at DATETIME NOT NULL,
            verified INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
          );
          INSERT INTO email_verifications_new SELECT * FROM email_verifications;
          DROP TABLE email_verifications;
          ALTER TABLE email_verifications_new RENAME TO email_verifications;
          COMMIT;
        `, (err) => {
          if (err) {
            console.error('Migration error:', err);
          } else {
            console.log('✅ email_verifications table migrated successfully');
          }
        });
      }
    }
  });

  // Password reset tokens table
  db.run(`CREATE TABLE IF NOT EXISTS password_resets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token TEXT UNIQUE NOT NULL,
    expires_at DATETIME NOT NULL,
    used INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);

  // Sessions table
  db.run(`CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token TEXT UNIQUE NOT NULL,
    device_id TEXT,
    ip_address TEXT,
    user_agent TEXT,
    expires_at DATETIME NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);

  // Products table
  db.run(`CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    price REAL NOT NULL,
    description TEXT,
    category TEXT,
    image TEXT,
    rating_rate REAL DEFAULT 0,
    rating_count INTEGER DEFAULT 0,
    stock_quantity INTEGER DEFAULT 0,
    featured INTEGER DEFAULT 0,
    approved INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  
  // Add columns if they don't exist (for existing databases)
  db.run(`ALTER TABLE products ADD COLUMN stock_quantity INTEGER DEFAULT 0`, () => {});
  db.run(`ALTER TABLE products ADD COLUMN featured INTEGER DEFAULT 0`, () => {});
  db.run(`ALTER TABLE products ADD COLUMN approved INTEGER DEFAULT 1`, () => {});

  // Cart table
  db.run(`CREATE TABLE IF NOT EXISTS cart (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    product_id INTEGER NOT NULL,
    quantity INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  )`);

  // Orders table
  db.run(`CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    total_amount REAL NOT NULL,
    shipping_address TEXT,
    payment_method TEXT,
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);
  
  // Add updated_at column if it doesn't exist
  db.run(`ALTER TABLE orders ADD COLUMN updated_at DATETIME DEFAULT CURRENT_TIMESTAMP`, () => {});

  // Order items table
  db.run(`CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    price REAL NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  )`);

  // User settings table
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
  )`);

  // Addresses table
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
  )`);

  // Payment methods table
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
  )`);

  // Account deletion requests table
  db.run(`CREATE TABLE IF NOT EXISTS account_deletion_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    reason TEXT,
    requested_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    scheduled_deletion_date DATETIME,
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'cancelled', 'completed')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`);

  // System settings table
  db.run(`CREATE TABLE IF NOT EXISTS system_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(category, key)
  )`);

  // Create indexes
  db.run(`CREATE INDEX IF NOT EXISTS idx_addresses_user_id ON addresses(user_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_payment_methods_user_id ON payment_methods(user_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_system_settings_category ON system_settings(category)`);

  // Initialize security tables
  auditLogger.initAuditLog();
  deviceTracker.initDevices();
  deviceTracker.initLoginHistory();
  
  // Set database instance for RBAC before initialization
  rbac.setDatabase(db);
  rbac.initRBAC((err) => {
    if (err) {
      console.error('Error initializing RBAC:', err);
    } else {
      console.log('RBAC tables initialized');
    }
  });

  // Initialize security utilities (account lockout, refresh tokens)
  securityUtils.setDatabase(db);
  securityUtils.initAccountLockout();
  securityUtils.initRefreshTokens();

  console.log('Database tables initialized');
};

// Initialize database on startup
initDatabase();

// Initialize email service
emailService.initEmailService();

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    auditLogger.logEvent({
      action: 'AUTH_ATTEMPT',
      ipAddress: auditLogger.getClientIP(req),
      userAgent: auditLogger.getUserAgent(req),
      status: 'failed',
      errorMessage: 'No token provided'
    });
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      auditLogger.logEvent({
        action: 'AUTH_ATTEMPT',
        ipAddress: auditLogger.getClientIP(req),
        userAgent: auditLogger.getUserAgent(req),
        status: 'failed',
        errorMessage: 'Invalid or expired token'
      });
      return res.status(403).json({ error: 'Invalid or expired token' });
    }

    // Verify session exists
    db.get('SELECT * FROM sessions WHERE user_id = ? AND token = ? AND expires_at > datetime("now")', 
      [user.id, token], (err, session) => {
        if (err || !session) {
          return res.status(403).json({ error: 'Session expired or invalid' });
        }
        req.user = user;
        next();
      });
  });
};

// ==================== CSRF TOKEN ENDPOINT ====================

// Get CSRF token (must be called before any state-changing operations)
app.get('/api/csrf-token', csrfProtection, (req, res) => {
  res.json({ 
    csrfToken: getCsrfToken(req),
    message: 'CSRF token generated successfully'
  });
});

// ==================== AUTH ROUTES ====================

// Register with enhanced security
app.post('/api/auth/register', authLimiter, csrfProtection, async (req, res) => {
  const ipAddress = auditLogger.getClientIP(req);
  const userAgent = auditLogger.getUserAgent(req);
  
  let { name, email, password, passwordConfirmation, captchaToken } = req.body;

  // Input validation and sanitization
  if (!name || !email || !password) {
    auditLogger.logEvent({
      action: 'SIGNUP_ATTEMPT',
      ipAddress,
      userAgent,
      status: 'failed',
      errorMessage: 'Missing required fields'
    });
    return res.status(400).json({ error: 'All fields are required' });
  }

  // Sanitize inputs
  name = security.sanitizeInput(name);
  email = security.validateEmail(email);
  
  if (!email.isValid) {
    auditLogger.logEvent({
      action: 'SIGNUP_ATTEMPT',
      ipAddress,
      userAgent,
      status: 'failed',
      errorMessage: 'Invalid email format'
    });
    return res.status(400).json({ error: email.error });
  }

  // Password confirmation check
  if (!passwordConfirmation || password !== passwordConfirmation) {
    auditLogger.logEvent({
      action: 'SIGNUP_ATTEMPT',
      ipAddress,
      userAgent,
      status: 'failed',
      errorMessage: 'Passwords do not match'
    });
    return res.status(400).json({ error: 'Passwords do not match' });
  }

  // Password strength validation
  const passwordValidation = security.validatePasswordStrength(password);
  if (!passwordValidation.isValid) {
    auditLogger.logEvent({
      action: 'SIGNUP_ATTEMPT',
      ipAddress,
      userAgent,
      status: 'failed',
      errorMessage: 'Weak password'
    });
    return res.status(400).json({ error: 'Weak password', details: passwordValidation.errors });
  }

  // CAPTCHA verification (placeholder - integrate with actual CAPTCHA service)
  // if (!captchaToken || !verifyCaptcha(captchaToken)) {
  //   return res.status(400).json({ error: 'CAPTCHA verification failed' });
  // }

  try {
    // Check if user already exists
    db.get('SELECT * FROM users WHERE email = ?', [email.email], async (err, user) => {
      if (err) {
        auditLogger.logEvent({
          action: 'SIGNUP_ATTEMPT',
          ipAddress,
          userAgent,
          status: 'error',
          errorMessage: 'Database error'
        });
        return res.status(500).json({ error: 'Database error' });
      }
      if (user) {
        auditLogger.logEvent({
          action: 'SIGNUP_ATTEMPT',
          ipAddress,
          userAgent,
          status: 'failed',
          errorMessage: 'User already exists'
        });
        return res.status(400).json({ error: 'User already exists' });
      }

      // Hash password with Argon2id
      const hashedPassword = await security.hashPassword(password);

      // Generate OTP for email verification
      const otp = security.generateOTP();
      const otpExpiresAt = new Date();
      otpExpiresAt.setMinutes(otpExpiresAt.getMinutes() + 15);

      // Registration expires in 24 hours if not verified
      const registrationExpiresAt = new Date();
      registrationExpiresAt.setHours(registrationExpiresAt.getHours() + 24);

      // Clean up ANY pending registrations for this email first (expired or not)
      db.run('DELETE FROM pending_registrations WHERE email = ?', [email.email], async (deleteErr) => {
        if (deleteErr) {
          console.error('Error cleaning up pending registration:', deleteErr);
          // Continue anyway
        }

        // Store PENDING registration (user not created yet)
        db.run(
          'INSERT INTO pending_registrations (email, name, password_hash, expires_at) VALUES (?, ?, ?, ?)',
          [email.email, name, hashedPassword, registrationExpiresAt.toISOString()],
          async function(err) {
          if (err) {
            console.error('Database INSERT error:', err);
            auditLogger.logEvent({
              action: 'SIGNUP_ATTEMPT',
              ipAddress,
              userAgent,
              status: 'error',
              errorMessage: `Error creating pending registration: ${err.message}`
            });
            return res.status(500).json({ 
              error: 'Error registering user',
              details: process.env.NODE_ENV === 'development' ? err.message : undefined
            });
          }

          const pendingRegistrationId = this.lastID;

          // Create OTP record (linked to pending registration via email)
          db.run(
            'INSERT INTO email_verifications (user_id, email, otp, expires_at) VALUES (?, ?, ?, ?)',
            [null, email.email, otp, otpExpiresAt.toISOString()],
            async (err) => {
              if (err) {
                console.error('Error creating OTP:', err);
              } else {
                // Send OTP email
                await emailService.sendOTPEmail(email.email, otp);
                if (process.env.NODE_ENV !== 'production') {
                  console.log('Registration OTP:', otp, 'for', email.email);
                }
              }
            }
          );

          // Audit log
          auditLogger.logEvent({
            action: 'SIGNUP_INITIATED',
            ipAddress,
            userAgent,
            status: 'success',
            errorMessage: `Pending registration for ${email.email}`
          });

          // Return success with email (but NO userId yet - user doesn't exist)
          res.status(201).json({
            message: 'Registration initiated. Please verify your email to complete registration.',
            emailVerificationRequired: true,
            user: { email: email.email, name }
          });
          }
        );
      });
    });
  } catch (error) {
    auditLogger.logEvent({
      action: 'SIGNUP_ATTEMPT',
      ipAddress,
      userAgent,
      status: 'error',
      errorMessage: error.message
    });
    res.status(500).json({ error: 'Server error' });
  }
});

// Verify email with OTP
app.post('/api/auth/verify-email', csrfProtection, async (req, res) => {
  let { otp, email } = req.body;
  const ipAddress = auditLogger.getClientIP(req);

  if (!otp || !email) {
    return res.status(400).json({ error: 'OTP and email are required' });
  }

  // Normalize OTP (remove whitespace, convert to string)
  otp = String(otp).trim();
  
  // Validate OTP format (6 digits)
  if (!/^\d{6}$/.test(otp)) {
    return res.status(400).json({ error: 'OTP must be 6 digits' });
  }

  // Verify OTP exists for this email
  db.get(
    'SELECT * FROM email_verifications WHERE email = ? AND otp = ? AND verified = 0 ORDER BY created_at DESC LIMIT 1',
    [email, otp],
    (err, verification) => {
      if (err) {
        console.error('Database error checking OTP:', err);
        auditLogger.logEvent({
          action: 'EMAIL_VERIFICATION',
          ipAddress,
          status: 'error',
          errorMessage: 'Database error'
        });
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (!verification) {
        auditLogger.logEvent({
          action: 'EMAIL_VERIFICATION',
          ipAddress,
          status: 'failed',
          errorMessage: 'Invalid OTP'
        });
        return res.status(400).json({ error: 'Invalid OTP' });
      }

      // Check if OTP is expired
      const expiresAt = new Date(verification.expires_at);
      const now = new Date();
      
      if (now > expiresAt) {
        auditLogger.logEvent({
          action: 'EMAIL_VERIFICATION',
          ipAddress,
          status: 'failed',
          errorMessage: 'OTP expired'
        });
        return res.status(400).json({ error: 'OTP has expired' });
      }

      // OTP is valid - now fetch pending registration and CREATE the user
      db.get(
        'SELECT * FROM pending_registrations WHERE email = ? AND expires_at > datetime("now")',
        [email],
        async (err, pending) => {
          if (err || !pending) {
            auditLogger.logEvent({
              action: 'EMAIL_VERIFICATION',
              ipAddress,
              status: 'failed',
              errorMessage: 'Pending registration not found or expired'
            });
            return res.status(400).json({ error: 'Registration expired. Please register again.' });
          }

          // CREATE the actual user (this is the ONLY time users are created)
          db.run(
            'INSERT INTO users (name, email, password, role, email_verified, email_verified_at) VALUES (?, ?, ?, ?, 1, CURRENT_TIMESTAMP)',
            [pending.name, pending.email, pending.password_hash, 'customer'],
            async function(err) {
              if (err) {
                console.error('Error creating user:', err);
                auditLogger.logEvent({
                  action: 'EMAIL_VERIFICATION',
                  ipAddress,
                  status: 'error',
                  errorMessage: 'Error creating user'
                });
                return res.status(500).json({ error: 'Error completing registration' });
              }

              const userId = this.lastID;

              // Set default role
              setTimeout(() => {
                rbac.setUserRole(userId, 'customer', (err) => {
                  if (err) console.error('Error setting user role:', err);
                });
              }, 500);

              // Mark OTP as verified
              db.run(
                'UPDATE email_verifications SET verified = 1, user_id = ? WHERE email = ? AND otp = ?',
                [userId, email, otp],
                (err) => {
                  if (err) console.error('Error marking OTP verified:', err);
                }
              );

              // Delete the pending registration
              db.run(
                'DELETE FROM pending_registrations WHERE email = ?',
                [email],
                (err) => {
                  if (err) console.error('Error deleting pending registration:', err);
                }
              );

              auditLogger.logEvent({
                userId,
                action: 'EMAIL_VERIFICATION',
                ipAddress,
                status: 'success'
              });

              // Generate JWT token
              const token = jwt.sign(
                { id: userId, email: pending.email },
                JWT_SECRET,
                { expiresIn: '1h' }
              );

              // Create session
              const sessionExpires = new Date();
              sessionExpires.setHours(sessionExpires.getHours() + 1);
              
              db.run(
                'INSERT INTO sessions (user_id, token, ip_address, user_agent, expires_at) VALUES (?, ?, ?, ?, ?)',
                [userId, token, null, req.get('user-agent'), sessionExpires.toISOString()],
                (err) => {
                  if (err) console.error('Session creation error:', err);
                }
              );

              res.json({ 
                message: 'Email verified successfully. Registration complete!',
                token,
                user: { id: userId, name: pending.name, email: pending.email }
              });
            }
          );
        }
      );
    }
  );
});

// Resend OTP
app.post('/api/auth/resend-otp', csrfProtection, async (req, res) => {
  const { email } = req.body;
  const ipAddress = auditLogger.getClientIP(req);

  if (!email) {
    return res.status(400).json({ error: 'Email is required' });
  }

  // Check that pending registration exists
  db.get(
    'SELECT * FROM pending_registrations WHERE email = ? AND expires_at > datetime("now")',
    [email],
    async (err, pending) => {
      if (err || !pending) {
        return res.status(400).json({ error: 'Registration expired. Please register again.' });
      }

      const otp = security.generateOTP();
      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + 15);

      db.run(
        'INSERT INTO email_verifications (user_id, email, otp, expires_at) VALUES (?, ?, ?, ?)',
        [null, email, otp, expiresAt.toISOString()],
        async (err) => {
          if (err) {
            return res.status(500).json({ error: 'Error generating OTP' });
          }

          await emailService.sendOTPEmail(email, otp);
          
          if (process.env.NODE_ENV !== 'production') {
            console.log('Resend OTP:', otp, 'for', email);
          }

          auditLogger.logEvent({
            action: 'OTP_RESEND',
            ipAddress,
            status: 'success'
          });

          res.json({ message: 'OTP sent successfully' });
        }
      );
    }
  );
});

// Login with enhanced security
app.post('/api/auth/login', authLimiter, csrfProtection, async (req, res) => {
  const ipAddress = auditLogger.getClientIP(req);
  const userAgent = auditLogger.getUserAgent(req);
  const { email, password } = req.body;

  if (!email || !password) {
    auditLogger.logEvent({
      action: 'LOGIN_ATTEMPT',
      ipAddress,
      userAgent,
      status: 'failed',
      errorMessage: 'Missing credentials'
    });
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const emailValidation = security.validateEmail(email);
  if (!emailValidation.isValid) {
    return res.status(400).json({ error: 'Invalid email format' });
  }

  db.get('SELECT * FROM users WHERE email = ?', [emailValidation.email], async (err, user) => {
    if (err) {
      auditLogger.logEvent({
        action: 'LOGIN_ATTEMPT',
        ipAddress,
        userAgent,
        status: 'error',
        errorMessage: 'Database error'
      });
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (!user) {
      auditLogger.logEvent({
        action: 'LOGIN_ATTEMPT',
        ipAddress,
        userAgent,
        status: 'failed',
        errorMessage: 'User not found'
      });
      deviceTracker.recordLogin(null, null, ipAddress, userAgent, 'failed', 'Invalid credentials', () => {});
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check if account is locked
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      auditLogger.logEvent({
        userId: user.id,
        action: 'LOGIN_ATTEMPT',
        ipAddress,
        userAgent,
        status: 'failed',
        errorMessage: 'Account locked'
      });
      return res.status(403).json({ error: 'Account is temporarily locked due to too many failed attempts' });
    }

    // Reset failed attempts if lockout has expired
    if (user.locked_until && new Date(user.locked_until) <= new Date()) {
      db.run('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?', [user.id]);
    }

    // Verify password with Argon2id
    const isValidPassword = await security.verifyPassword(user.password, password);
    
    if (!isValidPassword) {
      // Increment failed attempts
      const failedAttempts = (user.failed_login_attempts || 0) + 1;
      let lockedUntil = null;
      
      // Lock account after 5 failed attempts for 1 minute
      if (failedAttempts >= 5) {
        lockedUntil = new Date();
        lockedUntil.setMinutes(lockedUntil.getMinutes() + 1);
      }

      db.run(
        'UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE id = ?',
        [failedAttempts, lockedUntil ? lockedUntil.toISOString() : null, user.id]
      );

      auditLogger.logEvent({
        userId: user.id,
        action: 'LOGIN_ATTEMPT',
        ipAddress,
        userAgent,
        status: 'failed',
        errorMessage: 'Invalid password'
      });
      
      deviceTracker.recordLogin(user.id, null, ipAddress, userAgent, 'failed', 'Invalid password', () => {});
      
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Reset failed attempts
    db.run('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?', [user.id]);

    // Check if email is verified (security requirement)
    if (!user.email_verified) {
      auditLogger.logEvent({
        userId: user.id,
        action: 'LOGIN_ATTEMPT',
        ipAddress,
        userAgent,
        status: 'failed',
        errorMessage: 'Email not verified'
      });
      return res.status(403).json({ 
        error: 'Please verify your email before logging in',
        emailVerificationRequired: true 
      });
    }

    // Track device
    deviceTracker.trackDevice(user.id, userAgent, ipAddress, (err, device) => {
      if (err) console.error('Device tracking error:', err);

      // Generate JWT token (1 hour expiration)
      const token = jwt.sign(
        { id: user.id, email: user.email },
        JWT_SECRET,
        { expiresIn: '1h' }
      );

      // Generate refresh token (7 days expiration)
      const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET;
      const refreshToken = jwt.sign(
        { id: user.id, email: user.email },
        REFRESH_TOKEN_SECRET,
        { expiresIn: '7d' }
      );

      // Store refresh token in database
      const refreshExpiresAt = new Date();
      refreshExpiresAt.setDate(refreshExpiresAt.getDate() + 7);
      securityUtils.storeRefreshToken(user.id, refreshToken, refreshExpiresAt.toISOString(), (err) => {
        if (err) console.error('Error storing refresh token:', err);
      });

      // Create session
      const sessionExpires = new Date();
      sessionExpires.setHours(sessionExpires.getHours() + 1);
      
      db.run(
        'INSERT INTO sessions (user_id, token, device_id, ip_address, user_agent, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
        [user.id, token, device?.deviceId || null, ipAddress, userAgent, sessionExpires.toISOString()],
        (err) => {
          if (err) console.error('Session creation error:', err);
        }
      );

      // Record login history
      deviceTracker.recordLogin(user.id, device?.deviceId || null, ipAddress, userAgent, 'success', null, () => {});

      // Audit log
      auditLogger.logEvent({
        userId: user.id,
        action: 'LOGIN_SUCCESS',
        ipAddress,
        userAgent,
        status: 'success'
      });

      res.json({
        message: 'Login successful',
        token,
        refreshToken,
        user: { id: user.id, name: user.name, email: user.email, role: user.role }
      });
    });
  });
});

// Refresh JWT token
app.post('/api/auth/refresh', securityUtils.otpLimiter, csrfProtection, (req, res) => {
  const { refreshToken } = req.body;
  
  if (!refreshToken) {
    return res.status(400).json({ error: 'Refresh token is required' });
  }

  try {
    const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET;
    if (!REFRESH_TOKEN_SECRET) {
      throw new Error('Refresh token secret not configured');
    }

    // Verify refresh token
    const decoded = jwt.verify(refreshToken, REFRESH_TOKEN_SECRET);
    
    // Check if token is in database and not revoked
    securityUtils.validateRefreshToken(decoded.id, refreshToken, (err, isValid) => {
      if (err || !isValid) {
        auditLogger.logEvent({
          userId: decoded.id,
          action: 'TOKEN_REFRESH',
          status: 'failed',
          errorMessage: 'Invalid refresh token'
        });
        return res.status(401).json({ error: 'Invalid refresh token' });
      }

      // Generate new JWT token (1 hour)
      const newToken = jwt.sign(
        { id: decoded.id, email: decoded.email },
        JWT_SECRET,
        { expiresIn: '1h' }
      );

      // Generate new refresh token (7 days)
      const newRefreshToken = jwt.sign(
        { id: decoded.id, email: decoded.email },
        REFRESH_TOKEN_SECRET,
        { expiresIn: '7d' }
      );

      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      // Store new refresh token
      securityUtils.storeRefreshToken(decoded.id, newRefreshToken, expiresAt.toISOString(), (err) => {
        if (err) {
          console.error('Error storing refresh token:', err);
          return res.status(500).json({ error: 'Token refresh failed' });
        }

        auditLogger.logEvent({
          userId: decoded.id,
          action: 'TOKEN_REFRESH',
          status: 'success'
        });

        res.json({
          message: 'Token refreshed successfully',
          token: newToken,
          refreshToken: newRefreshToken
        });
      });
    });
  } catch (err) {
    auditLogger.logEvent({
      action: 'TOKEN_REFRESH',
      status: 'failed',
      errorMessage: err.message
    });
    res.status(401).json({ error: 'Token refresh failed: ' + err.message });
  }
});

// Logout
app.post('/api/auth/logout', authenticateToken, csrfProtection, (req, res) => {
  const userId = req.user.id;
  const token = req.headers['authorization']?.split(' ')[1];
  const ipAddress = auditLogger.getClientIP(req);

  // Invalidate session
  db.run('DELETE FROM sessions WHERE user_id = ? AND token = ?', [userId, token], (err) => {
    if (err) {
      console.error('Session deletion error:', err);
    }

    // Revoke all refresh tokens for this user
    securityUtils.revokeAllUserTokens(userId, (err) => {
      if (err) {
        console.error('Error revoking refresh tokens:', err);
      }
    });

    auditLogger.logEvent({
      userId,
      action: 'LOGOUT',
      ipAddress,
      status: 'success'
    });

    res.json({ message: 'Logged out successfully' });
  });
});

// Password reset request
app.post('/api/auth/forgot-password', authLimiter, csrfProtection, async (req, res) => {
  const { email } = req.body;
  const ipAddress = auditLogger.getClientIP(req);
  const userAgent = auditLogger.getUserAgent(req);

  const emailValidation = security.validateEmail(email);
  if (!emailValidation.isValid) {
    return res.status(400).json({ error: 'Invalid email format' });
  }

  db.get('SELECT * FROM users WHERE email = ?', [emailValidation.email], async (err, user) => {
    if (err || !user) {
      // Don't reveal if user exists
      return res.json({ message: 'If the email exists, a password reset link has been sent' });
    }

    const resetToken = security.generateResetToken();
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 1);

    db.run(
      'INSERT INTO password_resets (user_id, token, expires_at) VALUES (?, ?, ?)',
      [user.id, resetToken, expiresAt.toISOString()],
      async (err) => {
        if (err) {
          return res.status(500).json({ error: 'Error creating reset token' });
        }

        const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password`;
        await emailService.sendPasswordResetEmail(user.email, resetToken, resetUrl);

        auditLogger.logEvent({
          userId: user.id,
          action: 'PASSWORD_RESET_REQUEST',
          ipAddress,
          userAgent,
          status: 'success'
        });

        res.json({ message: 'If the email exists, a password reset link has been sent' });
      }
    );
  });
});

// Password reset
app.post('/api/auth/reset-password', authLimiter, csrfProtection, async (req, res) => {
  const { token, newPassword, passwordConfirmation } = req.body;
  const ipAddress = auditLogger.getClientIP(req);
  const userAgent = auditLogger.getUserAgent(req);

  if (!token || !newPassword) {
    return res.status(400).json({ error: 'Token and new password are required' });
  }

  // Debug: Log the token being checked (first 20 chars only for security)
  if (process.env.NODE_ENV !== 'production') {
    console.log('Password Reset Request:', {
      tokenPrefix: token ? token.substring(0, 20) + '...' : 'missing',
      tokenLength: token ? token.length : 0,
      hasNewPassword: !!newPassword,
      hasPasswordConfirmation: !!passwordConfirmation
    });
  }

  if (newPassword !== passwordConfirmation) {
    return res.status(400).json({ error: 'Passwords do not match' });
  }

  const passwordValidation = security.validatePasswordStrength(newPassword);
  if (!passwordValidation.isValid) {
    return res.status(400).json({ error: 'Weak password', details: passwordValidation.errors });
  }

  db.get('SELECT * FROM password_resets WHERE token = ? AND used = 0', [token], async (err, reset) => {
    if (err) {
      console.error('Database error checking reset token:', err);
      auditLogger.logEvent({
        action: 'PASSWORD_RESET',
        ipAddress,
        userAgent,
        status: 'error',
        errorMessage: 'Database error'
      });
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (!reset) {
      auditLogger.logEvent({
        action: 'PASSWORD_RESET',
        ipAddress,
        userAgent,
        status: 'failed',
        errorMessage: 'Invalid reset token'
      });
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    // Check if token is expired (compare with stored expires_at)
    // Handle SQLite date format - it might return as string in different formats
    let expiresAtTimestamp;
    try {
      let expiresAt;
      // Try parsing as ISO string first
      expiresAt = new Date(reset.expires_at);
      
      // If invalid date, try parsing as SQLite datetime format
      if (isNaN(expiresAt.getTime())) {
        // SQLite might return as "YYYY-MM-DD HH:MM:SS" format
        expiresAt = new Date(reset.expires_at.replace(' ', 'T') + 'Z');
      }
      
      // If still invalid, try without Z (local time)
      if (isNaN(expiresAt.getTime())) {
        expiresAt = new Date(reset.expires_at.replace(' ', 'T'));
      }
      
      // If still invalid, log error
      if (isNaN(expiresAt.getTime())) {
        console.error('Invalid expires_at format:', reset.expires_at);
        return res.status(500).json({ error: 'Invalid token expiration format' });
      }
      
      // Use timestamp (milliseconds) for comparison to avoid timezone issues
      expiresAtTimestamp = expiresAt.getTime();
    } catch (error) {
      console.error('Error parsing expires_at:', error, reset.expires_at);
      return res.status(500).json({ error: 'Error parsing token expiration' });
    }
    
    const nowTimestamp = Date.now();

    // Debug logging in development
    if (process.env.NODE_ENV !== 'production') {
      const expiresAt = new Date(expiresAtTimestamp);
      const now = new Date(nowTimestamp);
      console.log('Password Reset Token Verification Debug:', {
        token: token.substring(0, 10) + '...',
        expiresAtRaw: reset.expires_at,
        expiresAtParsed: expiresAt.toISOString(),
        expiresAtTimestamp: expiresAtTimestamp,
        now: now.toISOString(),
        nowTimestamp: nowTimestamp,
        isExpired: nowTimestamp > expiresAtTimestamp,
        timeDifference: nowTimestamp - expiresAtTimestamp,
        timeRemaining: Math.round((expiresAtTimestamp - nowTimestamp) / 1000 / 60) + ' minutes',
        timeRemainingSeconds: Math.round((expiresAtTimestamp - nowTimestamp) / 1000)
      });
    }

    if (nowTimestamp > expiresAtTimestamp) {
      auditLogger.logEvent({
        userId: reset.user_id,
        action: 'PASSWORD_RESET',
        ipAddress,
        userAgent,
        status: 'failed',
        errorMessage: 'Reset token expired'
      });
      return res.status(400).json({
        error: 'Reset token has expired',
        details: process.env.NODE_ENV !== 'production' ? {
          expiresAt: expiresAt.toISOString(),
          now: now.toISOString()
        } : undefined
      });
    }

    // Hash new password
    const hashedPassword = await security.hashPassword(newPassword);

    // Update password
    db.run(
      'UPDATE users SET password = ?, failed_login_attempts = 0, locked_until = NULL WHERE id = ?',
      [hashedPassword, reset.user_id],
      (err) => {
        if (err) {
          return res.status(500).json({ error: 'Error updating password' });
        }

        // Mark token as used
        db.run('UPDATE password_resets SET used = 1 WHERE id = ?', [reset.id]);

        // Invalidate all sessions
        db.run('DELETE FROM sessions WHERE user_id = ?', [reset.user_id]);

        auditLogger.logEvent({
          userId: reset.user_id,
          action: 'PASSWORD_RESET',
          ipAddress,
          userAgent,
          status: 'success'
        });

        res.json({ message: 'Password reset successfully' });
      }
    );
  });
});

// Get user devices
app.get('/api/auth/devices', authenticateToken, (req, res) => {
  const userId = req.user.id;
  
  deviceTracker.getUserDevices(userId, (err, devices) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching devices' });
    }
    res.json(devices);
  });
});

// Get login history
app.get('/api/auth/login-history', authenticateToken, (req, res) => {
  const userId = req.user.id;
  const limit = parseInt(req.query.limit) || 50;
  
  deviceTracker.getUserLoginHistory(userId, limit, (err, history) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching login history' });
    }
    res.json(history);
  });
});

// ==================== PROFILE MANAGEMENT ROUTES ====================

// Get user profile
app.get('/api/profile', authenticateToken, (req, res) => {
  const userId = req.user.id;
  const ipAddress = auditLogger.getClientIP(req);
  
  db.get('SELECT id, name, email, first_name, last_name, phone, date_of_birth, profile_picture, bio, email_verified, created_at FROM users WHERE id = ?', [userId], (err, user) => {
    if (err) {
      auditLogger.logEvent({
        userId,
        action: 'PROFILE_VIEW',
        ipAddress,
        status: 'error',
        errorMessage: 'Database error'
      });
      return res.status(500).json({ error: 'Error fetching profile' });
    }
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Get user role
    rbac.getUserRole(userId, (err, role) => {
      if (err) {
        console.error('Error fetching role:', err);
        role = 'customer'; // Default role
      }
      
      // Get user settings
      db.get('SELECT * FROM user_settings WHERE user_id = ?', [userId], (err, settings) => {
        if (err) {
          console.error('Error fetching settings:', err);
        }
        
        auditLogger.logEvent({
          userId,
          action: 'PROFILE_VIEW',
          ipAddress,
          status: 'success'
        });
        
        res.json({
          ...user,
          role: role || 'customer',
          settings: settings || {
            email_notifications: 1,
            sms_notifications: 0,
            marketing_emails: 0,
            privacy_profile_visible: 1,
            privacy_show_email: 0,
            privacy_show_phone: 0
          }
        });
      });
    });
  });
});

// Update user profile
app.put('/api/profile', authenticateToken, csrfProtection, async (req, res) => {
  const userId = req.user.id;
  const ipAddress = auditLogger.getClientIP(req);
  const userAgent = auditLogger.getUserAgent(req);
  
  let { firstName, lastName, phone, dateOfBirth, profilePicture, bio } = req.body;
  
  // Convert empty strings to undefined/null
  if (firstName === '') firstName = undefined;
  if (lastName === '') lastName = undefined;
  if (phone === '') phone = undefined;
  if (dateOfBirth === '') dateOfBirth = undefined;
  if (profilePicture === '') profilePicture = undefined;
  if (bio === '') bio = undefined;
  
  // Sanitize inputs
  if (firstName) firstName = security.sanitizeInput(firstName);
  if (lastName) lastName = security.sanitizeInput(lastName);
  if (bio) bio = security.sanitizeInput(bio);
  if (profilePicture) profilePicture = security.sanitizeInput(profilePicture);
  
  // Validate phone number if provided
  if (phone) {
    const phoneValidation = security.validatePhoneNumber(phone);
    if (!phoneValidation.isValid) {
      return res.status(400).json({ error: phoneValidation.error });
    }
    phone = phoneValidation.phone;
  }
  
  // Validate date of birth if provided
  if (dateOfBirth) {
    const dob = new Date(dateOfBirth);
    if (isNaN(dob.getTime())) {
      return res.status(400).json({ error: 'Invalid date of birth' });
    }
    // Check if date is in the future
    if (dob > new Date()) {
      return res.status(400).json({ error: 'Date of birth cannot be in the future' });
    }
    // Check if user is at least 13 years old
    const age = new Date().getFullYear() - dob.getFullYear();
    if (age < 13) {
      return res.status(400).json({ error: 'You must be at least 13 years old' });
    }
  }
  
  const updates = [];
  const values = [];
  
  if (firstName !== undefined) {
    updates.push('first_name = ?');
    values.push(firstName);
  }
  if (lastName !== undefined) {
    updates.push('last_name = ?');
    values.push(lastName);
  }
  if (phone !== undefined) {
    updates.push('phone = ?');
    values.push(phone);
  }
  if (dateOfBirth !== undefined) {
    updates.push('date_of_birth = ?');
    values.push(dateOfBirth);
  }
  if (profilePicture !== undefined) {
    updates.push('profile_picture = ?');
    values.push(profilePicture);
  }
  if (bio !== undefined) {
    updates.push('bio = ?');
    values.push(bio);
  }
  
  if (updates.length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }
  
  // Check if updated_at column exists before adding it to the update query
  db.all('PRAGMA table_info(users)', (err, columns) => {
    if (err) {
      console.error('Error checking table info:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    const hasUpdatedAt = columns.some(col => col.name === 'updated_at');
    if (hasUpdatedAt) {
      updates.push('updated_at = CURRENT_TIMESTAMP');
    }
    
    values.push(userId);
    
    db.run(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
      values,
      function(err) {
      if (err) {
        console.error('Profile update error:', err);
        console.error('SQL:', `UPDATE users SET ${updates.join(', ')} WHERE id = ?`);
        console.error('Values:', values);
        auditLogger.logEvent({
          userId,
          action: 'PROFILE_UPDATE',
          ipAddress,
          userAgent,
          status: 'error',
          errorMessage: `Database error: ${err.message}`
        });
        return res.status(500).json({ 
          error: 'Error updating profile',
          details: process.env.NODE_ENV === 'development' ? err.message : undefined
        });
      }
      
      auditLogger.logEvent({
        userId,
        action: 'PROFILE_UPDATE',
        ipAddress,
        userAgent,
        status: 'success'
      });
      
      res.json({ message: 'Profile updated successfully' });
      }
    );
  });
});

// Update user settings
app.put('/api/profile/settings', authenticateToken, csrfProtection, (req, res) => {
  const userId = req.user.id;
  const ipAddress = auditLogger.getClientIP(req);
  const userAgent = auditLogger.getUserAgent(req);
  
  const {
    emailNotifications,
    smsNotifications,
    marketingEmails,
    privacyProfileVisible,
    privacyShowEmail,
    privacyShowPhone
  } = req.body;
  
  // Check if settings exist
  db.get('SELECT * FROM user_settings WHERE user_id = ?', [userId], (err, existing) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (existing) {
      // Update existing settings
      db.run(
        `UPDATE user_settings SET 
          email_notifications = ?,
          sms_notifications = ?,
          marketing_emails = ?,
          privacy_profile_visible = ?,
          privacy_show_email = ?,
          privacy_show_phone = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ?`,
        [
          emailNotifications !== undefined ? emailNotifications : existing.email_notifications,
          smsNotifications !== undefined ? smsNotifications : existing.sms_notifications,
          marketingEmails !== undefined ? marketingEmails : existing.marketing_emails,
          privacyProfileVisible !== undefined ? privacyProfileVisible : existing.privacy_profile_visible,
          privacyShowEmail !== undefined ? privacyShowEmail : existing.privacy_show_email,
          privacyShowPhone !== undefined ? privacyShowPhone : existing.privacy_show_phone,
          userId
        ],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Error updating settings' });
          }
          
          auditLogger.logEvent({
            userId,
            action: 'SETTINGS_UPDATE',
            ipAddress,
            userAgent,
            status: 'success'
          });
          
          res.json({ message: 'Settings updated successfully' });
        }
      );
    } else {
      // Create new settings
      db.run(
        `INSERT INTO user_settings (
          user_id, email_notifications, sms_notifications, marketing_emails,
          privacy_profile_visible, privacy_show_email, privacy_show_phone
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          emailNotifications !== undefined ? emailNotifications : 1,
          smsNotifications !== undefined ? smsNotifications : 0,
          marketingEmails !== undefined ? marketingEmails : 0,
          privacyProfileVisible !== undefined ? privacyProfileVisible : 1,
          privacyShowEmail !== undefined ? privacyShowEmail : 0,
          privacyShowPhone !== undefined ? privacyShowPhone : 0
        ],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Error creating settings' });
          }
          
          auditLogger.logEvent({
            userId,
            action: 'SETTINGS_UPDATE',
            ipAddress,
            userAgent,
            status: 'success'
          });
          
          res.json({ message: 'Settings created successfully' });
        }
      );
    }
  });
});

// Change password
app.post('/api/profile/change-password', authenticateToken, csrfProtection, async (req, res) => {
  const userId = req.user.id;
  const ipAddress = auditLogger.getClientIP(req);
  const userAgent = auditLogger.getUserAgent(req);
  const { oldPassword, newPassword, passwordConfirmation } = req.body;
  
  if (!oldPassword || !newPassword || !passwordConfirmation) {
    return res.status(400).json({ error: 'All password fields are required' });
  }
  
  if (newPassword !== passwordConfirmation) {
    return res.status(400).json({ error: 'New passwords do not match' });
  }
  
  // Validate new password strength
  const passwordValidation = security.validatePasswordStrength(newPassword);
  if (!passwordValidation.isValid) {
    return res.status(400).json({ error: 'Weak password', details: passwordValidation.errors });
  }
  
  // Get current user
  db.get('SELECT password FROM users WHERE id = ?', [userId], async (err, user) => {
    if (err || !user) {
      return res.status(500).json({ error: 'Error fetching user' });
    }
    
    // Verify old password
    const isValidOldPassword = await security.verifyPassword(user.password, oldPassword);
    if (!isValidOldPassword) {
      auditLogger.logEvent({
        userId,
        action: 'PASSWORD_CHANGE',
        ipAddress,
        userAgent,
        status: 'failed',
        errorMessage: 'Invalid old password'
      });
      return res.status(401).json({ error: 'Invalid old password' });
    }
    
    // Hash new password
    const hashedPassword = await security.hashPassword(newPassword);
    
    // Update password
    db.run('UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [hashedPassword, userId], (err) => {
      if (err) {
        auditLogger.logEvent({
          userId,
          action: 'PASSWORD_CHANGE',
          ipAddress,
          userAgent,
          status: 'error',
          errorMessage: 'Database error'
        });
        return res.status(500).json({ error: 'Error updating password' });
      }
      
      // Invalidate all sessions except current
      const token = req.headers['authorization']?.split(' ')[1];
      db.run('DELETE FROM sessions WHERE user_id = ? AND token != ?', [userId, token]);
      
      auditLogger.logEvent({
        userId,
        action: 'PASSWORD_CHANGE',
        ipAddress,
        userAgent,
        status: 'success'
      });
      
      res.json({ message: 'Password changed successfully. Please login again.' });
    });
  });
});

// Request account deletion
app.post('/api/profile/delete-account', authenticateToken, csrfProtection, (req, res) => {
  const userId = req.user.id;
  const ipAddress = auditLogger.getClientIP(req);
  const userAgent = auditLogger.getUserAgent(req);
  const { reason, password } = req.body;
  
  if (!password) {
    return res.status(400).json({ error: 'Password is required to confirm account deletion' });
  }
  
  // Verify password
  db.get('SELECT password FROM users WHERE id = ?', [userId], async (err, user) => {
    if (err || !user) {
      return res.status(500).json({ error: 'Error verifying password' });
    }
    
    const isValidPassword = await security.verifyPassword(user.password, password);
    if (!isValidPassword) {
      auditLogger.logEvent({
        userId,
        action: 'ACCOUNT_DELETION_REQUEST',
        ipAddress,
        userAgent,
        status: 'failed',
        errorMessage: 'Invalid password'
      });
      return res.status(401).json({ error: 'Invalid password' });
    }
    
    // Schedule deletion for 30 days from now
    const scheduledDeletion = new Date();
    scheduledDeletion.setDate(scheduledDeletion.getDate() + 30);
    
    // Check if request already exists
    db.get('SELECT * FROM account_deletion_requests WHERE user_id = ?', [userId], (err, existing) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (existing && existing.status === 'pending') {
        return res.status(400).json({ error: 'Account deletion already requested' });
      }
      
      // Create or update deletion request
      if (existing) {
        db.run(
          'UPDATE account_deletion_requests SET reason = ?, scheduled_deletion_date = ?, status = ? WHERE user_id = ?',
          [reason || null, scheduledDeletion.toISOString(), 'pending', userId],
          (err) => {
            if (err) {
              return res.status(500).json({ error: 'Error creating deletion request' });
            }
            
            auditLogger.logEvent({
              userId,
              action: 'ACCOUNT_DELETION_REQUEST',
              ipAddress,
              userAgent,
              status: 'success'
            });
            
            res.json({
              message: 'Account deletion requested. Your account will be deleted in 30 days.',
              scheduledDeletionDate: scheduledDeletion.toISOString()
            });
          }
        );
      } else {
        db.run(
          'INSERT INTO account_deletion_requests (user_id, reason, scheduled_deletion_date, status) VALUES (?, ?, ?, ?)',
          [userId, reason || null, scheduledDeletion.toISOString(), 'pending'],
          (err) => {
            if (err) {
              return res.status(500).json({ error: 'Error creating deletion request' });
            }
            
            auditLogger.logEvent({
              userId,
              action: 'ACCOUNT_DELETION_REQUEST',
              ipAddress,
              userAgent,
              status: 'success'
            });
            
            res.json({
              message: 'Account deletion requested. Your account will be deleted in 30 days.',
              scheduledDeletionDate: scheduledDeletion.toISOString()
            });
          }
        );
      }
    });
  });
});

// Cancel account deletion request
app.post('/api/profile/cancel-deletion', authenticateToken, csrfProtection, (req, res) => {
  const userId = req.user.id;
  const ipAddress = auditLogger.getClientIP(req);
  const userAgent = auditLogger.getUserAgent(req);
  
  db.run(
    'UPDATE account_deletion_requests SET status = ? WHERE user_id = ? AND status = ?',
    ['cancelled', userId, 'pending'],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Error cancelling deletion request' });
      }
      
      if (this.changes === 0) {
        return res.status(404).json({ error: 'No pending deletion request found' });
      }
      
      auditLogger.logEvent({
        userId,
        action: 'ACCOUNT_DELETION_CANCELLED',
        ipAddress,
        userAgent,
        status: 'success'
      });
      
      res.json({ message: 'Account deletion request cancelled' });
    }
  );
});

// ==================== ADDRESS MANAGEMENT ROUTES ====================

// Get all addresses
app.get('/api/addresses', authenticateToken, (req, res) => {
  const userId = req.user.id;
  const ipAddress = auditLogger.getClientIP(req);
  
  db.all('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC', [userId], (err, addresses) => {
    if (err) {
      auditLogger.logEvent({
        userId,
        action: 'ADDRESS_LIST',
        ipAddress,
        status: 'error',
        errorMessage: 'Database error'
      });
      return res.status(500).json({ error: 'Error fetching addresses' });
    }
    
    auditLogger.logEvent({
      userId,
      action: 'ADDRESS_LIST',
      ipAddress,
      status: 'success'
    });
    
    res.json(addresses);
  });
});

// Get single address
app.get('/api/addresses/:id', authenticateToken, (req, res) => {
  const userId = req.user.id;
  const addressId = req.params.id;
  const ipAddress = auditLogger.getClientIP(req);
  
  db.get('SELECT * FROM addresses WHERE id = ? AND user_id = ?', [addressId, userId], (err, address) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (!address) {
      return res.status(404).json({ error: 'Address not found' });
    }
    
    auditLogger.logEvent({
      userId,
      action: 'ADDRESS_VIEW',
      ipAddress,
      status: 'success'
    });
    
    res.json(address);
  });
});

// Add new address
app.post('/api/addresses', authenticateToken, csrfProtection, (req, res) => {
  const userId = req.user.id;
  const ipAddress = auditLogger.getClientIP(req);
  const userAgent = auditLogger.getUserAgent(req);
  
  let {
    label,
    firstName,
    lastName,
    phone,
    addressLine1,
    addressLine2,
    city,
    state,
    postalCode,
    country,
    isDefault
  } = req.body;
  
  // Validate required fields
  if (!label || !firstName || !lastName || !phone || !addressLine1 || !city || !state || !postalCode) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  
  // Sanitize inputs
  label = security.sanitizeInput(label);
  firstName = security.sanitizeInput(firstName);
  lastName = security.sanitizeInput(lastName);
  addressLine1 = security.sanitizeInput(addressLine1);
  if (addressLine2) addressLine2 = security.sanitizeInput(addressLine2);
  city = security.sanitizeInput(city);
  state = security.sanitizeInput(state);
  postalCode = security.sanitizeInput(postalCode);
  if (country) country = security.sanitizeInput(country);
  
  // Validate phone
  const phoneValidation = security.validatePhoneNumber(phone);
  if (!phoneValidation.isValid) {
    return res.status(400).json({ error: phoneValidation.error });
  }
  phone = phoneValidation.phone;
  
  // If this is set as default, unset other defaults
  if (isDefault) {
    db.run('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [userId], (err) => {
      if (err) console.error('Error updating defaults:', err);
    });
  }
  
  db.run(
    `INSERT INTO addresses (
      user_id, label, first_name, last_name, phone, address_line1, address_line2,
      city, state, postal_code, country, is_default
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, label, firstName, lastName, phone, addressLine1, addressLine2 || null, city, state, postalCode, country || 'US', isDefault ? 1 : 0],
    function(err) {
      if (err) {
        auditLogger.logEvent({
          userId,
          action: 'ADDRESS_CREATE',
          ipAddress,
          userAgent,
          status: 'error',
          errorMessage: 'Database error'
        });
        return res.status(500).json({ error: 'Error creating address' });
      }
      
      auditLogger.logEvent({
        userId,
        action: 'ADDRESS_CREATE',
        ipAddress,
        userAgent,
        status: 'success'
      });
      
      res.status(201).json({
        message: 'Address added successfully',
        id: this.lastID
      });
    }
  );
});

// Update address
app.put('/api/addresses/:id', authenticateToken, csrfProtection, (req, res) => {
  const userId = req.user.id;
  const addressId = req.params.id;
  const ipAddress = auditLogger.getClientIP(req);
  const userAgent = auditLogger.getUserAgent(req);
  
  let {
    label,
    firstName,
    lastName,
    phone,
    addressLine1,
    addressLine2,
    city,
    state,
    postalCode,
    country,
    isDefault
  } = req.body;
  
  // Verify address belongs to user
  db.get('SELECT * FROM addresses WHERE id = ? AND user_id = ?', [addressId, userId], (err, address) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (!address) {
      return res.status(404).json({ error: 'Address not found' });
    }
    
    // Sanitize inputs
    if (label !== undefined) label = security.sanitizeInput(label);
    if (firstName !== undefined) firstName = security.sanitizeInput(firstName);
    if (lastName !== undefined) lastName = security.sanitizeInput(lastName);
    if (addressLine1 !== undefined) addressLine1 = security.sanitizeInput(addressLine1);
    if (addressLine2 !== undefined) addressLine2 = security.sanitizeInput(addressLine2);
    if (city !== undefined) city = security.sanitizeInput(city);
    if (state !== undefined) state = security.sanitizeInput(state);
    if (postalCode !== undefined) postalCode = security.sanitizeInput(postalCode);
    if (country !== undefined) country = security.sanitizeInput(country);
    
    // Validate phone if provided
    if (phone !== undefined) {
      const phoneValidation = security.validatePhoneNumber(phone);
      if (!phoneValidation.isValid) {
        return res.status(400).json({ error: phoneValidation.error });
      }
      phone = phoneValidation.phone;
    }
    
    // If setting as default, unset other defaults
    if (isDefault) {
      db.run('UPDATE addresses SET is_default = 0 WHERE user_id = ? AND id != ?', [userId, addressId]);
    }
    
    const updates = [];
    const values = [];
    
    if (label !== undefined) { updates.push('label = ?'); values.push(label); }
    if (firstName !== undefined) { updates.push('first_name = ?'); values.push(firstName); }
    if (lastName !== undefined) { updates.push('last_name = ?'); values.push(lastName); }
    if (phone !== undefined) { updates.push('phone = ?'); values.push(phone); }
    if (addressLine1 !== undefined) { updates.push('address_line1 = ?'); values.push(addressLine1); }
    if (addressLine2 !== undefined) { updates.push('address_line2 = ?'); values.push(addressLine2); }
    if (city !== undefined) { updates.push('city = ?'); values.push(city); }
    if (state !== undefined) { updates.push('state = ?'); values.push(state); }
    if (postalCode !== undefined) { updates.push('postal_code = ?'); values.push(postalCode); }
    if (country !== undefined) { updates.push('country = ?'); values.push(country); }
    if (isDefault !== undefined) { updates.push('is_default = ?'); values.push(isDefault ? 1 : 0); }
    
    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }
    
    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(addressId);
    
    db.run(
      `UPDATE addresses SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`,
      values,
      function(err) {
        if (err) {
          auditLogger.logEvent({
            userId,
            action: 'ADDRESS_UPDATE',
            ipAddress,
            userAgent,
            status: 'error',
            errorMessage: 'Database error'
          });
          return res.status(500).json({ error: 'Error updating address' });
        }
        
        auditLogger.logEvent({
          userId,
          action: 'ADDRESS_UPDATE',
          ipAddress,
          userAgent,
          status: 'success'
        });
        
        res.json({ message: 'Address updated successfully' });
      }
    );
  });
});

// Delete address
app.delete('/api/addresses/:id', authenticateToken, csrfProtection, (req, res) => {
  const userId = req.user.id;
  const addressId = req.params.id;
  const ipAddress = auditLogger.getClientIP(req);
  const userAgent = auditLogger.getUserAgent(req);
  
  // Verify address belongs to user
  db.get('SELECT * FROM addresses WHERE id = ? AND user_id = ?', [addressId, userId], (err, address) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (!address) {
      return res.status(404).json({ error: 'Address not found' });
    }
    
    db.run('DELETE FROM addresses WHERE id = ? AND user_id = ?', [addressId, userId], function(err) {
      if (err) {
        auditLogger.logEvent({
          userId,
          action: 'ADDRESS_DELETE',
          ipAddress,
          userAgent,
          status: 'error',
          errorMessage: 'Database error'
        });
        return res.status(500).json({ error: 'Error deleting address' });
      }
      
      auditLogger.logEvent({
        userId,
        action: 'ADDRESS_DELETE',
        ipAddress,
        userAgent,
        status: 'success'
      });
      
      res.json({ message: 'Address deleted successfully' });
    });
  });
});

// ==================== PAYMENT METHODS ROUTES ====================

// Get all payment methods
app.get('/api/payment-methods', authenticateToken, (req, res) => {
  const userId = req.user.id;
  const ipAddress = auditLogger.getClientIP(req);
  
  db.all('SELECT id, type, card_holder_name, card_brand, card_last4, expiry_month, expiry_year, digital_wallet_type, bank_name, is_default, is_active, created_at FROM payment_methods WHERE user_id = ? AND is_active = 1 ORDER BY is_default DESC, created_at DESC', [userId], (err, methods) => {
    if (err) {
      auditLogger.logEvent({
        userId,
        action: 'PAYMENT_METHOD_LIST',
        ipAddress,
        status: 'error',
        errorMessage: 'Database error'
      });
      return res.status(500).json({ error: 'Error fetching payment methods' });
    }
    
    // Mask card numbers for display
    const maskedMethods = methods.map(method => ({
      ...method,
      cardNumber: method.card_last4 ? security.maskCardNumber(method.card_last4) : null
    }));
    
    auditLogger.logEvent({
      userId,
      action: 'PAYMENT_METHOD_LIST',
      ipAddress,
      status: 'success'
    });
    
    res.json(maskedMethods);
  });
});

// Get single payment method (decrypted, for editing)
app.get('/api/payment-methods/:id', authenticateToken, (req, res) => {
  const userId = req.user.id;
  const methodId = req.params.id;
  const ipAddress = auditLogger.getClientIP(req);
  
  db.get('SELECT * FROM payment_methods WHERE id = ? AND user_id = ?', [methodId, userId], (err, method) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (!method) {
      return res.status(404).json({ error: 'Payment method not found' });
    }
    
    // Decrypt sensitive data
    try {
      const decrypted = { ...method };
      if (method.card_number_encrypted && method.card_number_iv) {
        decrypted.cardNumber = security.decryptData(method.card_number_encrypted, method.card_number_iv);
      }
      // Never return CVV
      delete decrypted.cvv_encrypted;
      delete decrypted.cvv_iv;
      
      if (method.bank_account_encrypted && method.bank_account_iv) {
        decrypted.bankAccount = security.decryptData(method.bank_account_encrypted, method.bank_account_iv);
      }
      if (method.bank_routing_encrypted && method.bank_routing_iv) {
        decrypted.bankRouting = security.decryptData(method.bank_routing_encrypted, method.bank_routing_iv);
      }
      
      auditLogger.logEvent({
        userId,
        action: 'PAYMENT_METHOD_VIEW',
        ipAddress,
        status: 'success'
      });
      
      res.json(decrypted);
    } catch (error) {
      return res.status(500).json({ error: 'Error decrypting payment method' });
    }
  });
});

// Add payment method
app.post('/api/payment-methods', authenticateToken, csrfProtection, async (req, res) => {
  const userId = req.user.id;
  const ipAddress = auditLogger.getClientIP(req);
  const userAgent = auditLogger.getUserAgent(req);
  
  const {
    type,
    cardNumber,
    cardHolderName,
    expiryMonth,
    expiryYear,
    expiry,
    cvv,
    digitalWalletType,
    digitalWalletId,
    bankName,
    bankAccount,
    bankRouting,
    isDefault
  } = req.body;
  
  if (!type || !['card', 'digital_wallet', 'bank_transfer'].includes(type)) {
    return res.status(400).json({ error: 'Invalid payment method type' });
  }
  
  let cardNumberEncrypted = null;
  let cardNumberIv = null;
  let cardBrand = null;
  let cardLast4 = null;
  let expiryMonthInt = null;
  let expiryYearInt = null;
  let cvvEncrypted = null;
  let cvvIv = null;
  
  if (type === 'card') {
    if (!cardNumber || !cardHolderName || (!expiry && (!expiryMonth || !expiryYear)) || !cvv) {
      return res.status(400).json({ error: 'Missing required card fields' });
    }
    
    // Validate card number
    const cardValidation = security.validateCreditCard(cardNumber);
    if (!cardValidation.isValid) {
      return res.status(400).json({ error: cardValidation.error });
    }
    
    // Detect card brand
    cardBrand = security.detectCardBrand(cardValidation.cardNumber);
    cardLast4 = cardValidation.cardNumber.slice(-4);
    
    // Validate expiry
    let expiryValidation;
    if (expiry) {
      expiryValidation = security.validateExpiryDate(expiry);
    } else {
      expiryValidation = security.validateExpiryDate(`${String(expiryMonth).padStart(2, '0')}/${String(expiryYear).substring(2)}`);
    }
    
    if (!expiryValidation.isValid) {
      return res.status(400).json({ error: expiryValidation.error });
    }
    
    expiryMonthInt = expiryValidation.month;
    expiryYearInt = expiryValidation.year;
    
    // Encrypt card number and CVV
    try {
      const encryptedCard = security.encryptData(cardValidation.cardNumber);
      cardNumberEncrypted = encryptedCard.encrypted;
      cardNumberIv = encryptedCard.iv;
      
      const encryptedCvv = security.encryptData(cvv);
      cvvEncrypted = encryptedCvv.encrypted;
      cvvIv = encryptedCvv.iv;
    } catch (error) {
      return res.status(500).json({ error: 'Error encrypting card data' });
    }
  }
  
  // If setting as default, unset other defaults
  if (isDefault) {
    db.run('UPDATE payment_methods SET is_default = 0 WHERE user_id = ?', [userId]);
  }
  
  db.run(
    `INSERT INTO payment_methods (
      user_id, type, card_number_encrypted, card_number_iv, card_holder_name,
      card_brand, card_last4, expiry_month, expiry_year, cvv_encrypted, cvv_iv,
      digital_wallet_type, digital_wallet_id, bank_name, bank_account_encrypted,
      bank_account_iv, bank_routing_encrypted, bank_routing_iv, is_default
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId, type, cardNumberEncrypted, cardNumberIv, cardHolderName || null,
      cardBrand, cardLast4, expiryMonthInt, expiryYearInt, cvvEncrypted, cvvIv,
      digitalWalletType || null, digitalWalletId || null, bankName || null,
      bankAccount ? security.encryptData(bankAccount).encrypted : null,
      bankAccount ? security.encryptData(bankAccount).iv : null,
      bankRouting ? security.encryptData(bankRouting).encrypted : null,
      bankRouting ? security.encryptData(bankRouting).iv : null,
      isDefault ? 1 : 0
    ],
    function(err) {
      if (err) {
        console.error('Payment method creation error:', err);
        auditLogger.logEvent({
          userId,
          action: 'PAYMENT_METHOD_CREATE',
          ipAddress,
          userAgent,
          status: 'error',
          errorMessage: 'Database error'
        });
        return res.status(500).json({ error: 'Error creating payment method' });
      }
      
      auditLogger.logEvent({
        userId,
        action: 'PAYMENT_METHOD_CREATE',
        ipAddress,
        userAgent,
        status: 'success'
      });
      
      res.status(201).json({
        message: 'Payment method added successfully',
        id: this.lastID
      });
    }
  );
});

// Update payment method
app.put('/api/payment-methods/:id', authenticateToken, csrfProtection, async (req, res) => {
  const userId = req.user.id;
  const methodId = req.params.id;
  const ipAddress = auditLogger.getClientIP(req);
  const userAgent = auditLogger.getUserAgent(req);
  
  // Verify payment method belongs to user
  db.get('SELECT * FROM payment_methods WHERE id = ? AND user_id = ?', [methodId, userId], async (err, method) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (!method) {
      return res.status(404).json({ error: 'Payment method not found' });
    }
    
    const {
      cardHolderName,
      expiryMonth,
      expiryYear,
      expiry,
      isDefault
    } = req.body;
    
    const updates = [];
    const values = [];
    
    if (cardHolderName !== undefined) {
      updates.push('card_holder_name = ?');
      values.push(security.sanitizeInput(cardHolderName));
    }
    
    if (expiryMonth !== undefined && expiryYear !== undefined) {
      const expiryValidation = security.validateExpiryDate(`${String(expiryMonth).padStart(2, '0')}/${String(expiryYear).substring(2)}`);
      if (!expiryValidation.isValid) {
        return res.status(400).json({ error: expiryValidation.error });
      }
      updates.push('expiry_month = ?');
      updates.push('expiry_year = ?');
      values.push(expiryValidation.month, expiryValidation.year);
    } else if (expiry !== undefined) {
      const expiryValidation = security.validateExpiryDate(expiry);
      if (!expiryValidation.isValid) {
        return res.status(400).json({ error: expiryValidation.error });
      }
      updates.push('expiry_month = ?');
      updates.push('expiry_year = ?');
      values.push(expiryValidation.month, expiryValidation.year);
    }
    
    if (isDefault !== undefined) {
      if (isDefault) {
        // Unset other defaults
        db.run('UPDATE payment_methods SET is_default = 0 WHERE user_id = ?', [userId]);
      }
      updates.push('is_default = ?');
      values.push(isDefault ? 1 : 0);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }
    
    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(methodId);
    
    db.run(
      `UPDATE payment_methods SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`,
      values,
      function(err) {
        if (err) {
          auditLogger.logEvent({
            userId,
            action: 'PAYMENT_METHOD_UPDATE',
            ipAddress,
            userAgent,
            status: 'error',
            errorMessage: 'Database error'
          });
          return res.status(500).json({ error: 'Error updating payment method' });
        }
        
        auditLogger.logEvent({
          userId,
          action: 'PAYMENT_METHOD_UPDATE',
          ipAddress,
          userAgent,
          status: 'success'
        });
        
        res.json({ message: 'Payment method updated successfully' });
      }
    );
  });
});

// Delete payment method (soft delete)
app.delete('/api/payment-methods/:id', authenticateToken, csrfProtection, (req, res) => {
  const userId = req.user.id;
  const methodId = req.params.id;
  const ipAddress = auditLogger.getClientIP(req);
  const userAgent = auditLogger.getUserAgent(req);
  
  // Verify payment method belongs to user
  db.get('SELECT * FROM payment_methods WHERE id = ? AND user_id = ?', [methodId, userId], (err, method) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (!method) {
      return res.status(404).json({ error: 'Payment method not found' });
    }
    
    // Soft delete
    db.run('UPDATE payment_methods SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?', [methodId, userId], function(err) {
      if (err) {
        auditLogger.logEvent({
          userId,
          action: 'PAYMENT_METHOD_DELETE',
          ipAddress,
          userAgent,
          status: 'error',
          errorMessage: 'Database error'
        });
        return res.status(500).json({ error: 'Error deleting payment method' });
      }
      
      auditLogger.logEvent({
        userId,
        action: 'PAYMENT_METHOD_DELETE',
        ipAddress,
        userAgent,
        status: 'success'
      });
      
      res.json({ message: 'Payment method deleted successfully' });
    });
  });
});

// ==================== PRODUCT ROUTES ====================

app.get('/api/products', (req, res) => {
  const { category } = req.query;
  let query = 'SELECT * FROM products';
  const params = [];

  if (category) {
    query += ' WHERE category = ?';
    params.push(category);
  }

  query += ' ORDER BY created_at DESC';

  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching products' });
    }
    res.json(rows);
  });
});

app.get('/api/products/:id', (req, res) => {
  const { id } = req.params;
  db.get('SELECT * FROM products WHERE id = ?', [id], (err, row) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching product' });
    }
    if (!row) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json(row);
  });
});

app.get('/api/products/category/:category', (req, res) => {
  const { category } = req.params;
  db.all('SELECT * FROM products WHERE category = ?', [category], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching products' });
    }
    res.json(rows);
  });
});

app.post('/api/products', authenticateToken, rbac.requireRole('admin', 'vendor'), csrfProtection, (req, res) => {
  const { title, price, description, category, image, rating_rate, rating_count } = req.body;

  if (!title || !price) {
    return res.status(400).json({ error: 'Title and price are required' });
  }

  db.run(
    'INSERT INTO products (title, price, description, category, image, rating_rate, rating_count) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [title, price, description || null, category || null, image || null, rating_rate || 0, rating_count || 0],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Error creating product' });
      }
      res.status(201).json({
        id: this.lastID,
        title,
        price,
        description,
        category,
        image,
        rating_rate,
        rating_count
      });
    }
  );
});

// ==================== CART ROUTES ====================

app.get('/api/cart', authenticateToken, (req, res) => {
  const userId = req.user.id;
  db.all(
    `SELECT c.id, c.quantity, p.id as product_id, p.title, p.price, p.image, p.description, p.category
     FROM cart c
     JOIN products p ON c.product_id = p.id
     WHERE c.user_id = ?`,
    [userId],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Error fetching cart' });
      }
      res.json(rows);
    }
  );
});

app.post('/api/cart', authenticateToken, csrfProtection, (req, res) => {
  const userId = req.user.id;
  const { product_id, quantity } = req.body;

  if (!product_id) {
    return res.status(400).json({ error: 'Product ID is required' });
  }

  db.get(
    'SELECT * FROM cart WHERE user_id = ? AND product_id = ?',
    [userId, product_id],
    (err, existingItem) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (existingItem) {
        const newQuantity = existingItem.quantity + (quantity || 1);
        db.run(
          'UPDATE cart SET quantity = ? WHERE id = ?',
          [newQuantity, existingItem.id],
          function(err) {
            if (err) {
              return res.status(500).json({ error: 'Error updating cart' });
            }
            res.json({ message: 'Cart updated', id: existingItem.id, quantity: newQuantity });
          }
        );
      } else {
        db.run(
          'INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, ?)',
          [userId, product_id, quantity || 1],
          function(err) {
            if (err) {
              return res.status(500).json({ error: 'Error adding to cart' });
            }
            res.status(201).json({ message: 'Item added to cart', id: this.lastID });
          }
        );
      }
    }
  );
});

app.put('/api/cart/:id', authenticateToken, csrfProtection, (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;
  const { quantity } = req.body;

  if (!quantity || quantity < 1) {
    return res.status(400).json({ error: 'Valid quantity is required' });
  }

  db.run(
    'UPDATE cart SET quantity = ? WHERE id = ? AND user_id = ?',
    [quantity, id, userId],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Error updating cart' });
      }
      if (this.changes === 0) {
        return res.status(404).json({ error: 'Cart item not found' });
      }
      res.json({ message: 'Cart updated' });
    }
  );
});

app.delete('/api/cart/:id', authenticateToken, csrfProtection, (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;

  db.run('DELETE FROM cart WHERE id = ? AND user_id = ?', [id, userId], function(err) {
    if (err) {
      return res.status(500).json({ error: 'Error removing from cart' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Cart item not found' });
    }
    res.json({ message: 'Item removed from cart' });
  });
});

app.delete('/api/cart', authenticateToken, csrfProtection, (req, res) => {
  const userId = req.user.id;
  db.run('DELETE FROM cart WHERE user_id = ?', [userId], function(err) {
    if (err) {
      return res.status(500).json({ error: 'Error clearing cart' });
    }
    res.json({ message: 'Cart cleared' });
  });
});

// ==================== ORDER ROUTES ====================

app.post('/api/orders', authenticateToken, csrfProtection, (req, res) => {
  const userId = req.user.id;
  const { shipping_address, payment_method } = req.body;

  db.all(
    `SELECT c.product_id, c.quantity, p.price
     FROM cart c
     JOIN products p ON c.product_id = p.id
     WHERE c.user_id = ?`,
    [userId],
    (err, cartItems) => {
      if (err) {
        return res.status(500).json({ error: 'Error fetching cart' });
      }
      if (cartItems.length === 0) {
        return res.status(400).json({ error: 'Cart is empty' });
      }

      const total_amount = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

      db.run(
        'INSERT INTO orders (user_id, total_amount, shipping_address, payment_method) VALUES (?, ?, ?, ?)',
        [userId, total_amount, shipping_address || null, payment_method || null],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Error creating order' });
          }
          const orderId = this.lastID;

          const stmt = db.prepare('INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)');
          cartItems.forEach(item => {
            stmt.run([orderId, item.product_id, item.quantity, item.price]);
          });
          stmt.finalize();

          db.run('DELETE FROM cart WHERE user_id = ?', [userId], (err) => {
            if (err) console.error('Error clearing cart:', err);
          });

          res.status(201).json({
            message: 'Order created successfully',
            order_id: orderId,
            total_amount
          });
        }
      );
    }
  );
});

app.get('/api/orders', authenticateToken, (req, res) => {
  const userId = req.user.id;
  db.all(
    `SELECT o.*, 
     (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) as item_count
     FROM orders o
     WHERE o.user_id = ?
     ORDER BY o.created_at DESC`,
    [userId],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Error fetching orders' });
      }
      res.json(rows);
    }
  );
});

app.get('/api/orders/:id', authenticateToken, (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;

  db.get('SELECT * FROM orders WHERE id = ? AND user_id = ?', [id, userId], (err, order) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching order' });
    }
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    db.all(
      `SELECT oi.*, p.title, p.image
       FROM order_items oi
       JOIN products p ON oi.product_id = p.id
       WHERE oi.order_id = ?`,
      [id],
      (err, items) => {
        if (err) {
          return res.status(500).json({ error: 'Error fetching order items' });
        }
        res.json({ ...order, items });
      }
    );
  });
});

// Image proxy routes
app.get('/img/:filename', (req, res) => {
  const filename = req.params.filename;
  const fullUrl = `https://fakestoreapi.com/img/${filename}`;
  
  https.get(fullUrl, (proxyRes) => {
    res.setHeader('Content-Type', proxyRes.headers['content-type'] || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=31536000');
    res.setHeader('Access-Control-Allow-Origin', '*');
    proxyRes.pipe(res);
  }).on('error', (err) => {
    console.error('Image proxy error:', err);
    res.status(404).json({ error: 'Image not found' });
  });
});

app.use(express.static('public'));

// Admin routes
const adminRoutes = require('./routes/admin');
adminRoutes.setDatabase(db);
app.use('/api/admin', authenticateToken, adminRoutes.router);

// Database viewer
app.get('/api/db/view', (req, res) => {
  const tables = ['users', 'products', 'cart', 'orders', 'order_items', 'audit_logs', 'devices', 'login_history', 'sessions', 'email_verifications', 'password_resets', 'pending_registrations'];
  const result = {};

  let completed = 0;
  
  if (tables.length === 0) {
    return res.json(result);
  }

  tables.forEach(table => {
    db.all(`SELECT * FROM ${table}`, (err, rows) => {
      if (!err && rows) {
        result[table] = rows;
      } else {
        result[table] = err ? { error: err.message } : [];
      }
      completed++;
      if (completed === tables.length) {
        res.json(result);
      }
    });
  });
});

// CSRF error handler (must be after all routes)
app.use(csrfErrorHandler);

// Start server with HTTPS support (if certificates exist)
const startServer = () => {
  const HTTPS_PORT = process.env.HTTPS_PORT || 5443;
  
  if (certificatesExist()) {
    const fs = require('fs');
    const paths = getSSLCertPaths();
    
    try {
      const httpsOptions = {
        key: fs.readFileSync(paths.key),
        cert: fs.readFileSync(paths.cert)
      };

      // Create HTTPS server
      const httpsServer = https.createServer(httpsOptions, app);
      httpsServer.listen(HTTPS_PORT, () => {
        console.log(`✅ HTTPS server is running on https://localhost:${HTTPS_PORT}`);
        console.log(`   Database file: ${dbPath}`);
        console.log(`   Database viewer: https://localhost:${HTTPS_PORT}/api/db/view`);
      });

      // Create HTTP server for redirects (only in production or if FORCE_HTTPS is set)
      if (process.env.NODE_ENV === 'production' || process.env.FORCE_HTTPS) {
        const httpApp = express();
        httpApp.use(httpsRedirect);
        httpApp.listen(PORT, () => {
          console.log(`✅ HTTP server running on http://localhost:${PORT} (redirecting to HTTPS)`);
        });
      } else {
        // In development, also start HTTP server for convenience
        app.listen(PORT, () => {
          console.log(`✅ HTTP server is running on http://localhost:${PORT} (development mode)`);
          console.log(`   HTTPS server is running on https://localhost:${HTTPS_PORT}`);
        });
      }
    } catch (error) {
      console.error('❌ Error starting HTTPS server:', error.message);
      console.error('   Falling back to HTTP only...\n');
      // Fallback to HTTP
      app.listen(PORT, () => {
        console.log(`⚠️  Server is running on http://localhost:${PORT} (HTTPS not available)`);
        console.log(`   Database file: ${dbPath}`);
        console.log(`   Database viewer: http://localhost:${PORT}/api/db/view`);
        console.log(`\n   To enable HTTPS, run: npm run generate-ssl\n`);
      });
    }
  } else {
    // No certificates, run HTTP only
    app.listen(PORT, () => {
      console.log(`⚠️  Server is running on http://localhost:${PORT} (HTTPS not configured)`);
      console.log(`   Database file: ${dbPath}`);
      console.log(`   Database viewer: http://localhost:${PORT}/api/db/view`);
      console.log(`\n   To enable HTTPS, run: npm run generate-ssl\n`);
    });
  }
};

startServer();

// Graceful shutdown
process.on('SIGINT', () => {
  db.close((err) => {
    if (err) {
      console.error(err.message);
    }
    console.log('Database connection closed');
    process.exit(0);
  });
});
