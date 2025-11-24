/**
 * CSRF Protection Middleware
 * Protects state-changing operations (POST, PUT, DELETE, PATCH) from CSRF attacks
 */

const csrf = require('csurf');

// Configure CSRF protection
// Uses cookie-based CSRF tokens (more secure than session-based)
const csrfProtection = csrf({ 
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production', // HTTPS only in production
    sameSite: 'strict',
    maxAge: 3600000 // 1 hour
  }
});

/**
 * CSRF error handler
 * Provides user-friendly error messages for CSRF token failures
 */
const csrfErrorHandler = (err, req, res, next) => {
  if (err.code !== 'EBADCSRFTOKEN') {
    return next(err);
  }

  // CSRF token validation failed
  res.status(403).json({
    error: 'Invalid CSRF token',
    message: 'Your session may have expired. Please refresh the page and try again.',
    code: 'CSRF_TOKEN_INVALID'
  });
};

/**
 * Get CSRF token from request
 * Helper function to extract token for frontend
 */
const getCsrfToken = (req) => {
  return req.csrfToken ? req.csrfToken() : null;
};

module.exports = {
  csrfProtection,
  csrfErrorHandler,
  getCsrfToken
};

