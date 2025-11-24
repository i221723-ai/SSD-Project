const express = require('express');
const router = express.Router();
const rbac = require('../utils/rbac');
const auditLogger = require('../utils/auditLogger');
const security = require('../utils/security');

// Middleware to get database instance
let db = null;
const setDatabase = (database) => {
  db = database;
};

// ==================== USER MANAGEMENT ====================

// Get all users (with pagination and filters)
router.get('/users', rbac.requirePermission('admin:users'), (req, res) => {
  const { page = 1, limit = 20, role, search, is_active } = req.query;
  const offset = (page - 1) * limit;
  let query = 'SELECT id, name, email, role, email_verified, is_active, created_at, updated_at FROM users WHERE 1=1';
  const params = [];

  if (role) {
    query += ' AND role = ?';
    params.push(role);
  }
  if (is_active !== undefined) {
    query += ' AND is_active = ?';
    params.push(is_active === 'true' ? 1 : 0);
  }
  if (search) {
    query += ' AND (name LIKE ? OR email LIKE ?)';
    const searchTerm = `%${search}%`;
    params.push(searchTerm, searchTerm);
  }

  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), parseInt(offset));

  db.all(query, params, (err, users) => {
    if (err) {
      auditLogger.logEvent({
        userId: req.user.id,
        action: 'ADMIN_GET_USERS',
        ipAddress: auditLogger.getClientIP(req),
        status: 'error',
        errorMessage: err.message
      });
      return res.status(500).json({ error: 'Error fetching users' });
    }

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM users WHERE 1=1';
    const countParams = [];
    if (role) {
      countQuery += ' AND role = ?';
      countParams.push(role);
    }
    if (is_active !== undefined) {
      countQuery += ' AND is_active = ?';
      countParams.push(is_active === 'true' ? 1 : 0);
    }
    if (search) {
      countQuery += ' AND (name LIKE ? OR email LIKE ?)';
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm);
    }

    db.get(countQuery, countParams, (err, countResult) => {
      if (err) {
        return res.status(500).json({ error: 'Error counting users' });
      }

      auditLogger.logEvent({
        userId: req.user.id,
        action: 'ADMIN_GET_USERS',
        ipAddress: auditLogger.getClientIP(req),
        status: 'success'
      });

      res.json({
        users,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult.total,
          pages: Math.ceil(countResult.total / limit)
        }
      });
    });
  });
});

// Get single user details
router.get('/users/:id', rbac.requirePermission('admin:users'), (req, res) => {
  const { id } = req.params;

  db.get(
    `SELECT id, name, email, role, email_verified, is_active, failed_login_attempts, 
     locked_until, created_at, updated_at 
     FROM users WHERE id = ?`,
    [id],
    (err, user) => {
      if (err) {
        return res.status(500).json({ error: 'Error fetching user' });
      }
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      auditLogger.logEvent({
        userId: req.user.id,
        action: 'ADMIN_GET_USER',
        ipAddress: auditLogger.getClientIP(req),
        status: 'success',
        metadata: { targetUserId: id }
      });

      res.json(user);
    }
  );
});

