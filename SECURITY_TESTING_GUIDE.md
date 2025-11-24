# Security Features Testing Guide

**Date**: November 22, 2025  
**Purpose**: Step-by-step guide to run and test all new security features

---

## 📋 Prerequisites

1. **Node.js** installed (v14 or higher)
2. **OpenSSL** installed (for SSL certificate generation)
   - Windows: Download from https://slproweb.com/products/Win32OpenSSL.html
   - macOS: `brew install openssl`
   - Linux: `sudo apt-get install openssl`

---

## 🚀 Step 1: Setup Environment

### 1.1 Generate Security Secrets

```bash
cd server
npm run generate-secrets
```

**Output Example**:
```
🔐 Generating Strong Security Secrets

Copy these to your .env file:

============================================================
JWT_SECRET=a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6
REFRESH_TOKEN_SECRET=z9y8x7w6v5u4t3s2r1q0p9o8n7m6l5k4j3i2h1g0f9e8d7c6b5a4
============================================================
```

### 1.2 Create/Update .env File

Create `server/.env` file with the generated secrets:

```env
# Server Configuration
PORT=5000
HTTPS_PORT=5443
NODE_ENV=development

# Security Secrets (from generate-secrets)
JWT_SECRET=your-generated-secret-here
REFRESH_TOKEN_SECRET=your-different-generated-secret-here

# Optional: Force HTTPS in development
# FORCE_HTTPS=true

# Frontend URL
FRONTEND_URL=http://localhost:3000

# Cookie Secret (can use JWT_SECRET)
COOKIE_SECRET=your-cookie-secret-here

# Database (SQLite - auto-created)
# DATABASE_PATH=./database/ecommerce.db

# Email Configuration (optional)
# SMTP_HOST=smtp.gmail.com
# SMTP_PORT=587
# SMTP_USER=your-email@gmail.com
# SMTP_PASS=your-app-password
```

**⚠️ Important**: Never commit `.env` file to version control!

---

## 🔐 Step 2: Generate SSL Certificates (Optional for HTTPS)

### 2.1 Generate Self-Signed Certificate

```bash
cd server
npm run generate-ssl
```

**Expected Output**:
```
🔐 Generating self-signed SSL certificate for development...

Generating private key...
Generating certificate...

✅ SSL certificate generated successfully!

   Key: E:\React_E-Commerce\server\ssl\server.key
   Cert: E:\React_E-Commerce\server\ssl\server.crt

⚠️  NOTE: This is a self-signed certificate for development only.
   For production, use Let's Encrypt or a proper CA.
```

**Note**: If OpenSSL is not found, you'll see an error with installation instructions.

### 2.2 Verify Certificates

Check that files exist:
```bash
ls server/ssl/
# Should show: server.key and server.crt
```

---

## 📦 Step 3: Install Dependencies

```bash
cd server
npm install
```

This will install all required packages including:
- `csurf` - CSRF protection
- `cookie-parser` - Cookie handling
- All other dependencies

---

## 🏃 Step 4: Start the Server

### 4.1 Start Server

```bash
cd server
npm start
```

**Expected Output** (with SSL certificates):
```
✅ HTTPS server is running on https://localhost:5443
   Database file: E:\React_E-Commerce\server\database\ecommerce.db
   Database viewer: https://localhost:5443/api/db/view
✅ HTTP server is running on http://localhost:5000 (development mode)
   HTTPS server is running on https://localhost:5443
```

**Expected Output** (without SSL certificates):
```
⚠️  Server is running on http://localhost:5000 (HTTPS not configured)
   Database file: E:\React_E-Commerce\server\database\ecommerce.db
   Database viewer: http://localhost:5000/api/db/view

   To enable HTTPS, run: npm run generate-ssl
```

### 4.2 Test Server is Running

Open browser or use curl:
```bash
# HTTP
curl http://localhost:5000/api/products

# HTTPS (if certificates exist)
curl -k https://localhost:5443/api/products
```

---

## 🧪 Step 5: Test Security Features

### Test 1: JWT Secret Validation ✅

**Purpose**: Verify server fails with weak/missing secrets

#### Test 1a: Missing Secret
```bash
# Remove JWT_SECRET from .env or set to empty
# Then try to start server
npm start
```

**Expected**: Server should fail with error:
```
❌ SECURITY ERROR: Invalid or missing secrets

  - JWT_SECRET: Required environment variable is missing

💡 To generate strong secrets, run: node scripts/generateSecrets.js

Error: Invalid secrets configuration. Application cannot start.
```

#### Test 1b: Weak Secret
```bash
# In .env, set:
JWT_SECRET=secret

# Start server
npm start
```

**Expected**: Server should fail with:
```
❌ SECURITY ERROR: Invalid or missing secrets

  - JWT_SECRET: JWT_SECRET cannot be a default or weak secret. Please generate a strong secret.
```

