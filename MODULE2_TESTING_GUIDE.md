# Module 2: User Profile Management - Testing & Verification Guide

**Date**: November 16, 2025  
**Status**: Complete Implementation  
**Purpose**: Comprehensive testing guide to verify all Module 2 features

---

## 📋 Pre-Testing Checklist

### 1. Database Setup
- [ ] Run migration: `cd server && npm run migrate-module2`
- [ ] Run updated_at migration: `cd server && npm run add-updated-at`
- [ ] Verify tables exist: `user_settings`, `addresses`, `payment_methods`, `account_deletion_requests`
- [ ] Verify `users` table has new columns: `first_name`, `last_name`, `phone`, `date_of_birth`, `profile_picture`, `bio`, `updated_at`

### 2. Backend Server
- [ ] Server is running: `cd server && npm run dev`
- [ ] No startup errors in console
- [ ] Database connection successful

### 3. Frontend
- [ ] Frontend is running: `npm start`
- [ ] User is logged in (required for all Module 2 features)

---

## 🧪 Testing Procedures

### **Section 1: Profile Management**

#### Test 1.1: View Profile
**Steps:**
1. Navigate to `/profile` or click "My Profile" from user dropdown
2. Verify profile loads without errors
3. Check that all fields display correctly

**Expected Results:**
- ✅ Profile page loads successfully
- ✅ Shows current user information (name, email, etc.)
- ✅ Settings section displays with current preferences
- ✅ No console errors

**Backend Verification:**
```bash
# Test API endpoint directly
curl -X GET http://localhost:5000/api/profile \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json"
```

**Expected Response:**
```json
{
  "id": 1,
  "name": "User Name",
  "email": "user@example.com",
  "first_name": "...",
  "last_name": "...",
  "phone": "...",
  "date_of_birth": "...",
  "profile_picture": "...",
  "bio": "...",
  "settings": {
    "email_notifications": 1,
    "sms_notifications": 0,
    ...
  }
}
```

---

#### Test 1.2: Update Profile - Basic Info
**Steps:**
1. Go to `/profile`
2. Fill in First Name: "John"
3. Fill in Last Name: "Doe"
4. Click "Save Profile"

**Expected Results:**
- ✅ Success toast notification appears
- ✅ Profile updates without page reload
- ✅ Changes persist after refresh
- ✅ No errors in console

**Backend Verification:**
```bash
curl -X PUT http://localhost:5000/api/profile \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "John",
    "lastName": "Doe"
  }'
```

**Database Check:**
```sql
SELECT first_name, last_name, updated_at FROM users WHERE id = YOUR_USER_ID;
```

---

#### Test 1.3: Update Profile - Phone Number
**Steps:**
1. Enter phone number: "+1234567890"
2. Click "Save Profile"

**Expected Results:**
- ✅ Phone number validates correctly
- ✅ Invalid formats show error (e.g., "123" should fail)
- ✅ Valid phone saves successfully

**Test Cases:**
- ✅ Valid: "+1234567890", "1234567890", "(123) 456-7890"
- ❌ Invalid: "123", "abc", empty string (if required)

---

#### Test 1.4: Update Profile - Date of Birth
**Steps:**
1. Select a date of birth
2. Click "Save Profile"

**Expected Results:**
- ✅ Date saves correctly
- ✅ Future dates are rejected
- ✅ Users under 13 years old are rejected
- ✅ Valid dates save successfully

**Test Cases:**
- ✅ Valid: Date 13+ years ago
- ❌ Invalid: Future date, date less than 13 years ago

---

#### Test 1.5: Update Profile - Profile Picture & Bio
**Steps:**
1. Enter profile picture URL: "https://example.com/image.jpg"
2. Enter bio: "This is my bio"
3. Click "Save Profile"

**Expected Results:**
- ✅ Both fields save correctly
- ✅ Empty values are handled gracefully
- ✅ URLs are validated (if implemented)

---

#### Test 1.6: Update Settings
**Steps:**
1. Toggle "Email Notifications" checkbox
2. Toggle "Privacy Profile Visible" checkbox
3. Click "Save Settings"

