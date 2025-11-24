import React, { useState } from 'react';
import { Footer, Navbar } from "../components";
import { useNavigate } from 'react-router-dom';
import { api } from "../utils/api";
import toast from "react-hot-toast";

const VerifyEmail = () => {
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!otp || otp.length !== 6) {
      toast.error("Please enter a valid 6-digit OTP");
      return;
    }

    setLoading(true);

    try {
      // Get email from sessionStorage (set during registration)
      const email = sessionStorage.getItem('pendingVerificationEmail');
      if (!email) {
        toast.error("Session expired. Please register again.");
        navigate("/register");
        return;
      }

      const response = await api.verifyEmail(otp, email);
      if (response.message && response.token) {
        toast.success(response.message);
        sessionStorage.removeItem('pendingVerificationEmail');
        navigate("/");
        window.location.reload();
      } else {
        toast.error(response.error || "Verification failed");
      }
    } catch (error) {
      toast.error(error.message || "An error occurred. Please try again.");
      console.error("Verification error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    setResending(true);
    try {
      const email = sessionStorage.getItem('pendingVerificationEmail');
      if (!email) {
        toast.error("Session expired. Please register again.");
        navigate("/register");
        return;
      }

      const response = await api.resendOTP(email);
      if (response.message) {
        toast.success(response.message);
      } else {
        toast.error(response.error || "Failed to resend OTP");
      }
    } catch (error) {
      toast.error("An error occurred. Please try again.");
    } finally {
      setResending(false);
    }
  };

  return (
    <>
      <Navbar />
      <div className="container my-3 py-3">
        <h1 className="text-center">Verify Your Email</h1>
        <hr />
        <div className="row my-4 h-100">
          <div className="col-md-4 col-lg-4 col-sm-8 mx-auto">
            <div className="alert alert-info">
              <i className="fa fa-info-circle"></i> We've sent a 6-digit OTP to your email address. Please check your inbox.
            </div>
            <form onSubmit={handleSubmit}>
              <div className="my-3">
                <label htmlFor="otp">Enter OTP</label>
                <input
                  type="text"
                  className="form-control text-center"
                  id="otp"
                  placeholder="000000"
                  value={otp}
                  onChange={(e) => {
                    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setOtp(value);
                  }}
                  maxLength={6}
                  required
                  style={{ fontSize: '24px', letterSpacing: '8px' }}
                />
                <small className="form-text text-muted">
                  OTP expires in 15 minutes
                </small>
              </div>
              <div className="text-center">
                <button 
                  className="my-2 mx-auto btn btn-dark" 
                  type="submit" 
                  disabled={loading || otp.length !== 6}
                >
                  {loading ? "Verifying..." : "Verify Email"}
                </button>
              </div>
              <div className="text-center mt-3">
                <button
                  type="button"
                  className="btn btn-link"
                  onClick={handleResendOTP}
                  disabled={resending}
                >
                  {resending ? "Sending..." : "Resend OTP"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default VerifyEmail;