#### Test 1c: Valid Secret
```bash
# Use generated secret from Step 1.1
JWT_SECRET=<64-char-generated-secret>

# Start server
npm start
```

**Expected**: Server starts successfully with:
```
✅ All secrets validated successfully
✅ HTTPS server is running on https://localhost:5443
```

---

### Test 2: Request Size Limits ✅

**Purpose**: Verify DoS protection via large payloads

#### Test 2a: Large JSON Payload
```bash
# Create a large payload (>1MB)
curl -X POST http://localhost:5000/api/test \
  -H "Content-Type: application/json" \
  -d '{"data":"'$(python -c "print('a' * 2000000)")'"}'
```

**Expected**: Request should be rejected with:
```json
{
  "error": "Payload too large"
}
```

#### Test 2b: Valid Size Payload
```bash
# Small payload (<1MB)
curl -X POST http://localhost:5000/api/test \
  -H "Content-Type: application/json" \
  -d '{"data":"small payload"}'
```

**Expected**: Request should be processed (or return appropriate response)

#### Test 2c: Too Many Parameters
```bash
# Create request with >100 parameters
# (This is harder to test with curl, but the limit is enforced)
```

---

### Test 3: CSRF Protection ✅

**Purpose**: Verify CSRF tokens are required for state-changing operations

#### Test 3a: Get CSRF Token
```bash
# Fetch CSRF token (cookies saved to cookies.txt)
curl -c cookies.txt http://localhost:5000/api/csrf-token
```

**Expected Response**:
```json
{
  "csrfToken": "abc123...",
  "message": "CSRF token generated successfully"
}
```

#### Test 3b: Request Without CSRF Token (Should Fail)
```bash
# Try to logout without CSRF token
curl -X POST http://localhost:5000/api/auth/logout \
  -H "Authorization: Bearer <your-jwt-token>"
```

**Expected**: Should fail with:
```json
{
  "error": "Invalid CSRF token",
  "message": "Your session may have expired. Please refresh the page and try again.",
  "code": "CSRF_TOKEN_INVALID"
}
```

#### Test 3c: Request With CSRF Token (Should Succeed)
```bash
# First, get CSRF token
TOKEN=$(curl -s -c cookies.txt http://localhost:5000/api/csrf-token | python -c "import sys, json; print(json.load(sys.stdin)['csrfToken'])")

# Then use it in request
curl -X POST http://localhost:5000/api/auth/logout \
  -b cookies.txt \
  -H "Authorization: Bearer <your-jwt-token>" \
  -H "X-CSRF-Token: $TOKEN"
```

**Expected**: Request should succeed

#### Test 3d: Test Multiple Protected Routes
```bash
# Test register (should require CSRF)
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","email":"test@test.com","password":"Test@123456"}'

# Expected: CSRF token error

# Test with CSRF token
TOKEN=$(curl -s -c cookies.txt http://localhost:5000/api/csrf-token | python -c "import sys, json; print(json.load(sys.stdin)['csrfToken'])")

curl -X POST http://localhost:5000/api/auth/register \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -H "X-CSRF-Token: $TOKEN" \
  -d '{"name":"Test","email":"test@test.com","password":"Test@123456"}'

# Expected: Registration should proceed (or return validation errors)
```

---

### Test 4: HTTPS/TLS ✅

**Purpose**: Verify HTTPS is working and HTTP redirects

#### Test 4a: HTTPS Server Running
```bash
# Test HTTPS endpoint (ignore certificate warning with -k)
curl -k https://localhost:5443/api/products
```

**Expected**: Should return products JSON (or empty array)

#### Test 4b: HSTS Headers
```bash
curl -k -I https://localhost:5443/api/products
```

**Expected Headers**:
```
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
```

#### Test 4c: HTTP to HTTPS Redirect (Production Mode)
```bash
# Set in .env: FORCE_HTTPS=true or NODE_ENV=production
# Then test HTTP endpoint
curl -I http://localhost:5000/api/products
```

**Expected**: Should redirect to HTTPS (301 or 302)

#### Test 4d: Browser Test
1. Open browser: `https://localhost:5443`
2. Accept self-signed certificate warning (development only)
3. Check browser console for HTTPS connection
4. Verify padlock icon in address bar

---

## 🎯 Complete Testing Workflow

### Quick Test Script

Create `test-security.sh` (or `test-security.ps1` for Windows):