**Expected Results:**
- ✅ Settings save successfully
- ✅ Changes persist after refresh
- ✅ All checkboxes work independently

**Database Check:**
```sql
SELECT * FROM user_settings WHERE user_id = YOUR_USER_ID;
```

---

### **Section 2: Address Management**

#### Test 2.1: View Addresses
**Steps:**
1. Navigate to `/addresses`
2. Verify page loads

**Expected Results:**
- ✅ Addresses page loads
- ✅ Shows existing addresses (if any)
- ✅ Shows "No addresses found" if empty

**Backend Verification:**
```bash
curl -X GET http://localhost:5000/api/addresses \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

#### Test 2.2: Add New Address
**Steps:**
1. Click "Add New Address"
2. Fill in all required fields:
   - Label: "Home"
   - First Name: "John"
   - Last Name: "Doe"
   - Phone: "+1234567890"
   - Address Line 1: "123 Main St"
   - City: "New York"
   - State: "NY"
   - Postal Code: "10001"
   - Country: "US"
3. Check "Set as default address"
4. Click "Add Address"

**Expected Results:**
- ✅ Address is added successfully
- ✅ Success toast appears
- ✅ Address appears in the list
- ✅ Default badge shows if set as default
- ✅ Other addresses lose default status if this is set as default

**Database Check:**
```sql
SELECT * FROM addresses WHERE user_id = YOUR_USER_ID ORDER BY created_at DESC LIMIT 1;
```

---

#### Test 2.3: Edit Address
**Steps:**
1. Click "Edit" on an existing address
2. Change the label to "Work"
3. Update city to "Boston"
4. Click "Update Address"

**Expected Results:**
- ✅ Address updates successfully
- ✅ Changes are reflected immediately
- ✅ Form closes after update

**Backend Verification:**
```bash
curl -X PUT http://localhost:5000/api/addresses/ADDRESS_ID \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "label": "Work",
    "city": "Boston"
  }'
```

---

#### Test 2.4: Delete Address
**Steps:**
1. Click "Delete" on an address
2. Confirm deletion in the dialog

**Expected Results:**
- ✅ Address is deleted
- ✅ Success toast appears
- ✅ Address disappears from list
- ✅ Cannot delete if it's the only address (optional validation)

**Database Check:**
```sql
SELECT * FROM addresses WHERE id = DELETED_ADDRESS_ID;
-- Should return no rows
```

---

#### Test 2.5: Set Default Address
**Steps:**
1. Add/edit an address
2. Check "Set as default address"
3. Save

**Expected Results:**
- ✅ Address is marked as default
- ✅ Other addresses lose default status
- ✅ Default badge appears on the address card

**Database Check:**
```sql
SELECT id, label, is_default FROM addresses WHERE user_id = YOUR_USER_ID;
-- Only one should have is_default = 1
```

---

### **Section 3: Payment Methods**

#### Test 3.1: View Payment Methods
**Steps:**
1. Navigate to `/payment-methods`
2. Verify page loads

**Expected Results:**
- ✅ Payment methods page loads
- ✅ Shows existing payment methods (if any)
- ✅ Card numbers are masked (shows only last 4 digits)
- ✅ Shows "No payment methods found" if empty

**Backend Verification:**
```bash
curl -X GET http://localhost:5000/api/payment-methods \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Expected Response:**
```json
[
  {
    "id": 1,
    "type": "card",
    "card_brand": "visa",
    "card_last4": "1234",
    "cardNumber": "**** **** **** 1234",
    "is_default": 1
  }
]
```

---

#### Test 3.2: Add Credit Card
**Steps:**
1. Click "Add Payment Method"
2. Select "Credit/Debit Card"
3. Fill in:
   - Card Number: "4111111111111111" (test Visa)
   - Card Holder Name: "John Doe"
   - Expiry: "12/25"
   - CVV: "123"
4. Check "Set as default"
5. Click "Add Payment Method"

**Expected Results:**
- ✅ Card validates (Luhn algorithm)
- ✅ Invalid card numbers are rejected
- ✅ Card brand is detected automatically
- ✅ Card is added successfully
- ✅ Card number is encrypted in database
- ✅ Only last 4 digits are shown in UI

