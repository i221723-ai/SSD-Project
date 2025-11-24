# Module 2: Quick Verification Guide

## 🚀 Quick Start

### 1. Run Automated Verification
```bash
cd server
npm run verify-module2
```

This will check:
- ✅ Database schema (all tables and columns)
- ✅ Indexes
- ✅ Sample data
- ✅ Encryption setup

**Expected Output:** All checks should pass ✅

---

## 📱 Frontend Quick Tests

### Test Profile Page
1. **Navigate:** Click user menu → "My Profile" or go to `/profile`
2. **Update:** Change first name, last name, phone
3. **Save:** Click "Save Profile"
4. **Verify:** Success message appears, data persists

### Test Addresses Page
1. **Navigate:** Click user menu → "Addresses" or go to `/addresses`
2. **Add:** Click "Add New Address", fill form, save
3. **Edit:** Click "Edit" on an address, modify, save
4. **Delete:** Click "Delete", confirm
5. **Verify:** All operations work, default address badge shows

### Test Payment Methods Page
1. **Navigate:** Click user menu → "Payment Methods" or go to `/payment-methods`
2. **Add Card:** Click "Add Payment Method", select "Credit/Debit Card"
   - Use test card: `4111111111111111` (Visa)
   - Card holder: "Test User"
   - Expiry: "12/25"
   - CVV: "123"
3. **Verify:** Card is added, shows masked number (**** **** **** 1234)
4. **Delete:** Click "Delete", confirm

### Test Change Password
1. **Navigate:** Go to `/change-password` or from Profile page
2. **Enter:** Current password, new password (12+ chars), confirm
3. **Submit:** Click "Change Password"
4. **Verify:** Redirects to login, old password no longer works

---

## 🔧 Backend API Quick Tests

### Test Profile API
```bash
# Get profile
curl http://localhost:5000/api/profile \
  -H "Authorization: Bearer YOUR_TOKEN"

# Update profile
curl -X PUT http://localhost:5000/api/profile \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"firstName": "John", "lastName": "Doe"}'
```

### Test Addresses API
```bash
# Get addresses
curl http://localhost:5000/api/addresses \
  -H "Authorization: Bearer YOUR_TOKEN"

# Add address
curl -X POST http://localhost:5000/api/addresses \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "label": "Home",
    "firstName": "John",
    "lastName": "Doe",
    "phone": "+1234567890",
    "addressLine1": "123 Main St",
    "city": "New York",
    "state": "NY",
    "postalCode": "10001",
    "country": "US",
    "isDefault": true
  }'
```

### Test Payment Methods API
```bash
# Get payment methods
curl http://localhost:5000/api/payment-methods \
  -H "Authorization: Bearer YOUR_TOKEN"

# Add payment method (card)
curl -X POST http://localhost:5000/api/payment-methods \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "card",
    "cardNumber": "4111111111111111",
    "cardHolderName": "John Doe",
    "expiry": "12/25",
    "cvv": "123",
    "isDefault": true
  }'
```

---

## 🗄️ Database Quick Checks

### Check Tables Exist
```sql
SELECT name FROM sqlite_master 
WHERE type='table' 
AND name IN ('user_settings', 'addresses', 'payment_methods', 'account_deletion_requests');
```

### Check Users Table Columns
```sql
PRAGMA table_info(users);
-- Should show: first_name, last_name, phone, date_of_birth, profile_picture, bio, updated_at
```

### Check Encryption (Payment Methods)
```sql
SELECT 
  id, 
  type, 
  card_brand, 
  card_last4,
  LENGTH(card_number_encrypted) as encrypted_length,
  card_number_iv IS NOT NULL as has_iv
FROM payment_methods 
WHERE type = 'card' 
LIMIT 1;

-- encrypted_length should be > 20 (encrypted data is longer)
-- has_iv should be 1 (true)
```

### Check Audit Logs
```sql
SELECT action, status, COUNT(*) as count
FROM audit_logs
WHERE action IN ('PROFILE_UPDATE', 'ADDRESS_CREATE', 'PAYMENT_METHOD_CREATE', 'PASSWORD_CHANGE')
GROUP BY action, status;
```

---

## ✅ Verification Checklist

### Database ✅
- [ ] All Module 2 tables exist
- [ ] Users table has all new columns
- [ ] Indexes are created
- [ ] `updated_at` column exists

### Backend ✅
- [ ] All API endpoints respond
- [ ] Authentication required
- [ ] Input validation works
- [ ] Encryption works (payment methods)
- [ ] Audit logging works

### Frontend ✅
- [ ] Profile page loads and works
- [ ] Addresses page loads and works
- [ ] Payment methods page loads and works
- [ ] Change password page works
- [ ] Navigation links work
- [ ] Forms validate correctly
- [ ] Success/error messages show

### Security ✅
- [ ] XSS prevention (try `<script>` in bio)
- [ ] SQL injection prevention
- [ ] Payment data is encrypted
- [ ] Users can only access own data
- [ ] Password strength validation works

---

## 🐛 Common Issues

| Issue | Solution |
|-------|----------|
| "Error updating profile" | Run `npm run add-updated-at` |
| "Invalid phone number" | Use format: `+1234567890` or `1234567890` |
| "Invalid card number" | Use test card: `4111111111111111` |
| Tables missing | Run `npm run migrate-module2` |
| Can't access pages | Make sure you're logged in |

---

## 📊 Success Indicators

✅ **Module 2 is working correctly when:**
1. Verification script shows all checks passed
2. All 4 frontend pages load without errors
3. You can add/edit/delete addresses
4. You can add/edit/delete payment methods
5. Profile updates save successfully
6. Password change works
7. Payment data is encrypted in database
8. All operations are logged in audit_logs

---

**For detailed testing, see:** `MODULE2_TESTING_GUIDE.md`