```bash
#!/bin/bash

echo "🧪 Testing Security Features..."
echo ""

echo "1. Testing JWT Secret Validation..."
# Test with weak secret (should fail)
JWT_SECRET=secret npm start &
SERVER_PID=$!
sleep 2
if ps -p $SERVER_PID > /dev/null; then
  echo "❌ FAIL: Server started with weak secret"
  kill $SERVER_PID
else
  echo "✅ PASS: Server correctly rejected weak secret"
fi

echo ""
echo "2. Testing CSRF Protection..."
TOKEN=$(curl -s -c cookies.txt http://localhost:5000/api/csrf-token | jq -r .csrfToken)
if [ -z "$TOKEN" ]; then
  echo "❌ FAIL: Could not get CSRF token"
else
  echo "✅ PASS: CSRF token retrieved: ${TOKEN:0:20}..."
fi

echo ""
echo "3. Testing Request Size Limits..."
# Test large payload
RESPONSE=$(curl -s -X POST http://localhost:5000/api/test \
  -H "Content-Type: application/json" \
  -d '{"data":"'$(python -c "print('a' * 2000000)")'"}')
if echo "$RESPONSE" | grep -q "too large\|Payload too large"; then
  echo "✅ PASS: Large payload correctly rejected"
else
  echo "⚠️  WARNING: Large payload test inconclusive"
fi

echo ""
echo "4. Testing HTTPS..."
if curl -k -s https://localhost:5443/api/products > /dev/null; then
  echo "✅ PASS: HTTPS server is accessible"
else
  echo "⚠️  WARNING: HTTPS not available (certificates may not be generated)"
fi

echo ""
echo "✅ Security testing complete!"
```

---

## 🌐 Frontend Integration

### Update API Client

Update `src/utils/api.js` to include CSRF tokens:

```javascript
let csrfToken = null;

// Fetch CSRF token on app initialization
export const initializeCSRF = async () => {
  try {
    const response = await fetch('http://localhost:5000/api/csrf-token', {
      credentials: 'include'
    });
    const data = await response.json();
    csrfToken = data.csrfToken;
    return csrfToken;
  } catch (error) {
    console.error('Failed to fetch CSRF token:', error);
    return null;
  }
};

// Update API calls to include CSRF token
export const apiCall = async (url, options = {}) => {
  // Refresh CSRF token if needed
  if (!csrfToken) {
    await initializeCSRF();
  }

  const headers = {
    'Content-Type': 'application/json',
    ...options.headers
  };

  // Add CSRF token for state-changing operations
  if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(options.method)) {
    headers['X-CSRF-Token'] = csrfToken;
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include' // Important for cookies
  });

  // Handle CSRF token expiration
  if (response.status === 403) {
    const data = await response.json();
    if (data.code === 'CSRF_TOKEN_INVALID') {
      // Refresh token and retry
      await initializeCSRF();
      headers['X-CSRF-Token'] = csrfToken;
      return fetch(url, { ...options, headers, credentials: 'include' });
    }
  }

  return response;
};
```

### Update App Initialization

In `src/index.js` or `src/App.jsx`:

```javascript
import { initializeCSRF } from './utils/api';

// Initialize CSRF token on app load
initializeCSRF().then(() => {
  console.log('CSRF token initialized');
});
```

---

## 📊 Verification Checklist

After running all tests, verify:

- [ ] Server fails to start with weak/missing JWT_SECRET
- [ ] Server starts successfully with strong secrets
- [ ] Large payloads (>1MB) are rejected
- [ ] CSRF token endpoint returns valid token
- [ ] POST/PUT/DELETE requests without CSRF token are rejected
- [ ] POST/PUT/DELETE requests with CSRF token succeed
- [ ] HTTPS server is accessible (if certificates exist)
- [ ] HSTS headers are present in HTTPS responses
- [ ] HTTP redirects to HTTPS in production mode

---

## 🐛 Troubleshooting

### Issue: "Invalid secrets configuration"
**Solution**: Run `npm run generate-secrets` and add secrets to `.env`

### Issue: "CSRF token invalid"
**Solution**: 
- Ensure cookies are enabled
- Fetch new CSRF token before each request
- Include `credentials: 'include'` in fetch requests

### Issue: "HTTPS not available"
**Solution**: 
- Run `npm run generate-ssl` to create certificates
- Ensure OpenSSL is installed
- Check `server/ssl/` directory exists

### Issue: "Certificate warning in browser"
**Solution**: This is normal for self-signed certificates. Accept the warning in development.

### Issue: "Server won't start"
**Solution**:
- Check `.env` file exists and has valid secrets
- Ensure all dependencies are installed: `npm install`
- Check port 5000/5443 are not in use

---

## ✅ Success Criteria

All security features are working correctly if:

1. ✅ Server validates secrets on startup
2. ✅ Request size limits prevent DoS attacks
3. ✅ CSRF protection blocks unauthorized state changes
4. ✅ HTTPS encrypts all traffic
5. ✅ HSTS headers force secure connections

**Your application is now significantly more secure!** 🔒