**Test Card Numbers:**
- ✅ Valid: "4111111111111111" (Visa), "5555555555554444" (Mastercard)
- ❌ Invalid: "1234567890123456" (fails Luhn check)

**Database Check:**
```sql
SELECT id, type, card_brand, card_last4, card_number_encrypted, card_number_iv 
FROM payment_methods WHERE user_id = YOUR_USER_ID;
-- card_number_encrypted should be encrypted, not plain text
```

---

#### Test 3.3: Add Digital Wallet
**Steps:**
1. Click "Add Payment Method"
2. Select "Digital Wallet"
3. Select wallet type: "PayPal"
4. Enter wallet ID: "user@example.com"
5. Click "Add Payment Method"

**Expected Results:**
- ✅ Digital wallet is added successfully
- ✅ Wallet type and ID are saved
- ✅ Appears in payment methods list

---

#### Test 3.4: Add Bank Transfer
**Steps:**
1. Click "Add Payment Method"
2. Select "Bank Transfer"
3. Fill in:
   - Bank Name: "Chase Bank"
   - Account Number: "1234567890"
   - Routing Number: "021000021"
4. Click "Add Payment Method"

**Expected Results:**
- ✅ Bank details are added
- ✅ Account and routing numbers are encrypted
- ✅ Appears in payment methods list

**Database Check:**
```sql
SELECT bank_account_encrypted, bank_routing_encrypted 
FROM payment_methods WHERE type = 'bank_transfer';
-- Should be encrypted, not plain text
```

---

#### Test 3.5: Edit Payment Method
**Steps:**
1. Click "Edit" on a payment method
2. Update card holder name or expiry date
3. Click "Update Payment Method"

**Expected Results:**
- ✅ Payment method updates successfully
- ✅ Cannot edit card number (security)
- ✅ Can update expiry date and holder name

---

#### Test 3.6: Delete Payment Method
**Steps:**
1. Click "Delete" on a payment method
2. Confirm deletion

**Expected Results:**
- ✅ Payment method is soft-deleted (is_active = 0)
- ✅ Disappears from list
- ✅ Data remains encrypted in database

**Database Check:**
```sql
SELECT is_active FROM payment_methods WHERE id = DELETED_ID;
-- Should be 0 (soft deleted)
```

---

#### Test 3.7: Set Default Payment Method
**Steps:**
1. Add/edit a payment method
2. Check "Set as default"
3. Save

**Expected Results:**
- ✅ Payment method is marked as default
- ✅ Other methods lose default status
- ✅ Default badge appears

---

### **Section 4: Password Management**

#### Test 4.1: Change Password
**Steps:**
1. Navigate to `/change-password` or click from Profile page
2. Enter current password
3. Enter new password (12+ chars, complexity required)
4. Confirm new password
5. Click "Change Password"

**Expected Results:**
- ✅ Old password is verified
- ✅ New password strength is validated
- ✅ Password confirmation must match
- ✅ Password changes successfully
- ✅ User is logged out and redirected to login
- ✅ All sessions except current are invalidated

**Test Cases:**
- ✅ Valid: Strong password (12+ chars, mixed case, number, special)
- ❌ Invalid: Weak password, wrong old password, mismatched confirmation

**Backend Verification:**
```bash
curl -X POST http://localhost:5000/api/profile/change-password \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "oldPassword": "current_password",
    "newPassword": "NewSecurePass123!",
    "passwordConfirmation": "NewSecurePass123!"
  }'
```

**Database Check:**
```sql
-- Password should be hashed with Argon2id
SELECT password FROM users WHERE id = YOUR_USER_ID;
-- Should be a long hash string, not plain text
```

---

### **Section 5: Account Deletion**

#### Test 5.1: Request Account Deletion
**Steps:**
1. Navigate to Profile page
2. Find "Account Deletion" section (if implemented in UI)
3. Enter password
4. Enter reason (optional)
5. Click "Delete Account"

