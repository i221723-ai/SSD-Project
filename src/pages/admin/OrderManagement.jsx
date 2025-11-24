import React, { useState, useEffect } from 'react';
import { api } from '../../utils/api';
import toast from 'react-hot-toast';

const OrderManagement = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 });
  const [filters, setFilters] = useState({ status: '', start_date: '', end_date: '' });
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [refundModal, setRefundModal] = useState(null);

  useEffect(() => {
    loadOrders();
  }, [pagination.page, filters]);

  const loadOrders = async () => {
    try {
      setLoading(true);
      const params = {
        page: pagination.page,
        limit: pagination.limit,
        ...filters
      };
      const data = await api.admin.getOrders(params);
      setOrders(data.orders || []);
      setPagination(prev => ({ ...prev, ...data.pagination }));
      setLoading(false);
    } catch (error) {
      console.error('Error loading orders:', error);
      toast.error('Error loading orders');
      setLoading(false);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      await api.admin.updateOrderStatus(orderId, newStatus);
      toast.success('Order status updated');
      loadOrders();
    } catch (error) {
      toast.error(error.message || 'Error updating order status');
    }
  };

  const handleRefund = async (orderId, amount, reason) => {
    try {
      await api.admin.refundOrder(orderId, amount, reason);
      toast.success('Refund processed successfully');
      setRefundModal(null);
      loadOrders();
    } catch (error) {
      toast.error(error.message || 'Error processing refund');
    }
  };

  const loadOrderDetails = async (orderId) => {
    try {
      const order = await api.admin.getOrder(orderId);
      setSelectedOrder(order);
    } catch (error) {
      toast.error('Error loading order details');
    }
  };

  const getStatusBadgeClass = (status) => {
    const classes = {
      pending: 'bg-warning',
      paid: 'bg-info',
      shipped: 'bg-primary',
      delivered: 'bg-success',
      cancelled: 'bg-danger',
      refunded: 'bg-secondary'
    };
    return classes[status] || 'bg-secondary';
  };

  return (
    <div className="p-4">
      <h2 className="mb-4">Order Management</h2>

      {/* Filters */}
      <div className="card mb-4">
        <div className="card-body">
          <div className="row">
            <div className="col-md-3">
              <select
                className="form-control"
                value={filters.status}
                onChange={(e) => handleFilterChange('status', e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>
            <div className="col-md-3">
              <input
                type="date"
                className="form-control"
                placeholder="Start Date"
                value={filters.start_date}
                onChange={(e) => handleFilterChange('start_date', e.target.value)}
              />
            </div>
            <div className="col-md-3">
              <input
                type="date"
                className="form-control"
                placeholder="End Date"
                value={filters.end_date}
                onChange={(e) => handleFilterChange('end_date', e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Order Details Modal */}
      {selectedOrder && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Order #{selectedOrder.id}</h5>
                <button type="button" className="btn-close" onClick={() => setSelectedOrder(null)}></button>
              </div>
              <div className="modal-body">
                <div className="row mb-3">
                  <div className="col-md-6">
                    <strong>Customer:</strong> {selectedOrder.user_name} ({selectedOrder.user_email})
                  </div>
                  <div className="col-md-6">
                    <strong>Total Amount:</strong> ${selectedOrder.total_amount}
                  </div>
                </div>
                <div className="row mb-3">
                  <div className="col-md-6">
                    <strong>Status:</strong> <span className={`badge ${getStatusBadgeClass(selectedOrder.status)}`}>{selectedOrder.status}</span>
                  </div>
                  <div className="col-md-6">
                    <strong>Date:</strong> {new Date(selectedOrder.created_at).toLocaleString()}
                  </div>
                </div>
                <div className="mb-3">
                  <strong>Shipping Address:</strong> {selectedOrder.shipping_address}
                </div>
                <div className="mb-3">
                  <strong>Payment Method:</strong> {selectedOrder.payment_method}
                </div>
                <h6>Order Items:</h6>
                <table className="table table-sm">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Quantity</th>
                      <th>Price</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOrder.items?.map((item, idx) => (
                      <tr key={idx}>
                        <td>{item.title}</td>
                        <td>{item.quantity}</td>
                        <td>${item.price}</td>
                        <td>${(item.quantity * item.price).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setSelectedOrder(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Refund Modal */}
      {refundModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Process Refund</h5>
                <button type="button" className="btn-close" onClick={() => setRefundModal(null)}></button>
              </div>
              <div className="modal-body">
                <div className="mb-3">
                  <label>Refund Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-control"
                    defaultValue={refundModal.total_amount}
                    id="refundAmount"
                  />
                </div>
                <div className="mb-3">
                  <label>Reason</label>
                  <textarea
                    className="form-control"
                    rows="3"
                    id="refundReason"
                    placeholder="Enter refund reason..."
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setRefundModal(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    const amount = parseFloat(document.getElementById('refundAmount').value);
                    const reason = document.getElementById('refundReason').value;
                    handleRefund(refundModal.id, amount, reason);
                  }}
                >
                  Process Refund
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Orders Table */}
      {loading ? (
        <div className="text-center p-5">
          <div className="spinner-border" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      ) : (
        <>
          <div className="table-responsive">
            <table className="table table-striped">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Items</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map(order => (
                  <tr key={order.id}>
                    <td>{order.id}</td>
                    <td>{order.user_name} ({order.user_email})</td>
                    <td>${order.total_amount}</td>
                    <td>{order.item_count}</td>
                    <td>
                      <span className={`badge ${getStatusBadgeClass(order.status)}`}>
                        {order.status}
                      </span>
                    </td>
                    <td>{new Date(order.created_at).toLocaleDateString()}</td>
                    <td>
                      <button className="btn btn-sm btn-info me-1" onClick={() => loadOrderDetails(order.id)}>
                        View
                      </button>
                      <select
                        className="form-select form-select-sm d-inline-block me-1"
                        style={{ width: 'auto' }}
                        value={order.status}
                        onChange={(e) => handleStatusChange(order.id, e.target.value)}
                      >
                        <option value="pending">Pending</option>
                        <option value="paid">Paid</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="refunded">Refunded</option>
                      </select>
                      {order.status !== 'refunded' && (
                        <button
                          className="btn btn-sm btn-danger"
                          onClick={() => setRefundModal(order)}
                        >
                          Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="d-flex justify-content-between align-items-center mt-3">
            <div>
              Showing {((pagination.page - 1) * pagination.limit) + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} orders
            </div>
            <nav>
              <ul className="pagination">
                <li className={`page-item ${pagination.page === 1 ? 'disabled' : ''}`}>
                  <button className="page-link" onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}>
                    Previous
                  </button>
                </li>
                {[...Array(Math.min(pagination.pages, 10))].map((_, i) => (
                  <li key={i + 1} className={`page-item ${pagination.page === i + 1 ? 'active' : ''}`}>
                    <button className="page-link" onClick={() => setPagination(prev => ({ ...prev, page: i + 1 }))}>
                      {i + 1}
                    </button>
                  </li>
                ))}
                <li className={`page-item ${pagination.page === pagination.pages ? 'disabled' : ''}`}>
                  <button className="page-link" onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}>
                    Next
                  </button>
                </li>
              </ul>
            </nav>
          </div>
        </>
      )}
    </div>
  );
};

export default OrderManagement;

