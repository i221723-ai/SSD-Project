import React, { useState, useEffect } from 'react';
import { api } from '../../utils/api';
import toast from 'react-hot-toast';

const AnalyticsDashboard = () => {
  const [salesData, setSalesData] = useState(null);
  const [userData, setUserData] = useState(null);
  const [productData, setProductData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({ start_date: '', end_date: '' });

  useEffect(() => {
    loadAnalytics();
  }, [dateRange]);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      const params = {};
      if (dateRange.start_date) params.start_date = dateRange.start_date;
      if (dateRange.end_date) params.end_date = dateRange.end_date;

      const [sales, users, products] = await Promise.all([
        api.admin.getSalesAnalytics(params),
        api.admin.getUserAnalytics(),
        api.admin.getProductAnalytics()
      ]);

      setSalesData(sales);
      setUserData(users);
      setProductData(products);
      setLoading(false);
    } catch (error) {
      console.error('Error loading analytics:', error);
      toast.error('Error loading analytics');
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center p-5">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2>Analytics & Reports</h2>
        <div className="row">
          <div className="col-md-5">
            <input
              type="date"
              className="form-control"
              value={dateRange.start_date}
              onChange={(e) => setDateRange({ ...dateRange, start_date: e.target.value })}
            />
          </div>
          <div className="col-md-5">
            <input
              type="date"
              className="form-control"
              value={dateRange.end_date}
              onChange={(e) => setDateRange({ ...dateRange, end_date: e.target.value })}
            />
          </div>
          <div className="col-md-2">
            <button className="btn btn-primary" onClick={loadAnalytics}>
              Filter
            </button>
          </div>
        </div>
      </div>

      {/* Sales Analytics */}
      <div className="card mb-4">
        <div className="card-header">
          <h5>Sales Analytics</h5>
        </div>
        <div className="card-body">
          <div className="row">
            <div className="col-md-3">
              <div className="text-center">
                <h3 className="text-primary">${salesData?.total_revenue?.toFixed(2) || '0.00'}</h3>
                <p>Total Revenue</p>
              </div>
            </div>
            <div className="col-md-3">
              <div className="text-center">
                <h3 className="text-success">{salesData?.total_orders || 0}</h3>
                <p>Total Orders</p>
              </div>
            </div>
            <div className="col-md-3">
              <div className="text-center">
                <h3 className="text-info">${salesData?.average_order_value?.toFixed(2) || '0.00'}</h3>
                <p>Average Order Value</p>
              </div>
            </div>
          </div>
          {salesData?.revenue_by_category && salesData.revenue_by_category.length > 0 && (
            <div className="mt-4">
              <h6>Revenue by Category</h6>
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Revenue</th>
                    <th>Orders</th>
                  </tr>
                </thead>
                <tbody>
                  {salesData.revenue_by_category.map((item, idx) => (
                    <tr key={idx}>
                      <td>{item.category}</td>
                      <td>${item.revenue?.toFixed(2)}</td>
                      <td>{item.orders}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* User Analytics */}
      <div className="card mb-4">
        <div className="card-header">
          <h5>User Analytics</h5>
        </div>
        <div className="card-body">
          <div className="row">
            <div className="col-md-4">
              <div className="text-center">
                <h3 className="text-primary">{userData?.total_users || 0}</h3>
                <p>Total Users</p>
              </div>
            </div>
            <div className="col-md-4">
              <div className="text-center">
                <h3 className="text-success">{userData?.active_users || 0}</h3>
                <p>Active Users (with orders)</p>
              </div>
            </div>
          </div>
          {userData?.new_users_by_month && userData.new_users_by_month.length > 0 && (
            <div className="mt-4">
              <h6>New Users by Month</h6>
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>New Users</th>
                  </tr>
                </thead>
                <tbody>
                  {userData.new_users_by_month.map((item, idx) => (
                    <tr key={idx}>
                      <td>{item.month}</td>
                      <td>{item.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Product Analytics */}
      <div className="card mb-4">
        <div className="card-header">
          <h5>Product Analytics</h5>
        </div>
        <div className="card-body">
          {productData?.best_sellers && productData.best_sellers.length > 0 && (
            <div className="mb-4">
              <h6>Best Sellers (Top 10)</h6>
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Units Sold</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {productData.best_sellers.map((item, idx) => (
                    <tr key={idx}>
                      <td>{item.title}</td>
                      <td>{item.category}</td>
                      <td>{item.total_sold}</td>
                      <td>${item.revenue?.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {productData?.low_stock_products && productData.low_stock_products.length > 0 && (
            <div>
              <h6>Low Stock Products</h6>
              <table className="table table-sm table-warning">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Stock Quantity</th>
                  </tr>
                </thead>
                <tbody>
                  {productData.low_stock_products.map((item, idx) => (
                    <tr key={idx}>
                      <td>{item.title}</td>
                      <td>{item.stock_quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AnalyticsDashboard;