// Update user details
router.put('/users/:id', rbac.requirePermission('admin:users'), (req, res) => {
  const { id } = req.params;
  const { name, email, role, is_active } = req.body;

  const updates = [];
  const params = [];

  if (name !== undefined) {
    updates.push('name = ?');
    params.push(security.sanitizeInput(name));
  }
  if (email !== undefined) {
    const emailValidation = security.validateEmail(email);
    if (!emailValidation.isValid) {
      return res.status(400).json({ error: emailValidation.error });
    }
    updates.push('email = ?');
    params.push(emailValidation.email);
  }
  if (role !== undefined) {
    const validRoles = ['customer', 'vendor', 'admin'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }
    updates.push('role = ?');
    params.push(role);
  }
  if (is_active !== undefined) {
    updates.push('is_active = ?');
    params.push(is_active ? 1 : 0);
  }

  if (updates.length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  updates.push('updated_at = CURRENT_TIMESTAMP');
  params.push(id);

  db.run(
    `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
    params,
    function(err) {
      if (err) {
        auditLogger.logEvent({
          userId: req.user.id,
          action: 'ADMIN_UPDATE_USER',
          ipAddress: auditLogger.getClientIP(req),
          status: 'error',
          errorMessage: err.message,
          metadata: { targetUserId: id }
        });
        return res.status(500).json({ error: 'Error updating user' });
      }

      // Update role in user_roles table if role changed
      if (role !== undefined) {
        rbac.setUserRole(id, role, (err) => {
          if (err) console.error('Error updating user role:', err);
        });
      }

      auditLogger.logEvent({
        userId: req.user.id,
        action: 'ADMIN_UPDATE_USER',
        ipAddress: auditLogger.getClientIP(req),
        status: 'success',
        metadata: { targetUserId: id, changes: req.body }
      });

      res.json({ message: 'User updated successfully', changes: this.changes });
    }
  );
});

// Delete user (soft delete by setting is_active = 0)
router.delete('/users/:id', rbac.requirePermission('admin:users'), (req, res) => {
  const { id } = req.params;

  // Prevent deleting yourself
  if (parseInt(id) === req.user.id) {
    return res.status(400).json({ error: 'Cannot delete your own account' });
  }

  db.run(
    'UPDATE users SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [id],
    function(err) {
      if (err) {
        auditLogger.logEvent({
          userId: req.user.id,
          action: 'ADMIN_DELETE_USER',
          ipAddress: auditLogger.getClientIP(req),
          status: 'error',
          errorMessage: err.message,
          metadata: { targetUserId: id }
        });
        return res.status(500).json({ error: 'Error deleting user' });
      }

      auditLogger.logEvent({
        userId: req.user.id,
        action: 'ADMIN_DELETE_USER',
        ipAddress: auditLogger.getClientIP(req),
        status: 'success',
        metadata: { targetUserId: id }
      });

      res.json({ message: 'User deleted successfully' });
    }
  );
});

// Bulk user operations
router.post('/users/bulk', rbac.requirePermission('admin:users'), (req, res) => {
  const { action, user_ids } = req.body;

  if (!action || !Array.isArray(user_ids) || user_ids.length === 0) {
    return res.status(400).json({ error: 'Invalid bulk operation request' });
  }

  const validActions = ['activate', 'deactivate', 'delete'];
  if (!validActions.includes(action)) {
    return res.status(400).json({ error: 'Invalid action' });
  }

  let query;
  if (action === 'activate') {
    query = 'UPDATE users SET is_active = 1, updated_at = CURRENT_TIMESTAMP WHERE id IN (' + user_ids.map(() => '?').join(',') + ')';
  } else if (action === 'deactivate') {
    query = 'UPDATE users SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id IN (' + user_ids.map(() => '?').join(',') + ')';
  } else if (action === 'delete') {
    query = 'UPDATE users SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id IN (' + user_ids.map(() => '?').join(',') + ') AND id != ?';
    user_ids.push(req.user.id); // Prevent deleting yourself
  }

  db.run(query, user_ids, function(err) {
    if (err) {
      auditLogger.logEvent({
        userId: req.user.id,
        action: 'ADMIN_BULK_USER_OPERATION',
        ipAddress: auditLogger.getClientIP(req),
        status: 'error',
        errorMessage: err.message
      });
      return res.status(500).json({ error: 'Error performing bulk operation' });
    }

    auditLogger.logEvent({
      userId: req.user.id,
      action: 'ADMIN_BULK_USER_OPERATION',
      ipAddress: auditLogger.getClientIP(req),
      status: 'success',
      metadata: { action, count: user_ids.length }
    });

    res.json({ message: `Bulk ${action} completed`, affected: this.changes });
  });
});

// ==================== PRODUCT MANAGEMENT ====================

// Get all products (admin view with all details)
router.get('/products', rbac.requirePermission('admin:products'), (req, res) => {
  const { page = 1, limit = 20, category, search, featured } = req.query;
  const offset = (page - 1) * limit;
  let query = 'SELECT * FROM products WHERE 1=1';
  const params = [];

  if (category) {
    query += ' AND category = ?';
    params.push(category);
  }
  if (search) {
    query += ' AND (title LIKE ? OR description LIKE ?)';
    const searchTerm = `%${search}%`;
    params.push(searchTerm, searchTerm);
  }
  if (featured !== undefined) {
    query += ' AND featured = ?';
    params.push(featured === 'true' ? 1 : 0);
  }

  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), parseInt(offset));

  db.all(query, params, (err, products) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching products' });
    }

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM products WHERE 1=1';
    const countParams = [];
    if (category) {
      countQuery += ' AND category = ?';
      countParams.push(category);
    }
    if (search) {
      countQuery += ' AND (title LIKE ? OR description LIKE ?)';
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm);
    }
    if (featured !== undefined) {
      countQuery += ' AND featured = ?';
      countParams.push(featured === 'true' ? 1 : 0);
    }

    db.get(countQuery, countParams, (err, countResult) => {
      if (err) {
        return res.status(500).json({ error: 'Error counting products' });
      }

      res.json({
        products,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult.total,
          pages: Math.ceil(countResult.total / limit)
        }
      });
    });
  });
});

// Add product
router.post('/products', rbac.requirePermission('admin:products'), (req, res) => {
  const { title, price, description, category, image, stock_quantity, featured } = req.body;

  if (!title || !price || !category) {
    return res.status(400).json({ error: 'Title, price, and category are required' });
  }

  db.run(
    `INSERT INTO products (title, price, description, category, image, stock_quantity, featured, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    [
      security.sanitizeInput(title),
      parseFloat(price),
      description ? security.sanitizeInput(description) : null,
      category,
      image || null,
      stock_quantity || 0,
      featured ? 1 : 0
    ],
    function(err) {
      if (err) {
        auditLogger.logEvent({
          userId: req.user.id,
          action: 'ADMIN_CREATE_PRODUCT',
          ipAddress: auditLogger.getClientIP(req),
          status: 'error',
          errorMessage: err.message
        });
        return res.status(500).json({ error: 'Error creating product' });
      }

      auditLogger.logEvent({
        userId: req.user.id,
        action: 'ADMIN_CREATE_PRODUCT',
        ipAddress: auditLogger.getClientIP(req),
        status: 'success',
        metadata: { productId: this.lastID }
      });

      res.status(201).json({
        message: 'Product created successfully',
        product_id: this.lastID
      });
    }
  );
});

// Update product
router.put('/products/:id', rbac.requirePermission('admin:products'), (req, res) => {
  const { id } = req.params;
  const { title, price, description, category, image, stock_quantity, featured } = req.body;

  const updates = [];
  const params = [];

  if (title !== undefined) {
    updates.push('title = ?');
    params.push(security.sanitizeInput(title));
  }
  if (price !== undefined) {
    updates.push('price = ?');
    params.push(parseFloat(price));
  }
  if (description !== undefined) {
    updates.push('description = ?');
    params.push(description ? security.sanitizeInput(description) : null);
  }
  if (category !== undefined) {
    updates.push('category = ?');
    params.push(category);
  }
  if (image !== undefined) {
    updates.push('image = ?');
    params.push(image);
  }
  if (stock_quantity !== undefined) {
    updates.push('stock_quantity = ?');
    params.push(parseInt(stock_quantity));
  }
  if (featured !== undefined) {
    updates.push('featured = ?');
    params.push(featured ? 1 : 0);
  }

  if (updates.length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  params.push(id);

  db.run(
    `UPDATE products SET ${updates.join(', ')} WHERE id = ?`,
    params,
    function(err) {
      if (err) {
        auditLogger.logEvent({
          userId: req.user.id,
          action: 'ADMIN_UPDATE_PRODUCT',
          ipAddress: auditLogger.getClientIP(req),
          status: 'error',
          errorMessage: err.message,
          metadata: { productId: id }
        });
        return res.status(500).json({ error: 'Error updating product' });
      }

      auditLogger.logEvent({
        userId: req.user.id,
        action: 'ADMIN_UPDATE_PRODUCT',
        ipAddress: auditLogger.getClientIP(req),
        status: 'success',
        metadata: { productId: id }
      });

      res.json({ message: 'Product updated successfully' });
    }
  );
});

// Delete product
router.delete('/products/:id', rbac.requirePermission('admin:products'), (req, res) => {
  const { id } = req.params;

  db.run('DELETE FROM products WHERE id = ?', [id], function(err) {
    if (err) {
      auditLogger.logEvent({
        userId: req.user.id,
        action: 'ADMIN_DELETE_PRODUCT',
        ipAddress: auditLogger.getClientIP(req),
        status: 'error',
        errorMessage: err.message,
        metadata: { productId: id }
      });
      return res.status(500).json({ error: 'Error deleting product' });
    }

    auditLogger.logEvent({
      userId: req.user.id,
      action: 'ADMIN_DELETE_PRODUCT',
      ipAddress: auditLogger.getClientIP(req),
      status: 'success',
      metadata: { productId: id }
    });

    res.json({ message: 'Product deleted successfully' });
  });
});

// Approve product (if approval workflow exists)
router.post('/products/:id/approve', rbac.requirePermission('product:approve'), (req, res) => {
  const { id } = req.params;

  db.run(
    'UPDATE products SET approved = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [id],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Error approving product' });
      }

      auditLogger.logEvent({
        userId: req.user.id,
        action: 'ADMIN_APPROVE_PRODUCT',
        ipAddress: auditLogger.getClientIP(req),
        status: 'success',
        metadata: { productId: id }
      });

      res.json({ message: 'Product approved successfully' });
    }
  );
});

