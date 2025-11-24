import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate, Routes, Route } from 'react-router-dom';
import { api } from '../utils/api';
import { Navbar, Footer } from '../components';
import UserManagement from './admin/UserManagement';
import ProductManagement from './admin/ProductManagement';
import OrderManagement from './admin/OrderManagement';
import AnalyticsDashboard from './admin/AnalyticsDashboard';
import SystemSettings from './admin/SystemSettings';
import SecurityAdmin from './admin/SecurityAdmin';
import toast from 'react-hot-toast';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    checkAdminAccess();
  }, []);

  const checkAdminAccess = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        toast.error('Please login to access admin dashboard');
        navigate('/login');
        return;
      }

      const profile = await api.getProfile();
      // Check if user is admin (you may need to adjust this based on your API response)
      if (profile.role !== 'admin') {
        toast.error('Access denied. Admin privileges required.');
        navigate('/');
        return;
      }

      setUser(profile);
      setLoading(false);
    } catch (error) {
      console.error('Error checking admin access:', error);
      toast.error('Error accessing admin dashboard');
      navigate('/');
    }
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <Navbar />
      <div className="container-fluid mt-4">
        <div className="row">
          {/* Sidebar */}
          <div className="col-md-3 col-lg-2 sidebar bg-light p-3" style={{ minHeight: 'calc(100vh - 200px)' }}>
            <h4 className="mb-4">Admin Dashboard</h4>
            <nav className="nav flex-column">
              <NavLink
                to="/admin"
                end
                className={({ isActive }) => `nav-link ${isActive ? 'active bg-primary text-white' : ''}`}
                onClick={() => setActiveTab('dashboard')}
              >
                <i className="fa fa-dashboard mr-2"></i> Dashboard
              </NavLink>
              <NavLink
                to="/admin/users"
                className={({ isActive }) => `nav-link ${isActive ? 'active bg-primary text-white' : ''}`}
                onClick={() => setActiveTab('users')}
              >
                <i className="fa fa-users mr-2"></i> Users
              </NavLink>
              <NavLink
                to="/admin/products"
                className={({ isActive }) => `nav-link ${isActive ? 'active bg-primary text-white' : ''}`}
                onClick={() => setActiveTab('products')}
              >
                <i className="fa fa-box mr-2"></i> Products
              </NavLink>
              <NavLink
                to="/admin/orders"
                className={({ isActive }) => `nav-link ${isActive ? 'active bg-primary text-white' : ''}`}
                onClick={() => setActiveTab('orders')}
              >
                <i className="fa fa-shopping-cart mr-2"></i> Orders
              </NavLink>
              <NavLink
                to="/admin/analytics"
                className={({ isActive }) => `nav-link ${isActive ? 'active bg-primary text-white' : ''}`}
                onClick={() => setActiveTab('analytics')}
              >
                <i className="fa fa-chart-line mr-2"></i> Analytics
              </NavLink>
              <NavLink
                to="/admin/settings"
                className={({ isActive }) => `nav-link ${isActive ? 'active bg-primary text-white' : ''}`}
                onClick={() => setActiveTab('settings')}
              >
                <i className="fa fa-cog mr-2"></i> Settings
              </NavLink>
              <NavLink
                to="/admin/security"
                className={({ isActive }) => `nav-link ${isActive ? 'active bg-primary text-white' : ''}`}
                onClick={() => setActiveTab('security')}
              >
                <i className="fa fa-shield-alt mr-2"></i> Security
              </NavLink>
            </nav>
          </div>

          {/* Main Content */}
          <div className="col-md-9 col-lg-10">
            <Routes>
              <Route index element={<DashboardOverview />} />
              <Route path="users" element={<UserManagement />} />
              <Route path="products" element={<ProductManagement />} />
              <Route path="orders" element={<OrderManagement />} />
              <Route path="analytics" element={<AnalyticsDashboard />} />
              <Route path="settings" element={<SystemSettings />} />
              <Route path="security" element={<SecurityAdmin />} />
            </Routes>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

// Dashboard Overview Component
const DashboardOverview = () => {
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalProducts: 0,
    totalOrders: 0,
    totalRevenue: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardStats();
  }, []);

  const loadDashboardStats = async () => {
    try {
      setLoading(true);
      const [users, products, orders, sales] = await Promise.all([
        api.admin.getUsers({ limit: 1 }),
        api.admin.getProducts({ limit: 1 }),
        api.admin.getOrders({ limit: 1 }),
        api.admin.getSalesAnalytics()
      ]);

      setStats({
        totalUsers: users.pagination?.total || 0,
        totalProducts: products.pagination?.total || 0,
        totalOrders: orders.pagination?.total || 0,
        totalRevenue: sales.total_revenue || 0
      });
      setLoading(false);
    } catch (error) {
      console.error('Error loading dashboard stats:', error);
      toast.error('Error loading dashboard statistics');
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center p-5">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4">
      <h2 className="mb-4">Dashboard Overview</h2>
      <div className="row">
        <div className="col-md-3 mb-4">
          <div className="card bg-primary text-white">
            <div className="card-body">
              <h5 className="card-title">Total Users</h5>
              <h2>{stats.totalUsers}</h2>
            </div>
          </div>
        </div>
        <div className="col-md-3 mb-4">
          <div className="card bg-success text-white">
            <div className="card-body">
              <h5 className="card-title">Total Products</h5>
              <h2>{stats.totalProducts}</h2>
            </div>
          </div>
        </div>
        <div className="col-md-3 mb-4">
          <div className="card bg-info text-white">
            <div className="card-body">
              <h5 className="card-title">Total Orders</h5>
              <h2>{stats.totalOrders}</h2>
            </div>
          </div>
        </div>
        <div className="col-md-3 mb-4">
          <div className="card bg-warning text-white">
            <div className="card-body">
              <h5 className="card-title">Total Revenue</h5>
              <h2>${stats.totalRevenue.toFixed(2)}</h2>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;