**Expected Results:**
- ✅ Deletion request is created
- ✅ Scheduled for 30 days from now
- ✅ Status is "pending"
- ✅ User can still login during grace period

**Backend Verification:**
```bash
curl -X POST http://localhost:5000/api/profile/delete-account \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "password": "user_password",
    "reason": "No longer needed"
  }'
```

**Database Check:**
```sql
SELECT * FROM account_deletion_requests WHERE user_id = YOUR_USER_ID;
-- Should show scheduled_deletion_date 30 days from now
```

---

#### Test 5.2: Cancel Account Deletion
**Steps:**
1. If deletion is requested, find cancel option
2. Click "Cancel Deletion"

**Expected Results:**
- ✅ Deletion request is cancelled
- ✅ Status changes to "cancelled"
- ✅ Account remains active

---

### **Section 6: Security Verification**

#### Test 6.1: Input Validation
**Test Cases:**
- ✅ XSS Prevention: Try `<script>alert('xss')</script>` in bio field
- ✅ SQL Injection: Try `'; DROP TABLE users; --` in any field
- ✅ Phone Validation: Invalid formats are rejected
- ✅ Email Validation: Email field is read-only (cannot be changed)

**Expected Results:**
- ✅ XSS attempts are sanitized/escaped
- ✅ SQL injection attempts fail safely
- ✅ Invalid inputs show appropriate error messages

---

#### Test 6.2: Authentication & Authorization
**Test Cases:**
- ✅ Access `/profile` without login → Should redirect to login
- ✅ Access `/addresses` without login → Should redirect to login
- ✅ Access `/payment-methods` without login → Should redirect to login
- ✅ Try to access another user's data via API → Should return 404/403

**Expected Results:**
- ✅ All endpoints require authentication
- ✅ Users can only access their own data
- ✅ Proper error messages for unauthorized access

---

#### Test 6.3: Data Encryption
**Database Checks:**
```sql
-- Payment methods should be encrypted
SELECT 
  card_number_encrypted, 
  card_number_iv,
  cvv_encrypted,
  cvv_iv,
  bank_account_encrypted,
  bank_account_iv
FROM payment_methods 
WHERE user_id = YOUR_USER_ID;

-- Verify data is encrypted (not plain text)
-- card_number_encrypted should be a hex string, not the actual card number
```

**Expected Results:**
- ✅ Card numbers are encrypted (AES-256-CBC)
- ✅ CVV is encrypted
- ✅ Bank account numbers are encrypted
- ✅ IV (Initialization Vector) is stored separately
- ✅ Decryption only happens when needed (for editing)

---

#### Test 6.4: Audit Logging
**Database Check:**
```sql
SELECT * FROM audit_logs 
WHERE action IN ('PROFILE_UPDATE', 'ADDRESS_CREATE', 'PAYMENT_METHOD_CREATE', 'PASSWORD_CHANGE')
ORDER BY created_at DESC 
LIMIT 10;
```

**Expected Results:**
- ✅ All profile updates are logged
- ✅ All address operations are logged
- ✅ All payment method operations are logged
- ✅ Password changes are logged
- ✅ Logs include IP address, user agent, timestamp
- ✅ Logs include success/failure status

---

## 🔍 Quick Verification Commands

### Check Database Schema
```bash
cd server
node -e "const sqlite3 = require('sqlite3').verbose(); const path = require('path'); const db = new sqlite3.Database(path.join(__dirname, 'database', 'ecommerce.db')); db.all('PRAGMA table_info(users)', (err, rows) => { if (err) console.error(err); else { console.log('Users columns:', rows.map(r => r.name).join(', ')); } db.close(); });"
```

### Check All Module 2 Tables
```bash
cd server
node -e "const sqlite3 = require('sqlite3').verbose(); const path = require('path'); const db = new sqlite3.Database(path.join(__dirname, 'database', 'ecommerce.db')); db.all(\"SELECT name FROM sqlite_master WHERE type='table' AND name IN ('user_settings', 'addresses', 'payment_methods', 'account_deletion_requests')\", (err, rows) => { if (err) console.error(err); else { console.log('Module 2 tables:', rows.map(r => r.name).join(', ')); } db.close(); });"
```