// ==================== ORDER MANAGEMENT ====================

// Get all orders
router.get('/orders', rbac.requirePermission('admin:orders'), (req, res) => {
  const { page = 1, limit = 20, status, start_date, end_date } = req.query;
  const offset = (page - 1) * limit;
  let query = `
    SELECT o.*, u.name as user_name, u.email as user_email,
     (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) as item_count
     FROM orders o
     JOIN users u ON o.user_id = u.id
     WHERE 1=1
  `;
  const params = [];

  if (status) {
    query += ' AND o.status = ?';
    params.push(status);
  }
  if (start_date) {
    query += ' AND o.created_at >= ?';
    params.push(start_date);
  }
  if (end_date) {
    query += ' AND o.created_at <= ?';
    params.push(end_date);
  }

  query += ' ORDER BY o.created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), parseInt(offset));

  db.all(query, params, (err, orders) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching orders' });
    }

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM orders WHERE 1=1';
    const countParams = [];
    if (status) {
      countQuery += ' AND status = ?';
      countParams.push(status);
    }
    if (start_date) {
      countQuery += ' AND created_at >= ?';
      countParams.push(start_date);
    }
    if (end_date) {
      countQuery += ' AND created_at <= ?';
      countParams.push(end_date);
    }

    db.get(countQuery, countParams, (err, countResult) => {
      if (err) {
        return res.status(500).json({ error: 'Error counting orders' });
      }

      res.json({
        orders,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult.total,
          pages: Math.ceil(countResult.total / limit)
        }
      });
    });
  });
});

