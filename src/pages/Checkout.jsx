import React, { useState, useEffect } from "react";
import { Footer, Navbar } from "../components";
import { useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../utils/api";
import toast from "react-hot-toast";

const Checkout = () => {
  const state = useSelector((state) => state.handleCart);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  // Saved addresses and payment methods
  const [addresses, setAddresses] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  
  // Selected values
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState(null);
  const [useNewPayment, setUseNewPayment] = useState(false);
  
  // Form data for new address (if not using saved)
  const [addressForm, setAddressForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    address: '',
    address2: '',
    country: '',
    state: '',
    zip: ''
  });
  
  // Form data for new payment (if not using saved)
  const [paymentForm, setPaymentForm] = useState({
    cardName: '',
    cardNumber: '',
    expiration: '',
    cvv: ''
  });

  useEffect(() => {
    if (state.length === 0) return;
    
    loadCheckoutData();
  }, [state]);

  const loadCheckoutData = async () => {
    try {
      setLoading(true);
      
      // Check if user is logged in
      const token = localStorage.getItem('token');
      if (!token) {
        toast.error('Please login to checkout');
        navigate('/login');
        return;
      }
      
      // Load addresses and payment methods
      const [addressesData, paymentMethodsData] = await Promise.all([
        api.getAddresses().catch(() => []),
        api.getPaymentMethods().catch(() => [])
      ]);
      
      setAddresses(addressesData);
      setPaymentMethods(paymentMethodsData);
      
      // Set default address if available
      const defaultAddress = addressesData.find(addr => addr.is_default === 1);
      if (defaultAddress) {
        setSelectedAddressId(defaultAddress.id);
      } else if (addressesData.length > 0) {
        setSelectedAddressId(addressesData[0].id);
      }
      
      // Set default payment method if available
      const defaultPayment = paymentMethodsData.find(pm => pm.is_default === 1);
      if (defaultPayment) {
        setSelectedPaymentMethodId(defaultPayment.id);
        setUseNewPayment(false);
      } else if (paymentMethodsData.length > 0) {
        setSelectedPaymentMethodId(paymentMethodsData[0].id);
        setUseNewPayment(false);
      } else {
        setUseNewPayment(true);
      }
    } catch (error) {
      console.error('Error loading checkout data:', error);
      if (error.message.includes('token') || error.message.includes('unauthorized')) {
        toast.error('Please login to checkout');
        navigate('/login');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAddressChange = (e) => {
    const addressId = e.target.value;
    if (addressId === 'new') {
      setSelectedAddressId(null);
    } else {
      setSelectedAddressId(parseInt(addressId));
    }
  };

  const handlePaymentMethodChange = (e) => {
    const methodId = e.target.value;
    if (methodId === 'new') {
      setSelectedPaymentMethodId(null);
      setUseNewPayment(true);
    } else {
      setSelectedPaymentMethodId(parseInt(methodId));
      setUseNewPayment(false);
    }
  };

  const handleAddressFormChange = (e) => {
    const { name, value } = e.target;
    setAddressForm(prev => ({ ...prev, [name]: value }));
  };

  const handlePaymentFormChange = (e) => {
    const { name, value } = e.target;
    setPaymentForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      setSubmitting(true);
      
      // Validate address
      let shippingAddress;
      if (selectedAddressId) {
        const address = addresses.find(addr => addr.id === selectedAddressId);
        shippingAddress = {
          label: address.label,
          firstName: address.first_name,
          lastName: address.last_name,
          phone: address.phone,
          addressLine1: address.address_line1,
          addressLine2: address.address_line2,
          city: address.city,
          state: address.state,
          postalCode: address.postal_code,
          country: address.country
        };
      } else {
        if (!addressForm.firstName || !addressForm.lastName || !addressForm.address || 
            !addressForm.country || !addressForm.state || !addressForm.zip) {
          toast.error('Please fill all required address fields');
          return;
        }
        shippingAddress = {
          label: 'Checkout Address',
          firstName: addressForm.firstName,
          lastName: addressForm.lastName,
          phone: '',
          addressLine1: addressForm.address,
          addressLine2: addressForm.address2,
          city: '',
          state: addressForm.state,
          postalCode: addressForm.zip,
          country: addressForm.country
        };
      }
      
      // Validate payment method
      let paymentMethod;
      if (!useNewPayment && selectedPaymentMethodId) {
        const method = paymentMethods.find(pm => pm.id === selectedPaymentMethodId);
        // Format payment method for backend (as JSON string)
        paymentMethod = JSON.stringify({
          type: method.type,
          paymentMethodId: method.id,
          display: method.type === 'card' 
            ? `${method.card_brand || 'Card'} •••• ${method.card_last4}`
            : method.type === 'digital_wallet'
            ? `${method.digital_wallet_type?.replace('_', ' ').toUpperCase() || 'Digital Wallet'}`
            : `${method.bank_name || 'Bank Transfer'}`
        });
      } else {
        if (!paymentForm.cardName || !paymentForm.cardNumber || !paymentForm.expiration || !paymentForm.cvv) {
          toast.error('Please fill all required payment fields');
          return;
        }
        // Format new payment method for backend (as JSON string)
        paymentMethod = JSON.stringify({
          type: 'card',
          cardHolderName: paymentForm.cardName,
          cardNumber: paymentForm.cardNumber.replace(/\s/g, ''), // Remove spaces
          expiry: paymentForm.expiration,
          cvv: paymentForm.cvv
        });
      }
      
      // Format shipping address for backend (as JSON string)
      const shippingAddressJson = JSON.stringify(shippingAddress);
      
      // Create order
      const order = await api.createOrder(shippingAddressJson, paymentMethod);
      
      if (order.error) {
        throw new Error(order.error);
      }
      
      toast.success('Order placed successfully!');
      // Redirect to home or orders page
      navigate('/');
    } catch (error) {
      console.error('Checkout error:', error);
      toast.error(error.message || 'Failed to place order');
    } finally {
      setSubmitting(false);
    }
  };

  const EmptyCart = () => {
    return (
      <div className="container">
        <div className="row">
          <div className="col-md-12 py-5 bg-light text-center">
            <h4 className="p-3 display-5">No item in Cart</h4>
            <Link to="/" className="btn btn-outline-dark mx-4">
              <i className="fa fa-arrow-left"></i> Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  };

  const ShowCheckout = () => {
    let subtotal = 0;
    let shipping = 30.0;
    let totalItems = 0;
    state.map((item) => {
      return (subtotal += item.price * item.qty);
    });

    state.map((item) => {
      return (totalItems += item.qty);
    });

    if (loading) {
      return (
        <div className="container py-5">
          <div className="text-center">
            <div className="spinner-border" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
            <p className="mt-3">Loading checkout...</p>
          </div>
        </div>
      );
    }

    const selectedAddress = selectedAddressId ? addresses.find(addr => addr.id === selectedAddressId) : null;
    const selectedPayment = !useNewPayment && selectedPaymentMethodId 
      ? paymentMethods.find(pm => pm.id === selectedPaymentMethodId) 
      : null;

    return (
      <>
        <div className="container py-5">
          <div className="row my-4">
            <div className="col-md-5 col-lg-4 order-md-last">
              <div className="card mb-4">
                <div className="card-header py-3 bg-light">
                  <h5 className="mb-0">Order Summary</h5>
                </div>
                <div className="card-body">
                  <ul className="list-group list-group-flush">
                    <li className="list-group-item d-flex justify-content-between align-items-center border-0 px-0 pb-0">
                      Products ({totalItems})<span>${Math.round(subtotal)}</span>
                    </li>
                    <li className="list-group-item d-flex justify-content-between align-items-center px-0">
                      Shipping
                      <span>${shipping}</span>
                    </li>
                    <li className="list-group-item d-flex justify-content-between align-items-center border-0 px-0 mb-3">
                      <div>
                        <strong>Total amount</strong>
                      </div>
                      <span>
                        <strong>${Math.round(subtotal + shipping)}</strong>
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
            
            <div className="col-md-7 col-lg-8">
              <form onSubmit={handleSubmit}>
                {/* Shipping Address Section */}
                <div className="card mb-4">
                  <div className="card-header py-3">
                    <h4 className="mb-0">Shipping Address</h4>
                  </div>
                  <div className="card-body">
                    {addresses.length > 0 && (
                      <div className="mb-3">
                        <label htmlFor="savedAddress" className="form-label">
                          <strong>Select Saved Address</strong>
                        </label>
                        <select
                          className="form-select"
                          id="savedAddress"
                          value={selectedAddressId || 'new'}
                          onChange={handleAddressChange}
                        >
                          {addresses.map((address) => (
                            <option key={address.id} value={address.id}>
                              {address.label} {address.is_default === 1 && '(Default)'} - {address.address_line1}, {address.city}
                            </option>
                          ))}
                          <option value="new">+ Add New Address</option>
                        </select>
                        <Link to="/addresses" className="btn btn-sm btn-outline-primary mt-2">
                          <i className="fa fa-edit"></i> Manage Addresses
                        </Link>
                      </div>
                    )}

                    {(!selectedAddressId || selectedAddressId === 'new') && (
                      <>
                        {addresses.length > 0 && <hr />}
                        <div className="row g-3">
                          <div className="col-sm-6">
                            <label htmlFor="firstName" className="form-label">
                              First name <span className="text-danger">*</span>
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              id="firstName"
                              name="firstName"
                              value={addressForm.firstName}
                              onChange={handleAddressFormChange}
                              required={!selectedAddressId}
                            />
                          </div>

                          <div className="col-sm-6">
                            <label htmlFor="lastName" className="form-label">
                              Last name <span className="text-danger">*</span>
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              id="lastName"
                              name="lastName"
                              value={addressForm.lastName}
                              onChange={handleAddressFormChange}
                              required={!selectedAddressId}
                            />
                          </div>

                          <div className="col-12">
                            <label htmlFor="email" className="form-label">
                              Email <span className="text-danger">*</span>
                            </label>
                            <input
                              type="email"
                              className="form-control"
                              id="email"
                              name="email"
                              value={addressForm.email}
                              onChange={handleAddressFormChange}
                              required={!selectedAddressId}
                              placeholder="you@example.com"
                            />
                          </div>

                          <div className="col-12">
                            <label htmlFor="address" className="form-label">
                              Address <span className="text-danger">*</span>
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              id="address"
                              name="address"
                              value={addressForm.address}
                              onChange={handleAddressFormChange}
                              required={!selectedAddressId}
                              placeholder="1234 Main St"
                            />
                          </div>

                          <div className="col-12">
                            <label htmlFor="address2" className="form-label">
                              Address 2 <span className="text-muted">(Optional)</span>
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              id="address2"
                              name="address2"
                              value={addressForm.address2}
                              onChange={handleAddressFormChange}
                              placeholder="Apartment or suite"
                            />
                          </div>

                          <div className="col-md-5">
                            <label htmlFor="country" className="form-label">
                              Country <span className="text-danger">*</span>
                            </label>
                            <select
                              className="form-select"
                              id="country"
                              name="country"
                              value={addressForm.country}
                              onChange={handleAddressFormChange}
                              required={!selectedAddressId}
                            >
                              <option value="">Choose...</option>
                              <option value="US">United States</option>
                              <option value="IN">India</option>
                              <option value="UK">United Kingdom</option>
                              <option value="CA">Canada</option>
                            </select>
                          </div>

                          <div className="col-md-4">
                            <label htmlFor="state" className="form-label">
                              State <span className="text-danger">*</span>
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              id="state"
                              name="state"
                              value={addressForm.state}
                              onChange={handleAddressFormChange}
                              required={!selectedAddressId}
                              placeholder="State"
                            />
                          </div>

                          <div className="col-md-3">
                            <label htmlFor="zip" className="form-label">
                              Zip <span className="text-danger">*</span>
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              id="zip"
                              name="zip"
                              value={addressForm.zip}
                              onChange={handleAddressFormChange}
                              required={!selectedAddressId}
                              placeholder="Zip"
                            />
                          </div>
                        </div>
                      </>
                    )}

                    {selectedAddress && (
                      <div className="alert alert-info mt-3">
                        <strong>{selectedAddress.label}</strong><br />
                        {selectedAddress.first_name} {selectedAddress.last_name}<br />
                        {selectedAddress.address_line1}<br />
                        {selectedAddress.address_line2 && <>{selectedAddress.address_line2}<br /></>}
                        {selectedAddress.city}, {selectedAddress.state} {selectedAddress.postal_code}<br />
                        {selectedAddress.country}
                      </div>
                    )}
                  </div>
                </div>

                {/* Payment Method Section */}
                <div className="card mb-4">
                  <div className="card-header py-3">
                    <h4 className="mb-0">Payment</h4>
                  </div>
                  <div className="card-body">
                    {paymentMethods.length > 0 && (
                      <div className="mb-3">
                        <label htmlFor="savedPayment" className="form-label">
                          <strong>Select Saved Payment Method</strong>
                        </label>
                        <select
                          className="form-select"
                          id="savedPayment"
                          value={useNewPayment ? 'new' : (selectedPaymentMethodId || 'new')}
                          onChange={handlePaymentMethodChange}
                        >
                          {paymentMethods.map((method) => (
                            <option key={method.id} value={method.id}>
                              {method.type === 'card' && (
                                <>
                                  {method.card_brand ? method.card_brand.toUpperCase() : 'Card'} •••• {method.card_last4}
                                  {method.is_default === 1 && ' (Default)'}
                                </>
                              )}
                              {method.type === 'digital_wallet' && (
                                <>
                                  {method.digital_wallet_type?.replace('_', ' ').toUpperCase() || 'Digital Wallet'}
                                  {method.is_default === 1 && ' (Default)'}
                                </>
                              )}
                              {method.type === 'bank_transfer' && (
                                <>
                                  {method.bank_name || 'Bank Transfer'}
                                  {method.is_default === 1 && ' (Default)'}
                                </>
                              )}
                            </option>
                          ))}
                          <option value="new">+ Use New Payment Method</option>
                        </select>
                        <Link to="/payment-methods" className="btn btn-sm btn-outline-primary mt-2">
                          <i className="fa fa-credit-card"></i> Manage Payment Methods
                        </Link>
                      </div>
                    )}

                    {useNewPayment && (
                      <>
                        {paymentMethods.length > 0 && <hr />}
                        <div className="row gy-3">
                          <div className="col-md-6">
                            <label htmlFor="cc-name" className="form-label">
                              Name on card <span className="text-danger">*</span>
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              id="cc-name"
                              name="cardName"
                              value={paymentForm.cardName}
                              onChange={handlePaymentFormChange}
                              required={useNewPayment}
                              placeholder="Full name as displayed on card"
                            />
                          </div>

                          <div className="col-md-6">
                            <label htmlFor="cc-number" className="form-label">
                              Credit card number <span className="text-danger">*</span>
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              id="cc-number"
                              name="cardNumber"
                              value={paymentForm.cardNumber}
                              onChange={handlePaymentFormChange}
                              required={useNewPayment}
                              placeholder="1234 5678 9012 3456"
                              maxLength="19"
                            />
                          </div>

                          <div className="col-md-6">
                            <label htmlFor="cc-expiration" className="form-label">
                              Expiration (MM/YY) <span className="text-danger">*</span>
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              id="cc-expiration"
                              name="expiration"
                              value={paymentForm.expiration}
                              onChange={handlePaymentFormChange}
                              required={useNewPayment}
                              placeholder="MM/YY"
                              maxLength="5"
                            />
                          </div>

                          <div className="col-md-6">
                            <label htmlFor="cc-cvv" className="form-label">
                              CVV <span className="text-danger">*</span>
                            </label>
                            <input
                              type="text"
                              className="form-control"
                              id="cc-cvv"
                              name="cvv"
                              value={paymentForm.cvv}
                              onChange={handlePaymentFormChange}
                              required={useNewPayment}
                              placeholder="123"
                              maxLength="4"
                            />
                          </div>
                        </div>
                      </>
                    )}

                    {selectedPayment && (
                      <div className="alert alert-info mt-3">
                        <strong>Selected Payment Method:</strong><br />
                        {selectedPayment.type === 'card' && (
                          <>
                            {selectedPayment.card_brand ? selectedPayment.card_brand.toUpperCase() : 'Card'} •••• {selectedPayment.card_last4}<br />
                            {selectedPayment.card_holder_name}<br />
                            Expires: {selectedPayment.expiry_month}/{selectedPayment.expiry_year}
                          </>
                        )}
                        {selectedPayment.type === 'digital_wallet' && (
                          <>
                            {selectedPayment.digital_wallet_type?.replace('_', ' ').toUpperCase() || 'Digital Wallet'}<br />
                            ID: {selectedPayment.digital_wallet_id}
                          </>
                        )}
                        {selectedPayment.type === 'bank_transfer' && (
                          <>
                            {selectedPayment.bank_name || 'Bank Transfer'}<br />
                            Account: ••••XXXX
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <hr className="my-4" />

                <button
                  className="w-100 btn btn-primary btn-lg"
                  type="submit"
                  disabled={submitting}
                >
                  {submitting ? 'Placing Order...' : `Place Order - $${Math.round(subtotal + shipping)}`}
                </button>
              </form>
            </div>
          </div>
        </div>
      </>
    );
  };

  return (
    <>
      <Navbar />
      <div className="container my-3 py-3">
        <h1 className="text-center">Checkout</h1>
        <hr />
        {state.length ? <ShowCheckout /> : <EmptyCart />}
      </div>
      <Footer />
    </>
  );
};

export default Checkout;