### Test API Endpoints (using curl or Postman)

**Get Profile:**
```bash
curl -X GET http://localhost:5000/api/profile \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Update Profile:**
```bash
curl -X PUT http://localhost:5000/api/profile \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"firstName": "Test", "lastName": "User"}'
```

**Get Addresses:**
```bash
curl -X GET http://localhost:5000/api/addresses \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Get Payment Methods:**
```bash
curl -X GET http://localhost:5000/api/payment-methods \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## ✅ Final Verification Checklist

### Backend
- [ ] All API endpoints respond correctly
- [ ] Authentication is required for all endpoints
- [ ] Input validation works (phone, card numbers, etc.)
- [ ] Data encryption works (payment methods)
- [ ] Audit logging records all operations
- [ ] Error handling is proper (no info leakage)

### Frontend
- [ ] All pages load without errors
- [ ] Forms validate input correctly
- [ ] Success/error messages display properly
- [ ] Navigation works (navbar links)
- [ ] Data persists after page refresh
- [ ] Loading states work correctly

### Database
- [ ] All tables exist and have correct schema
- [ ] Data is stored correctly
- [ ] Encryption is working (check payment_methods table)
- [ ] Foreign keys work (cascade deletes)
- [ ] Indexes exist for performance

### Security
- [ ] XSS prevention (input sanitization)
- [ ] SQL injection prevention (parameterized queries)
- [ ] Data encryption (AES-256-CBC for payment data)
- [ ] Authentication required
- [ ] Authorization (users can only access own data)
- [ ] Audit logging active

---

## 🐛 Common Issues & Solutions

### Issue: "Error updating profile" (500 error)
**Solution:** 
- Check if `updated_at` column exists: Run `npm run add-updated-at`
- Check server console for detailed error messages
- Verify database connection

### Issue: "Invalid phone number format"
**Solution:**
- Phone must be 10-15 digits, may start with +
- Format: `+1234567890` or `1234567890`

### Issue: "Invalid card number"
**Solution:**
- Card must pass Luhn algorithm validation
- Use test cards: `4111111111111111` (Visa) or `5555555555554444` (Mastercard)

### Issue: Payment method not showing
**Solution:**
- Check if `is_active = 1` in database
- Soft-deleted methods won't show

### Issue: Address/payment method belongs to wrong user
**Solution:**
- This should never happen - verify authorization checks
- Check `user_id` in database matches logged-in user

---

## 📊 Success Criteria

Module 2 is **fully implemented** when:

1. ✅ All 4 frontend pages work (Profile, ChangePassword, Addresses, PaymentMethods)
2. ✅ All CRUD operations work for addresses
3. ✅ All CRUD operations work for payment methods
4. ✅ Profile updates work (all fields)
5. ✅ Settings updates work
6. ✅ Password change works with old password verification
7. ✅ Account deletion request works
8. ✅ All data is properly encrypted (payment methods)
9. ✅ All operations are audit logged
10. ✅ All security features work (validation, sanitization, encryption)

---

## 📝 Testing Report Template

After completing all tests, document:

```
Module 2 Testing Report
Date: ___________
Tester: ___________

Backend Tests:
- Profile API: [ ] Pass [ ] Fail
- Addresses API: [ ] Pass [ ] Fail
- Payment Methods API: [ ] Pass [ ] Fail
- Password Change API: [ ] Pass [ ] Fail

Frontend Tests:
- Profile Page: [ ] Pass [ ] Fail
- Addresses Page: [ ] Pass [ ] Fail
- Payment Methods Page: [ ] Pass [ ] Fail
- Change Password Page: [ ] Pass [ ] Fail

Security Tests:
- Input Validation: [ ] Pass [ ] Fail
- Data Encryption: [ ] Pass [ ] Fail
- Authentication: [ ] Pass [ ] Fail
- Audit Logging: [ ] Pass [ ] Fail

Issues Found:
1. 
2. 
3. 

Overall Status: [ ] Complete [ ] Needs Fixes
```

---

**Happy Testing! 🚀**