// Get order details
router.get('/orders/:id', rbac.requirePermission('admin:orders'), (req, res) => {
  const { id } = req.params;

  db.get(
    `SELECT o.*, u.name as user_name, u.email as user_email
     FROM orders o
     JOIN users u ON o.user_id = u.id
     WHERE o.id = ?`,
    [id],
    (err, order) => {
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
    }
  );
});

// Update order status
router.put('/orders/:id/status', rbac.requirePermission('admin:orders'), (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const validStatuses = ['pending', 'paid', 'shipped', 'delivered', 'cancelled', 'refunded'];
  if (!status || !validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  db.run(
    'UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [status, id],
    function(err) {
      if (err) {
        auditLogger.logEvent({
          userId: req.user.id,
          action: 'ADMIN_UPDATE_ORDER_STATUS',
          ipAddress: auditLogger.getClientIP(req),
          status: 'error',
          errorMessage: err.message,
          metadata: { orderId: id }
        });
        return res.status(500).json({ error: 'Error updating order status' });
      }

      auditLogger.logEvent({
        userId: req.user.id,
        action: 'ADMIN_UPDATE_ORDER_STATUS',
        ipAddress: auditLogger.getClientIP(req),
        status: 'success',
        metadata: { orderId: id, newStatus: status }
      });

      res.json({ message: 'Order status updated successfully' });
    }
  );
});

// Issue refund
router.post('/orders/:id/refund', rbac.requirePermission('order:refund'), (req, res) => {
  const { id } = req.params;
  const { amount, reason } = req.body;

  // Get order details
  db.get('SELECT * FROM orders WHERE id = ?', [id], (err, order) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching order' });
    }
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const refundAmount = amount || order.total_amount;

    // Update order status to refunded
    db.run(
      'UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      ['refunded', id],
      function(err) {
        if (err) {
          return res.status(500).json({ error: 'Error processing refund' });
        }

        // Log refund in audit log
        auditLogger.logEvent({
          userId: req.user.id,
          action: 'ADMIN_REFUND_ORDER',
          ipAddress: auditLogger.getClientIP(req),
          status: 'success',
          metadata: { orderId: id, amount: refundAmount, reason }
        });

        res.json({
          message: 'Refund processed successfully',
          refund_amount: refundAmount
        });
      }
    );
  });
});

