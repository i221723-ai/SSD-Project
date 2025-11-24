const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// Helper function to get auth token from localStorage
const getToken = () => {
  return localStorage.getItem('token');
};

// Helper function to set auth token
const setToken = (token) => {
  localStorage.setItem('token', token);
};

// Helper function to remove auth token
const removeToken = () => {
  localStorage.removeItem('token');
};

// Helper function to get headers
const getHeaders = (includeAuth = false) => {
  const headers = {
    'Content-Type': 'application/json',
  };
  if (includeAuth) {
    const token = getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }
  return headers;
};

// In-memory cache for CSRF token (short-lived)
let _csrfToken = null;

// Fetch CSRF token from server (cookie-based). Call before any state-changing request.
const fetchCsrfToken = async () => {
  try {
    const res = await fetch(`${API_BASE_URL}/csrf-token`, {
      method: 'GET',
      credentials: 'include'
    });
    const json = await res.json();
    if (res.ok && json.csrfToken) {
      _csrfToken = json.csrfToken;
      return _csrfToken;
    }
    return null;
  } catch (err) {
    return null;
  }
};

// API functions
export const api = {
  // Auth
  register: async (name, email, password, passwordConfirmation, captchaToken = null) => {
    // ensure CSRF token is fetched and cookies are included
    const token = _csrfToken || await fetchCsrfToken();
    const headers = getHeaders();
    if (token) headers['X-CSRF-Token'] = token;
    const response = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify({ name, email, password, passwordConfirmation, captchaToken }),
    });
    const data = await response.json();
    if (response.ok && data.token) {
      setToken(data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
    }
    return data;
  },

  login: async (email, password) => {
    // ensure CSRF token is fetched and cookies are included
    const token = _csrfToken || await fetchCsrfToken();
    const headers = getHeaders();
    if (token) headers['X-CSRF-Token'] = token;
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });
    const data = await response.json();
    if (response.ok && data.token) {
      setToken(data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
    } else if (!response.ok) {
      // If error, include it in the response or throw
      const err = new Error(data.error || response.statusText || 'Login failed');
      err.status = response.status;
      err.emailVerificationRequired = data.emailVerificationRequired || false;
      throw err;
    }
    return data;
  },

  logout: async () => {
    const token = getToken();
    if (token) {
      try {
        // include CSRF token and credentials
        const csrf = _csrfToken || await fetchCsrfToken();
        const headers = getHeaders(true);
        if (csrf) headers['X-CSRF-Token'] = csrf;
        await fetch(`${API_BASE_URL}/auth/logout`, {
          method: 'POST',
          headers,
          credentials: 'include'
        });
      } catch (error) {
        console.error('Logout error:', error);
      }
    }
    removeToken();
    localStorage.removeItem('user');
  },

  // Email verification
  verifyEmail: async (otp, email) => {
    // Fetch CSRF token before verification
    const token = _csrfToken || await fetchCsrfToken();
    const headers = getHeaders();
    if (token) headers['X-CSRF-Token'] = token;
    
    const response = await fetch(`${API_BASE_URL}/auth/verify-email`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify({ otp, email }),
    });
    const data = await response.json();
    if (!response.ok) {
      const err = new Error(data.error || 'Email verification failed');
      err.status = response.status;
      throw err;
    }
    // If verification successful and token is returned, store it
    if (response.ok && data.token) {
      setToken(data.token);
      if (data.user) {
        localStorage.setItem('user', JSON.stringify(data.user));
      }
    }
    return data;
  },

  resendOTP: async (email) => {
    // Fetch CSRF token before resend
    const token = _csrfToken || await fetchCsrfToken();
    const headers = getHeaders();
    if (token) headers['X-CSRF-Token'] = token;
    
    const response = await fetch(`${API_BASE_URL}/auth/resend-otp`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify({ email }),
    });
    return response.json();
  },

  // Password reset
  forgotPassword: async (email) => {
    const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ email }),
    });
    return response.json();
  },

  resetPassword: async (token, newPassword, passwordConfirmation) => {
    const response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ token, newPassword, passwordConfirmation }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Password reset failed');
    }
    return data;
  },

  // Device management
  getDevices: async () => {
    const response = await fetch(`${API_BASE_URL}/auth/devices`, {
      headers: getHeaders(true),
    });
    const data = await response.json().catch(() => null);
    // If server returned non-OK, surface a readable error
    if (!response.ok) {
      const message = data && data.error ? data.error : 'Failed to fetch devices';
      throw new Error(message);
    }
    // Normalize response: prefer an array, handle { devices: [...] } or single object
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.devices)) return data.devices;
    // If response is null or unexpected, return empty array to avoid runtime errors
    return [];
  },

  getLoginHistory: async (limit = 50) => {
    const response = await fetch(`${API_BASE_URL}/auth/login-history?limit=${limit}`, {
      headers: getHeaders(true),
    });
    return response.json();
  },

  // Products
  getProducts: async (category = null) => {
    const url = category
      ? `${API_BASE_URL}/products/category/${category}`
      : `${API_BASE_URL}/products`;
    const response = await fetch(url);
    return response.json();
  },

  getProduct: async (id) => {
    const response = await fetch(`${API_BASE_URL}/products/${id}`);
    return response.json();
  },

  // Cart
  getCart: async () => {
    const response = await fetch(`${API_BASE_URL}/cart`, {
      headers: getHeaders(true),
    });
    return response.json();
  },

  addToCart: async (productId, quantity = 1) => {
    const response = await fetch(`${API_BASE_URL}/cart`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({ product_id: productId, quantity }),
    });
    return response.json();
  },

  updateCartItem: async (cartId, quantity) => {
    const response = await fetch(`${API_BASE_URL}/cart/${cartId}`, {
      method: 'PUT',
      headers: getHeaders(true),
      body: JSON.stringify({ quantity }),
    });
    return response.json();
  },

  removeFromCart: async (cartId) => {
    const response = await fetch(`${API_BASE_URL}/cart/${cartId}`, {
      method: 'DELETE',
      headers: getHeaders(true),
    });
    return response.json();
  },

  clearCart: async () => {
    const response = await fetch(`${API_BASE_URL}/cart`, {
      method: 'DELETE',
      headers: getHeaders(true),
    });
    return response.json();
  },

  // Orders
  createOrder: async (shippingAddress, paymentMethod) => {
    const response = await fetch(`${API_BASE_URL}/orders`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({ shipping_address: shippingAddress, payment_method: paymentMethod }),
    });
    return response.json();
  },

  getOrders: async () => {
    const response = await fetch(`${API_BASE_URL}/orders`, {
      headers: getHeaders(true),
    });
    return response.json();
  },

  getOrder: async (orderId) => {
    const response = await fetch(`${API_BASE_URL}/orders/${orderId}`, {
      headers: getHeaders(true),
    });
    return response.json();
  },

  // Profile Management
  getProfile: async () => {
    const response = await fetch(`${API_BASE_URL}/profile`, {
      headers: getHeaders(true),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      // prefer server-provided error message
      const message = data && data.error ? data.error : response.statusText || 'Failed to fetch profile';
      // include status for better client-side handling
      const err = new Error(message);
      err.status = response.status;
      throw err;
    }
    return data;
  },

  updateProfile: async (profileData) => {
    // Fetch CSRF token before update
    const token = _csrfToken || await fetchCsrfToken();
    const headers = getHeaders(true);
    if (token) headers['X-CSRF-Token'] = token;
    const response = await fetch(`${API_BASE_URL}/profile`, {
      method: 'PUT',
      headers,
      credentials: 'include',
      body: JSON.stringify(profileData),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to update profile');
    }
    return data;
  },

  updateSettings: async (settings) => {
    // Fetch CSRF token before update
    const token = _csrfToken || await fetchCsrfToken();
    const headers = getHeaders(true);
    if (token) headers['X-CSRF-Token'] = token;
    const response = await fetch(`${API_BASE_URL}/profile/settings`, {
      method: 'PUT',
      headers,
      credentials: 'include',
      body: JSON.stringify(settings),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to update settings');
    }
    return data;
  },

  changePassword: async (oldPassword, newPassword, passwordConfirmation) => {
    // Fetch CSRF token before change
    const token = _csrfToken || await fetchCsrfToken();
    const headers = getHeaders(true);
    if (token) headers['X-CSRF-Token'] = token;
    const response = await fetch(`${API_BASE_URL}/profile/change-password`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify({ oldPassword, newPassword, passwordConfirmation }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to change password');
    }
    return data;
  },

  requestAccountDeletion: async (reason, password) => {
    const response = await fetch(`${API_BASE_URL}/profile/delete-account`, {
      method: 'POST',
      headers: getHeaders(true),
      body: JSON.stringify({ reason, password }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to request account deletion');
    }
    return data;
  },

  cancelAccountDeletion: async () => {
    const response = await fetch(`${API_BASE_URL}/profile/cancel-deletion`, {
      method: 'POST',
      headers: getHeaders(true),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to cancel deletion');
    }
    return data;
  },

  // Address Management
  getAddresses: async () => {
    const response = await fetch(`${API_BASE_URL}/addresses`, {
      headers: getHeaders(true),
    });
    if (!response.ok) {
      throw new Error('Failed to fetch addresses');
    }
    return response.json();
  },

  getAddress: async (addressId) => {
    const response = await fetch(`${API_BASE_URL}/addresses/${addressId}`, {
      headers: getHeaders(true),
    });
    if (!response.ok) {
      throw new Error('Failed to fetch address');
    }
    return response.json();
  },

  addAddress: async (addressData) => {
    // Fetch CSRF token before adding
    const token = _csrfToken || await fetchCsrfToken();
    const headers = getHeaders(true);
    if (token) headers['X-CSRF-Token'] = token;
    const response = await fetch(`${API_BASE_URL}/addresses`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(addressData),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to add address');
    }
    return data;
  },

  updateAddress: async (addressId, addressData) => {
    // Fetch CSRF token before updating
    const token = _csrfToken || await fetchCsrfToken();
    const headers = getHeaders(true);
    if (token) headers['X-CSRF-Token'] = token;
    const response = await fetch(`${API_BASE_URL}/addresses/${addressId}`, {
      method: 'PUT',
      headers,
      credentials: 'include',
      body: JSON.stringify(addressData),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to update address');
    }
    return data;
  },

  deleteAddress: async (addressId) => {
    // Fetch CSRF token before deleting
    const token = _csrfToken || await fetchCsrfToken();
    const headers = getHeaders(true);
    if (token) headers['X-CSRF-Token'] = token;
    const response = await fetch(`${API_BASE_URL}/addresses/${addressId}`, {
      method: 'DELETE',
      headers,
      credentials: 'include',
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to delete address');
    }
    return data;
  },

  // Payment Methods
  getPaymentMethods: async () => {
    const response = await fetch(`${API_BASE_URL}/payment-methods`, {
      headers: getHeaders(true),
    });
    if (!response.ok) {
      throw new Error('Failed to fetch payment methods');
    }
    return response.json();
  },

  getPaymentMethod: async (methodId) => {
    const response = await fetch(`${API_BASE_URL}/payment-methods/${methodId}`, {
      headers: getHeaders(true),
    });
    if (!response.ok) {
      throw new Error('Failed to fetch payment method');
    }
    return response.json();
  },

  addPaymentMethod: async (paymentData) => {
    // Fetch CSRF token before adding
    const token = _csrfToken || await fetchCsrfToken();
    const headers = getHeaders(true);
    if (token) headers['X-CSRF-Token'] = token;
    const response = await fetch(`${API_BASE_URL}/payment-methods`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(paymentData),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to add payment method');
    }
    return data;
  },

  updatePaymentMethod: async (methodId, paymentData) => {
    // Fetch CSRF token before updating
    const token = _csrfToken || await fetchCsrfToken();
    const headers = getHeaders(true);
    if (token) headers['X-CSRF-Token'] = token;
    const response = await fetch(`${API_BASE_URL}/payment-methods/${methodId}`, {
      method: 'PUT',
      headers,
      credentials: 'include',
      body: JSON.stringify(paymentData),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to update payment method');
    }
    return data;
  },

  deletePaymentMethod: async (methodId) => {
    // Fetch CSRF token before deleting
    const token = _csrfToken || await fetchCsrfToken();
    const headers = getHeaders(true);
    if (token) headers['X-CSRF-Token'] = token;
    const response = await fetch(`${API_BASE_URL}/payment-methods/${methodId}`, {
      method: 'DELETE',
      headers,
      credentials: 'include',
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to delete payment method');
    }
    return data;
  },

  // Admin API endpoints
  admin: {
    // User Management
    getUsers: async (params = {}) => {
      const queryParams = new URLSearchParams(params).toString();
      const response = await fetch(`${API_BASE_URL}/admin/users?${queryParams}`, {
        headers: getHeaders(true),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch users');
      }
      return data;
    },

    getUser: async (userId) => {
      const response = await fetch(`${API_BASE_URL}/admin/users/${userId}`, {
        headers: getHeaders(true),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch user');
      }
      return data;
    },

    updateUser: async (userId, userData) => {
      const response = await fetch(`${API_BASE_URL}/admin/users/${userId}`, {
        method: 'PUT',
        headers: getHeaders(true),
        body: JSON.stringify(userData),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to update user');
      }
      return data;
    },

    deleteUser: async (userId) => {
      const response = await fetch(`${API_BASE_URL}/admin/users/${userId}`, {
        method: 'DELETE',
        headers: getHeaders(true),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to delete user');
      }
      return data;
    },

    bulkUserOperation: async (action, userIds) => {
      const response = await fetch(`${API_BASE_URL}/admin/users/bulk`, {
        method: 'POST',
        headers: getHeaders(true),
        body: JSON.stringify({ action, user_ids: userIds }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to perform bulk operation');
      }
      return data;
    },

    // Product Management
    getProducts: async (params = {}) => {
      const queryParams = new URLSearchParams(params).toString();
      const response = await fetch(`${API_BASE_URL}/admin/products?${queryParams}`, {
        headers: getHeaders(true),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch products');
      }
      return data;
    },

    createProduct: async (productData) => {
      const response = await fetch(`${API_BASE_URL}/admin/products`, {
        method: 'POST',
        headers: getHeaders(true),
        body: JSON.stringify(productData),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to create product');
      }
      return data;
    },

    updateProduct: async (productId, productData) => {
      const response = await fetch(`${API_BASE_URL}/admin/products/${productId}`, {
        method: 'PUT',
        headers: getHeaders(true),
        body: JSON.stringify(productData),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to update product');
      }
      return data;
    },

    deleteProduct: async (productId) => {
      const response = await fetch(`${API_BASE_URL}/admin/products/${productId}`, {
        method: 'DELETE',
        headers: getHeaders(true),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to delete product');
      }
      return data;
    },

    approveProduct: async (productId) => {
      const response = await fetch(`${API_BASE_URL}/admin/products/${productId}/approve`, {
        method: 'POST',
        headers: getHeaders(true),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to approve product');
      }
      return data;
    },

    // Order Management
    getOrders: async (params = {}) => {
      const queryParams = new URLSearchParams(params).toString();
      const response = await fetch(`${API_BASE_URL}/admin/orders?${queryParams}`, {
        headers: getHeaders(true),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch orders');
      }
      return data;
    },

    getOrder: async (orderId) => {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${orderId}`, {
        headers: getHeaders(true),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch order');
      }
      return data;
    },

    updateOrderStatus: async (orderId, status) => {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${orderId}/status`, {
        method: 'PUT',
        headers: getHeaders(true),
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to update order status');
      }
      return data;
    },

    refundOrder: async (orderId, amount, reason) => {
      const response = await fetch(`${API_BASE_URL}/admin/orders/${orderId}/refund`, {
        method: 'POST',
        headers: getHeaders(true),
        body: JSON.stringify({ amount, reason }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to process refund');
      }
      return data;
    },

    // Analytics
    getSalesAnalytics: async (params = {}) => {
      const queryParams = new URLSearchParams(params).toString();
      const response = await fetch(`${API_BASE_URL}/admin/analytics/sales?${queryParams}`, {
        headers: getHeaders(true),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch sales analytics');
      }
      return data;
    },

    getUserAnalytics: async () => {
      const response = await fetch(`${API_BASE_URL}/admin/analytics/users`, {
        headers: getHeaders(true),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch user analytics');
      }
      return data;
    },

    getProductAnalytics: async () => {
      const response = await fetch(`${API_BASE_URL}/admin/analytics/products`, {
        headers: getHeaders(true),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch product analytics');
      }
      return data;
    },

    // System Settings
    getSettings: async () => {
      const response = await fetch(`${API_BASE_URL}/admin/settings`, {
        headers: getHeaders(true),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch settings');
      }
      return data;
    },

    updateSettings: async (settings) => {
      const response = await fetch(`${API_BASE_URL}/admin/settings`, {
        method: 'PUT',
        headers: getHeaders(true),
        body: JSON.stringify({ settings }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to update settings');
      }
      return data;
    },

    // Security Administration
    getAuditLogs: async (params = {}) => {
      const queryParams = new URLSearchParams(params).toString();
      const response = await fetch(`${API_BASE_URL}/admin/security/audit-logs?${queryParams}`, {
        headers: getHeaders(true),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch audit logs');
      }
      return data;
    },

    getFailedLogins: async (params = {}) => {
      const queryParams = new URLSearchParams(params).toString();
      const response = await fetch(`${API_BASE_URL}/admin/security/failed-logins?${queryParams}`, {
        headers: getHeaders(true),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch failed logins');
      }
      return data;
    },
  },
};

export { getToken, setToken, removeToken };

