/**
 * SSL/HTTPS Middleware
 * Handles HTTPS configuration, HSTS headers, and HTTP to HTTPS redirects
 */

const fs = require('fs');
const path = require('path');

/**
 * Get SSL certificate paths
 * @returns {Object} - Certificate and key paths
 */
const getSSLCertPaths = () => {
  const sslDir = path.join(__dirname, '..', 'ssl');
  return {
    key: path.join(sslDir, 'server.key'),
    cert: path.join(sslDir, 'server.crt')
  };
};

/**
 * Check if SSL certificates exist
 * @returns {boolean} - True if certificates exist
 */
const certificatesExist = () => {
  const paths = getSSLCertPaths();
  return fs.existsSync(paths.key) && fs.existsSync(paths.cert);
};

/**
 * HSTS (HTTP Strict Transport Security) middleware
 * Forces browsers to use HTTPS
 */
const hstsMiddleware = (req, res, next) => {
  if (req.secure || process.env.NODE_ENV === 'production') {
    // HSTS: Force HTTPS for 1 year, include subdomains, allow preload
    res.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains; preload'
    );
  }
  next();
};

/**
 * HTTP to HTTPS redirect middleware
 * Redirects all HTTP traffic to HTTPS
 */
const httpsRedirect = (req, res, next) => {
  // Skip redirect in development unless explicitly enabled
  if (process.env.NODE_ENV !== 'production' && !process.env.FORCE_HTTPS) {
    return next();
  }

  // Check if request is already secure (HTTPS)
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    return next();
  }

  // Redirect to HTTPS
  const httpsUrl = `https://${req.headers.host}${req.url}`;
  res.redirect(301, httpsUrl);
};

/**
 * Configure secure cookies
 * Sets secure cookie options based on environment
 */
const secureCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production', // HTTPS only in production
  sameSite: 'strict',
  maxAge: 3600000 // 1 hour
};

module.exports = {
  getSSLCertPaths,
  certificatesExist,
  hstsMiddleware,
  httpsRedirect,
  secureCookieOptions
};