// ==================== ANALYTICS & REPORTS ====================

// Get sales dashboard data
router.get('/analytics/sales', rbac.requirePermission('admin:analytics'), (req, res) => {
  const { start_date, end_date } = req.query;

  let dateFilter = '';
  const params = [];
  if (start_date && end_date) {
    dateFilter = 'WHERE o.created_at >= ? AND o.created_at <= ?';
    params.push(start_date, end_date);
  }

  // Total revenue
  db.get(
    `SELECT COALESCE(SUM(total_amount), 0) as total_revenue, COUNT(*) as total_orders
     FROM orders o ${dateFilter}`,
    params,
    (err, revenue) => {
      if (err) {
        return res.status(500).json({ error: 'Error fetching revenue data' });
      }

      // Revenue by category
      db.all(
        `SELECT p.category, SUM(oi.price * oi.quantity) as revenue, COUNT(DISTINCT o.id) as orders
         FROM order_items oi
         JOIN products p ON oi.product_id = p.id
         JOIN orders o ON oi.order_id = o.id
         ${dateFilter ? dateFilter.replace('o.created_at', 'o.created_at') : ''}
         GROUP BY p.category
         ORDER BY revenue DESC`,
        params,
        (err, revenueByCategory) => {
          if (err) {
            return res.status(500).json({ error: 'Error fetching category revenue' });
          }

          // Average order value
          const avgOrderValue = revenue.total_orders > 0 
            ? revenue.total_revenue / revenue.total_orders 
            : 0;

          res.json({
            total_revenue: revenue.total_revenue,
            total_orders: revenue.total_orders,
            average_order_value: avgOrderValue,
            revenue_by_category: revenueByCategory
          });
        }
      );
    }
  );
});

// Get user engagement metrics
router.get('/analytics/users', rbac.requirePermission('admin:analytics'), (req, res) => {
  // Total users
  db.get('SELECT COUNT(*) as total FROM users', [], (err, totalUsers) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching user data' });
    }

    // Active users (users with orders)
    db.get(
      'SELECT COUNT(DISTINCT user_id) as active FROM orders',
      [],
      (err, activeUsers) => {
        if (err) {
          return res.status(500).json({ error: 'Error fetching active users' });
        }

        // New users by month
        db.all(
          `SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as count
           FROM users
           GROUP BY month
           ORDER BY month DESC
           LIMIT 12`,
          [],
          (err, newUsersByMonth) => {
            if (err) {
              return res.status(500).json({ error: 'Error fetching new users' });
            }

            res.json({
              total_users: totalUsers.total,
              active_users: activeUsers.active,
              new_users_by_month: newUsersByMonth
            });
          }
        );
      }
    );
  });
});

// Get product analytics
router.get('/analytics/products', rbac.requirePermission('admin:analytics'), (req, res) => {
  // Best sellers
  db.all(
    `SELECT p.id, p.title, p.category, SUM(oi.quantity) as total_sold, SUM(oi.price * oi.quantity) as revenue
     FROM order_items oi
     JOIN products p ON oi.product_id = p.id
     GROUP BY p.id
     ORDER BY total_sold DESC
     LIMIT 10`,
    [],
    (err, bestSellers) => {
      if (err) {
        return res.status(500).json({ error: 'Error fetching best sellers' });
      }

      // Low stock products
      db.all(
        'SELECT id, title, stock_quantity FROM products WHERE stock_quantity < 10 ORDER BY stock_quantity ASC',
        [],
        (err, lowStock) => {
          if (err) {
            return res.status(500).json({ error: 'Error fetching low stock products' });
          }

          res.json({
            best_sellers: bestSellers,
            low_stock_products: lowStock
          });
        }
      );
    }
  );
});

// ==================== SYSTEM SETTINGS ====================

