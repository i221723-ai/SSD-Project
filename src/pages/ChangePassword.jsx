import React, { useState } from 'react';
import { Footer, Navbar } from "../components";
import { api } from "../utils/api";
import { validatePassword, getPasswordStrengthColor } from "../utils/passwordValidation";
import toast from "react-hot-toast";
import { useNavigate } from 'react-router-dom';

const ChangePassword = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    oldPassword: '',
    newPassword: '',
    passwordConfirmation: ''
  });
  const [passwordValidation, setPasswordValidation] = useState({ isValid: false, errors: [], strength: 'weak' });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    
    if (name === 'newPassword') {
      setPasswordValidation(validatePassword(value));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.oldPassword || !formData.newPassword || !formData.passwordConfirmation) {
      toast.error('All fields are required');
      return;
    }

    if (formData.newPassword !== formData.passwordConfirmation) {
      toast.error('New passwords do not match');
      return;
    }

    if (!passwordValidation.isValid) {
      toast.error('Please fix password errors');
      return;
    }

    setLoading(true);
    try {
      await api.changePassword(
        formData.oldPassword,
        formData.newPassword,
        formData.passwordConfirmation
      );
      toast.success('Password changed successfully. Please login again.');
      // Logout and redirect to login
      await api.logout();
      navigate('/login');
    } catch (error) {
      console.error('Change password error:', error);
      toast.error(error.message || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navbar />
      <div className="container my-5">
        <div className="row justify-content-center">
          <div className="col-md-6">
            <div className="card">
              <div className="card-header">
                <h3>Change Password</h3>
              </div>
              <div className="card-body">
                <form onSubmit={handleSubmit}>
                  <div className="mb-3">
                    <label htmlFor="oldPassword" className="form-label">Current Password</label>
                    <input
                      type="password"
                      className="form-control"
                      id="oldPassword"
                      name="oldPassword"
                      value={formData.oldPassword}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label htmlFor="newPassword" className="form-label">New Password</label>
                    <input
                      type="password"
                      className={`form-control ${formData.newPassword && !passwordValidation.isValid ? 'is-invalid' : formData.newPassword && passwordValidation.isValid ? 'is-valid' : ''}`}
                      id="newPassword"
                      name="newPassword"
                      value={formData.newPassword}
                      onChange={handleChange}
                      required
                      minLength={12}
                    />
                    {formData.newPassword && (
                      <div className="mt-2">
                        <small className={getPasswordStrengthColor(passwordValidation.strength)}>
                          Password Strength: {passwordValidation.strength.toUpperCase()}
                        </small>
                        {passwordValidation.errors.length > 0 && (
                          <ul className="list-unstyled mt-1 mb-0">
                            {passwordValidation.errors.map((error, index) => (
                              <li key={index} className="text-danger small">{error}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                    <small className="form-text text-muted">
                      Password must be at least 12 characters with uppercase, lowercase, number, and special character
                    </small>
                  </div>

                  <div className="mb-3">
                    <label htmlFor="passwordConfirmation" className="form-label">Confirm New Password</label>
                    <input
                      type="password"
                      className={`form-control ${formData.passwordConfirmation && formData.newPassword !== formData.passwordConfirmation ? 'is-invalid' : formData.passwordConfirmation && formData.newPassword === formData.passwordConfirmation ? 'is-valid' : ''}`}
                      id="passwordConfirmation"
                      name="passwordConfirmation"
                      value={formData.passwordConfirmation}
                      onChange={handleChange}
                      required
                    />
                    {formData.passwordConfirmation && formData.newPassword !== formData.passwordConfirmation && (
                      <div className="invalid-feedback">Passwords do not match</div>
                    )}
                  </div>

                  <div className="d-grid gap-2">
                    <button type="submit" className="btn btn-primary" disabled={loading || !passwordValidation.isValid}>
                      {loading ? 'Changing Password...' : 'Change Password'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => navigate('/profile')}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default ChangePassword;

