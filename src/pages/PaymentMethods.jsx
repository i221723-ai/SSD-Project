import React, { useState, useEffect } from 'react';
import { Footer, Navbar } from "../components";
import { api } from "../utils/api";
import toast from "react-hot-toast";
import { useNavigate } from 'react-router-dom';

const PaymentMethods = () => {
  const navigate = useNavigate();
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    type: 'card',
    cardNumber: '',
    cardHolderName: '',
    expiryMonth: '',
    expiryYear: '',
    expiry: '',
    cvv: '',
    digitalWalletType: '',
    digitalWalletId: '',
    bankName: '',
    bankAccount: '',
    bankRouting: '',
    isDefault: false
  });

  useEffect(() => {
    loadPaymentMethods();
  }, []);

  const loadPaymentMethods = async () => {
    try {
      setLoading(true);
      const data = await api.getPaymentMethods();
      setPaymentMethods(data);
    } catch (error) {
      console.error('Error loading payment methods:', error);
      toast.error('Failed to load payment methods');
      if (error.message.includes('token') || error.message.includes('unauthorized')) {
        navigate('/login');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleEdit = async (method) => {
    try {
      const data = await api.getPaymentMethod(method.id);
      setEditingId(method.id);
      setFormData({
        type: data.type || 'card',
        cardNumber: data.cardNumber || '',
        cardHolderName: data.card_holder_name || '',
        expiryMonth: data.expiry_month || '',
        expiryYear: data.expiry_year || '',
        expiry: data.expiry_month && data.expiry_year 
          ? `${String(data.expiry_month).padStart(2, '0')}/${String(data.expiry_year).substring(2)}`
          : '',
        cvv: '', // Never show CVV
        digitalWalletType: data.digital_wallet_type || '',
        digitalWalletId: data.digital_wallet_id || '',
        bankName: data.bank_name || '',
        bankAccount: data.bankAccount || '',
        bankRouting: data.bankRouting || '',
        isDefault: data.is_default === 1
      });
      setShowForm(true);
    } catch (error) {
      console.error('Error loading payment method:', error);
      toast.error('Failed to load payment method');
    }
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData({
      type: 'card',
      cardNumber: '',
      cardHolderName: '',
      expiryMonth: '',
      expiryYear: '',
      expiry: '',
      cvv: '',
      digitalWalletType: '',
      digitalWalletId: '',
      bankName: '',
      bankAccount: '',
      bankRouting: '',
      isDefault: false
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const submitData = { ...formData };
      
      if (formData.type === 'card') {
        if (!formData.cardNumber || !formData.cardHolderName || (!formData.expiry && (!formData.expiryMonth || !formData.expiryYear)) || !formData.cvv) {
          toast.error('Please fill all required card fields');
          return;
        }
        // Remove expiryMonth/expiryYear if expiry is provided
        if (formData.expiry) {
          delete submitData.expiryMonth;
          delete submitData.expiryYear;
        } else {
          delete submitData.expiry;
        }
      } else if (formData.type === 'digital_wallet') {
        if (!formData.digitalWalletType || !formData.digitalWalletId) {
          toast.error('Please fill all required digital wallet fields');
          return;
        }
      } else if (formData.type === 'bank_transfer') {
        if (!formData.bankName || !formData.bankAccount || !formData.bankRouting) {
          toast.error('Please fill all required bank transfer fields');
          return;
        }
      }

      if (editingId) {
        // For updates, only send fields that can be updated
        const updateData = {
          cardHolderName: submitData.cardHolderName,
          expiryMonth: submitData.expiryMonth,
          expiryYear: submitData.expiryYear,
          expiry: submitData.expiry,
          isDefault: submitData.isDefault
        };
        // Remove undefined fields
        Object.keys(updateData).forEach(key => updateData[key] === undefined && delete updateData[key]);
        await api.updatePaymentMethod(editingId, updateData);
        toast.success('Payment method updated successfully');
      } else {
        await api.addPaymentMethod(submitData);
        toast.success('Payment method added successfully');
      }
      handleCancel();
      loadPaymentMethods();
    } catch (error) {
      console.error('Error saving payment method:', error);
      toast.error(error.message || 'Failed to save payment method');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this payment method?')) {
      return;
    }
    try {
      await api.deletePaymentMethod(id);
      toast.success('Payment method deleted successfully');
      loadPaymentMethods();
    } catch (error) {
      console.error('Error deleting payment method:', error);
      toast.error(error.message || 'Failed to delete payment method');
    }
  };

  const getCardBrandIcon = (brand) => {
    const icons = {
      visa: 'fa-cc-visa',
      mastercard: 'fa-cc-mastercard',
      amex: 'fa-cc-amex',
      discover: 'fa-cc-discover'
    };
    return icons[brand] || 'fa-credit-card';
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="container my-5">
          <div className="text-center">
            <div className="spinner-border" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="container my-5">
        <div className="d-flex justify-content-between align-items-center mb-4">
          <h1>Payment Methods</h1>
          <button
            className="btn btn-primary"
            onClick={() => {
              handleCancel();
              setShowForm(true);
            }}
          >
            <i className="fa fa-plus"></i> Add Payment Method
          </button>
        </div>

        {showForm && (
          <div className="card mb-4">
            <div className="card-header">
              <h5>{editingId ? 'Edit Payment Method' : 'Add New Payment Method'}</h5>
            </div>
            <div className="card-body">
              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label htmlFor="type" className="form-label">Payment Method Type</label>
                  <select
                    className="form-select"
                    id="type"
                    name="type"
                    value={formData.type}
                    onChange={handleChange}
                    required
                    disabled={!!editingId}
                  >
                    <option value="card">Credit/Debit Card</option>
                    <option value="digital_wallet">Digital Wallet</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </select>
                </div>

                {formData.type === 'card' && (
                  <>
                    <div className="mb-3">
                      <label htmlFor="cardNumber" className="form-label">Card Number</label>
                      <input
                        type="text"
                        className="form-control"
                        id="cardNumber"
                        name="cardNumber"
                        value={formData.cardNumber}
                        onChange={handleChange}
                        required={!editingId}
                        disabled={!!editingId}
                        placeholder="1234 5678 9012 3456"
                        maxLength="19"
                      />
                    </div>

                    <div className="mb-3">
                      <label htmlFor="cardHolderName" className="form-label">Card Holder Name</label>
                      <input
                        type="text"
                        className="form-control"
                        id="cardHolderName"
                        name="cardHolderName"
                        value={formData.cardHolderName}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="row">
                      <div className="col-md-6 mb-3">
                        <label htmlFor="expiry" className="form-label">Expiry Date (MM/YY)</label>
                        <input
                          type="text"
                          className="form-control"
                          id="expiry"
                          name="expiry"
                          value={formData.expiry}
                          onChange={handleChange}
                          required={!editingId}
                          placeholder="MM/YY"
                          maxLength="5"
                        />
                      </div>
                      <div className="col-md-6 mb-3">
                        <label htmlFor="cvv" className="form-label">CVV</label>
                        <input
                          type="password"
                          className="form-control"
                          id="cvv"
                          name="cvv"
                          value={formData.cvv}
                          onChange={handleChange}
                          required={!editingId}
                          placeholder="123"
                          maxLength="4"
                        />
                      </div>
                    </div>
                  </>
                )}

                {formData.type === 'digital_wallet' && (
                  <>
                    <div className="mb-3">
                      <label htmlFor="digitalWalletType" className="form-label">Wallet Type</label>
                      <select
                        className="form-select"
                        id="digitalWalletType"
                        name="digitalWalletType"
                        value={formData.digitalWalletType}
                        onChange={handleChange}
                        required
                      >
                        <option value="">Select wallet type</option>
                        <option value="paypal">PayPal</option>
                        <option value="apple_pay">Apple Pay</option>
                        <option value="google_pay">Google Pay</option>
                        <option value="samsung_pay">Samsung Pay</option>
                      </select>
                    </div>

                    <div className="mb-3">
                      <label htmlFor="digitalWalletId" className="form-label">Wallet ID/Email</label>
                      <input
                        type="text"
                        className="form-control"
                        id="digitalWalletId"
                        name="digitalWalletId"
                        value={formData.digitalWalletId}
                        onChange={handleChange}
                        required
                        placeholder="wallet@example.com"
                      />
                    </div>
                  </>
                )}

                {formData.type === 'bank_transfer' && (
                  <>
                    <div className="mb-3">
                      <label htmlFor="bankName" className="form-label">Bank Name</label>
                      <input
                        type="text"
                        className="form-control"
                        id="bankName"
                        name="bankName"
                        value={formData.bankName}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="mb-3">
                      <label htmlFor="bankAccount" className="form-label">Account Number</label>
                      <input
                        type="text"
                        className="form-control"
                        id="bankAccount"
                        name="bankAccount"
                        value={formData.bankAccount}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="mb-3">
                      <label htmlFor="bankRouting" className="form-label">Routing Number</label>
                      <input
                        type="text"
                        className="form-control"
                        id="bankRouting"
                        name="bankRouting"
                        value={formData.bankRouting}
                        onChange={handleChange}
                        required
                      />
                    </div>
                  </>
                )}

                <div className="mb-3 form-check">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    id="isDefault"
                    name="isDefault"
                    checked={formData.isDefault}
                    onChange={handleChange}
                  />
                  <label className="form-check-label" htmlFor="isDefault">
                    Set as default payment method
                  </label>
                </div>

                <div className="d-flex gap-2">
                  <button type="submit" className="btn btn-primary">
                    {editingId ? 'Update Payment Method' : 'Add Payment Method'}
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={handleCancel}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <div className="row">
          {paymentMethods.length === 0 ? (
            <div className="col-12">
              <div className="alert alert-info">
                No payment methods found. Add your first payment method to get started.
              </div>
            </div>
          ) : (
            paymentMethods.map((method) => (
              <div key={method.id} className="col-md-6 mb-3">
                <div className={`card ${method.is_default === 1 ? 'border-primary' : ''}`}>
                  <div className="card-body">
                    {method.is_default === 1 && (
                      <span className="badge bg-primary mb-2">Default</span>
                    )}
                    <h5 className="card-title">
                      {method.type === 'card' && (
                        <>
                          <i className={`fa ${getCardBrandIcon(method.card_brand)} me-2`}></i>
                          {method.card_brand ? method.card_brand.toUpperCase() : 'Card'} •••• {method.card_last4}
                        </>
                      )}
                      {method.type === 'digital_wallet' && (
                        <>
                          <i className="fa fa-mobile me-2"></i>
                          {method.digital_wallet_type ? method.digital_wallet_type.replace('_', ' ').toUpperCase() : 'Digital Wallet'}
                        </>
                      )}
                      {method.type === 'bank_transfer' && (
                        <>
                          <i className="fa fa-university me-2"></i>
                          {method.bank_name || 'Bank Transfer'}
                        </>
                      )}
                    </h5>
                    {method.type === 'card' && (
                      <p className="card-text">
                        <strong>{method.card_holder_name}</strong><br />
                        Expires: {method.expiry_month}/{method.expiry_year}
                      </p>
                    )}
                    {method.type === 'digital_wallet' && (
                      <p className="card-text">
                        ID: {method.digital_wallet_id}
                      </p>
                    )}
                    {method.type === 'bank_transfer' && (
                      <p className="card-text">
                        Account: ••••{method.bank_account_encrypted ? 'XXXX' : 'N/A'}
                      </p>
                    )}
                    <div className="d-flex gap-2">
                      <button
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => handleEdit(method)}
                      >
                        <i className="fa fa-edit"></i> Edit
                      </button>
                      <button
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => handleDelete(method.id)}
                      >
                        <i className="fa fa-trash"></i> Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      <Footer />
    </>
  );
};

export default PaymentMethods;