// Get system settings
router.get('/settings', rbac.requirePermission('admin:settings'), (req, res) => {
  db.all('SELECT * FROM system_settings ORDER BY category, key', [], (err, settings) => {
    if (err) {
      // If table doesn't exist, return empty array
      if (err.message.includes('no such table')) {
        return res.json({ settings: [] });
      }
      return res.status(500).json({ error: 'Error fetching settings' });
    }

    // Group by category
    const grouped = {};
    settings.forEach(setting => {
      if (!grouped[setting.category]) {
        grouped[setting.category] = {};
      }
      grouped[setting.category][setting.key] = setting.value;
    });

    res.json({ settings: grouped });
  });
});

// Update system settings
router.put('/settings', rbac.requirePermission('admin:settings'), (req, res) => {
  const { settings } = req.body;

  if (!settings || typeof settings !== 'object') {
    return res.status(400).json({ error: 'Invalid settings format' });
  }

  const updates = [];
  const inserts = [];
  const params = [];

  // Process each setting
  Object.keys(settings).forEach(category => {
    Object.keys(settings[category]).forEach(key => {
      const value = settings[category][key];
      inserts.push('(?, ?, ?)');
      params.push(category, key, JSON.stringify(value));
    });
  });

  if (inserts.length === 0) {
    return res.status(400).json({ error: 'No settings to update' });
  }

  // Use INSERT OR REPLACE
  db.run(
    `INSERT OR REPLACE INTO system_settings (category, key, value, updated_at)
     VALUES ${inserts.join(', ')}, CURRENT_TIMESTAMP`,
    params,
    function(err) {
      if (err) {
        auditLogger.logEvent({
          userId: req.user.id,
          action: 'ADMIN_UPDATE_SETTINGS',
          ipAddress: auditLogger.getClientIP(req),
          status: 'error',
          errorMessage: err.message
        });
        return res.status(500).json({ error: 'Error updating settings' });
      }

      auditLogger.logEvent({
        userId: req.user.id,
        action: 'ADMIN_UPDATE_SETTINGS',
        ipAddress: auditLogger.getClientIP(req),
        status: 'success'
      });

      res.json({ message: 'Settings updated successfully' });
    }
  );
});

// ==================== SECURITY ADMINISTRATION ====================

// Get audit logs
router.get('/security/audit-logs', rbac.requirePermission('admin:audit'), (req, res) => {
  const { page = 1, limit = 50, action, user_id, start_date, end_date } = req.query;
  const offset = (page - 1) * limit;
  let query = 'SELECT * FROM audit_logs WHERE 1=1';
  const params = [];

  if (action) {
    query += ' AND action = ?';
    params.push(action);
  }
  if (user_id) {
    query += ' AND user_id = ?';
    params.push(user_id);
  }
  if (start_date) {
    query += ' AND created_at >= ?';
    params.push(start_date);
  }
  if (end_date) {
    query += ' AND created_at <= ?';
    params.push(end_date);
  }

  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), parseInt(offset));

  db.all(query, params, (err, logs) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching audit logs' });
    }

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM audit_logs WHERE 1=1';
    const countParams = [];
    if (action) {
      countQuery += ' AND action = ?';
      countParams.push(action);
    }
    if (user_id) {
      countQuery += ' AND user_id = ?';
      countParams.push(user_id);
    }
    if (start_date) {
      countQuery += ' AND created_at >= ?';
      countParams.push(start_date);
    }
    if (end_date) {
      countQuery += ' AND created_at <= ?';
      countParams.push(end_date);
    }

    db.get(countQuery, countParams, (err, countResult) => {
      if (err) {
        return res.status(500).json({ error: 'Error counting logs' });
      }

      res.json({
        logs,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: countResult.total,
          pages: Math.ceil(countResult.total / limit)
        }
      });
    });
  });
});

// Get failed login attempts
router.get('/security/failed-logins', rbac.requirePermission('admin:audit'), (req, res) => {
  const { page = 1, limit = 50 } = req.query;
  const offset = (page - 1) * limit;

  db.all(
    `SELECT * FROM audit_logs 
     WHERE action = 'LOGIN_ATTEMPT' AND status = 'failed'
     ORDER BY created_at DESC
     LIMIT ? OFFSET ?`,
    [parseInt(limit), parseInt(offset)],
    (err, logs) => {
      if (err) {
        return res.status(500).json({ error: 'Error fetching failed login attempts' });
      }

      res.json({ failed_logins: logs });
    }
  );
});

module.exports = { router, setDatabase };

