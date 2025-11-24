import React, { useState } from 'react';
import { Footer, Navbar } from "../components";
import { Link } from 'react-router-dom';
import { api } from "../utils/api";
import toast from "react-hot-toast";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await api.forgotPassword(email);
      if (response.message) {
        toast.success(response.message);
        setEmailSent(true);
      } else {
        toast.error(response.error || "Failed to send reset email");
      }
    } catch (error) {
      toast.error("An error occurred. Please try again.");
      console.error("Forgot password error:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navbar />
      <div className="container my-3 py-3">
        <h1 className="text-center">Forgot Password</h1>
        <hr />
        <div className="row my-4 h-100">
          <div className="col-md-4 col-lg-4 col-sm-8 mx-auto">
            {emailSent ? (
              <div className="alert alert-success">
                <h5>Check Your Email</h5>
                <p>If an account exists with that email, a password reset link has been sent. Please check your inbox and follow the instructions.</p>
                <p className="mb-0">The reset link will expire in 1 hour.</p>
              </div>
            ) : (
              <>
                <p className="text-center">Enter your email address and we'll send you a link to reset your password.</p>
                <form onSubmit={handleSubmit}>
                  <div className="my-3">
                    <label htmlFor="email">Email address</label>
                    <input
                      type="email"
                      className="form-control"
                      id="email"
                      placeholder="name@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="text-center">
                    <button 
                      className="my-2 mx-auto btn btn-dark" 
                      type="submit" 
                      disabled={loading}
                    >
                      {loading ? "Sending..." : "Send Reset Link"}
                    </button>
                  </div>
                </form>
              </>
            )}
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

export default ForgotPassword;

