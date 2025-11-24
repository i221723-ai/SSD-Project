import React, { useState, useEffect } from 'react';
import { Footer, Navbar } from "../components";
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from "../utils/api";
import { validatePassword, getPasswordStrengthColor } from "../utils/passwordValidation";
import toast from "react-hot-toast";

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');
  
  const [newPassword, setNewPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [passwordValidation, setPasswordValidation] = useState({ isValid: false, errors: [], strength: 'weak' });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) {
      toast.error("Invalid reset link");
      navigate("/forgot-password");
    }
  }, [token, navigate]);

  const handlePasswordChange = (e) => {
    const newPass = e.target.value;
    setNewPassword(newPass);
    setPasswordValidation(validatePassword(newPass));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validate password strength
    const validation = validatePassword(newPassword);
    if (!validation.isValid) {
      toast.error("Please fix password errors");
      return;
    }

    // Check password confirmation
    if (newPassword !== passwordConfirmation) {
      toast.error("Passwords do not match");
      return;
    }

    setLoading(true);

    try {
      const response = await api.resetPassword(token, newPassword, passwordConfirmation);
      if (response.message) {
        toast.success(response.message);
        navigate("/login");
      }
    } catch (error) {
      console.error("Reset password error:", error);
      const errorMessage = error.message || "An error occurred. Please try again.";
      toast.error(errorMessage);
      
      // Log debug details if available (for development)
      if (process.env.NODE_ENV !== 'production') {
        console.log("Error details:", error);
      }
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return null;
  }

  return (
    <>
      <Navbar />
      <div className="container my-3 py-3">
        <h1 className="text-center">Reset Password</h1>
        <hr />
        <div className="row my-4 h-100">
          <div className="col-md-4 col-lg-4 col-sm-8 mx-auto">
            <form onSubmit={handleSubmit}>
              <div className="form my-3">
                <label htmlFor="newPassword">New Password</label>
                <input
                  type="password"
                  className={`form-control ${newPassword && !passwordValidation.isValid ? 'is-invalid' : newPassword && passwordValidation.isValid ? 'is-valid' : ''}`}
                  id="newPassword"
                  placeholder="New Password (min 12 characters)"
                  value={newPassword}
                  onChange={handlePasswordChange}
                  required
                  minLength={12}
                />
                {newPassword && (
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
              <div className="form my-3">
                <label htmlFor="passwordConfirmation">Confirm New Password</label>
                <input
                  type="password"
                  className={`form-control ${passwordConfirmation && newPassword !== passwordConfirmation ? 'is-invalid' : passwordConfirmation && newPassword === passwordConfirmation ? 'is-valid' : ''}`}
                  id="passwordConfirmation"
                  placeholder="Confirm New Password"
                  value={passwordConfirmation}
                  onChange={(e) => setPasswordConfirmation(e.target.value)}
                  required
                />
                {passwordConfirmation && newPassword !== passwordConfirmation && (
                  <div className="invalid-feedback">Passwords do not match</div>
                )}
              </div>
              <div className="text-center">
                <button 
                  className="my-2 mx-auto btn btn-dark" 
                  type="submit" 
                  disabled={loading || !passwordValidation.isValid}
                >
                  {loading ? "Resetting..." : "Reset Password"}
                </button>
              </div>
            </form>
            <div className="text-center mt-3">
              <Link to="/login" className="text-decoration-underline text-info">
                <i className="fa fa-arrow-left"></i> Back to Login
              </Link>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default ResetPassword;

