import React, { useState, useEffect } from 'react';
import { api } from '../../utils/api';
import toast from 'react-hot-toast';

const SystemSettings = () => {
  const [settings, setSettings] = useState({
    email: {
      smtp_host: '',
      smtp_port: '',
      smtp_user: '',
      smtp_password: '',
      from_email: '',
      from_name: ''
    },
    payment: {
      stripe_key: '',
      stripe_secret: '',
      paypal_client_id: '',
      paypal_secret: ''
    },
    shipping: {
      default_shipping_cost: '',
      free_shipping_threshold: '',
      shipping_providers: ''
    },
    tax: {
      default_tax_rate: '',
      tax_enabled: true
    },
    currency: {
      default_currency: 'USD',
      currency_symbol: '$'
    },
    notifications: {
      order_notifications: true,
      low_stock_alerts: true,
      email_notifications: true
    }
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const data = await api.admin.getSettings();
      if (data.settings) {
        // Merge with defaults
        setSettings(prev => ({
          ...prev,
          ...data.settings
        }));
      }
      setLoading(false);
    } catch (error) {
      console.error('Error loading settings:', error);
      toast.error('Error loading settings');
      setLoading(false);
    }
  };

  const handleSettingChange = (category, key, value) => {
    setSettings(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        [key]: value
      }
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await api.admin.updateSettings(settings);
      toast.success('Settings saved successfully');
      setSaving(false);
    } catch (error) {
      console.error('Error saving settings:', error);
      toast.error(error.message || 'Error saving settings');
      setSaving(false);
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
        <h2>System Settings</h2>
        <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      {/* Email Configuration */}
      <div className="card mb-4">
        <div className="card-header">
          <h5>Email Configuration</h5>
        </div>
        <div className="card-body">
          <div className="row">
            <div className="col-md-6 mb-3">
              <label>SMTP Host</label>
              <input
                type="text"
                className="form-control"
                value={settings.email.smtp_host || ''}
                onChange={(e) => handleSettingChange('email', 'smtp_host', e.target.value)}
              />
            </div>
            <div className="col-md-6 mb-3">
              <label>SMTP Port</label>
              <input
                type="number"
                className="form-control"
                value={settings.email.smtp_port || ''}
                onChange={(e) => handleSettingChange('email', 'smtp_port', e.target.value)}
              />
            </div>
            <div className="col-md-6 mb-3">
              <label>SMTP User</label>
              <input
                type="text"
                className="form-control"
                value={settings.email.smtp_user || ''}
                onChange={(e) => handleSettingChange('email', 'smtp_user', e.target.value)}
              />
            </div>
            <div className="col-md-6 mb-3">
              <label>SMTP Password</label>
              <input
                type="password"
                className="form-control"
                value={settings.email.smtp_password || ''}
                onChange={(e) => handleSettingChange('email', 'smtp_password', e.target.value)}
              />
            </div>
            <div className="col-md-6 mb-3">
              <label>From Email</label>
              <input
                type="email"
                className="form-control"
                value={settings.email.from_email || ''}
                onChange={(e) => handleSettingChange('email', 'from_email', e.target.value)}
              />
            </div>
            <div className="col-md-6 mb-3">
              <label>From Name</label>
              <input
                type="text"
                className="form-control"
                value={settings.email.from_name || ''}
                onChange={(e) => handleSettingChange('email', 'from_name', e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Payment Gateway Settings */}
      <div className="card mb-4">
        <div className="card-header">
          <h5>Payment Gateway Settings</h5>
        </div>
        <div className="card-body">
          <div className="row">
            <div className="col-md-6 mb-3">
              <label>Stripe Public Key</label>
              <input
                type="text"
                className="form-control"
                value={settings.payment.stripe_key || ''}
                onChange={(e) => handleSettingChange('payment', 'stripe_key', e.target.value)}
              />
            </div>
            <div className="col-md-6 mb-3">
              <label>Stripe Secret Key</label>
                <input
                  type="password"
                  className="form-control"
                  value={settings.payment.stripe_secret || ''}
                  onChange={(e) => handleSettingChange('payment', 'stripe_secret', e.target.value)}
                />
            </div>
            <div className="col-md-6 mb-3">
              <label>PayPal Client ID</label>
              <input
                type="text"
                className="form-control"
                value={settings.payment.paypal_client_id || ''}
                onChange={(e) => handleSettingChange('payment', 'paypal_client_id', e.target.value)}
              />
            </div>
            <div className="col-md-6 mb-3">
              <label>PayPal Secret</label>
              <input
                type="password"
                className="form-control"
                value={settings.payment.paypal_secret || ''}
                onChange={(e) => handleSettingChange('payment', 'paypal_secret', e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Shipping Settings */}
      <div className="card mb-4">
        <div className="card-header">
          <h5>Shipping Settings</h5>
        </div>
        <div className="card-body">
          <div className="row">
            <div className="col-md-4 mb-3">
              <label>Default Shipping Cost ($)</label>
              <input
                type="number"
                step="0.01"
                className="form-control"
                value={settings.shipping.default_shipping_cost || ''}
                onChange={(e) => handleSettingChange('shipping', 'default_shipping_cost', e.target.value)}
              />
            </div>
            <div className="col-md-4 mb-3">
              <label>Free Shipping Threshold ($)</label>
              <input
                type="number"
                step="0.01"
                className="form-control"
                value={settings.shipping.free_shipping_threshold || ''}
                onChange={(e) => handleSettingChange('shipping', 'free_shipping_threshold', e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Tax Configuration */}
      <div className="card mb-4">
        <div className="card-header">
          <h5>Tax Configuration</h5>
        </div>
        <div className="card-body">
          <div className="row">
            <div className="col-md-4 mb-3">
              <label>Default Tax Rate (%)</label>
              <input
                type="number"
                step="0.01"
                className="form-control"
                value={settings.tax.default_tax_rate || ''}
                onChange={(e) => handleSettingChange('tax', 'default_tax_rate', e.target.value)}
              />
            </div>
            <div className="col-md-4 mb-3">
              <label>
                <input
                  type="checkbox"
                  checked={settings.tax.tax_enabled}
                  onChange={(e) => handleSettingChange('tax', 'tax_enabled', e.target.checked)}
                /> Tax Enabled
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Currency/Locale Settings */}
      <div className="card mb-4">
        <div className="card-header">
          <h5>Currency & Locale Settings</h5>
        </div>
        <div className="card-body">
          <div className="row">
            <div className="col-md-4 mb-3">
              <label>Default Currency</label>
              <select
                className="form-control"
                value={settings.currency.default_currency || 'USD'}
                onChange={(e) => handleSettingChange('currency', 'default_currency', e.target.value)}
              >
                <option value="USD">USD - US Dollar</option>
                <option value="EUR">EUR - Euro</option>
                <option value="GBP">GBP - British Pound</option>
                <option value="INR">INR - Indian Rupee</option>
              </select>
            </div>
            <div className="col-md-4 mb-3">
              <label>Currency Symbol</label>
              <input
                type="text"
                className="form-control"
                value={settings.currency.currency_symbol || '$'}
                onChange={(e) => handleSettingChange('currency', 'currency_symbol', e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Notification Settings */}
      <div className="card mb-4">
        <div className="card-header">
          <h5>Notification Settings</h5>
        </div>
        <div className="card-body">
          <div className="row">
            <div className="col-md-4 mb-3">
              <label>
                <input
                  type="checkbox"
                  checked={settings.notifications.order_notifications}
                  onChange={(e) => handleSettingChange('notifications', 'order_notifications', e.target.checked)}
                /> Order Notifications
              </label>
            </div>
            <div className="col-md-4 mb-3">
              <label>
                <input
                  type="checkbox"
                  checked={settings.notifications.low_stock_alerts}
                  onChange={(e) => handleSettingChange('notifications', 'low_stock_alerts', e.target.checked)}
                /> Low Stock Alerts
              </label>
            </div>
            <div className="col-md-4 mb-3">
              <label>
                <input
                  type="checkbox"
                  checked={settings.notifications.email_notifications}
                  onChange={(e) => handleSettingChange('notifications', 'email_notifications', e.target.checked)}
                /> Email Notifications
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SystemSettings;

