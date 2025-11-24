# Quick Start Guide - Security Features

## 🚀 Fast Setup (5 minutes)

### 1. Generate Secrets
```bash
cd server
npm run generate-secrets
```

### 2. Create .env File
Create `server/.env`:
```env
JWT_SECRET=<paste-generated-secret-here>
REFRESH_TOKEN_SECRET=<paste-different-secret-here>
PORT=5000
HTTPS_PORT=5443
```

### 3. Install Dependencies
```bash
npm install
```

### 4. (Optional) Generate SSL Certificates
```bash
npm run generate-ssl
```

### 5. Start Server
```bash
npm start
```

---

## 🧪 Quick Tests

### Test 1: Secret Validation
```bash
# Should FAIL - weak secret
JWT_SECRET=secret npm start
```

### Test 2: CSRF Protection
```bash
# Get token
curl http://localhost:5000/api/csrf-token

# Try without token (should fail)
curl -X POST http://localhost:5000/api/auth/logout
```

### Test 3: HTTPS
```bash
# Test HTTPS (if certificates exist)
curl -k https://localhost:5443/api/products
```

---

## ✅ All Working?

If all tests pass, your security features are properly configured! 🎉

