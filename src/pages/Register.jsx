import React, { useState } from 'react'
import { Footer, Navbar } from "../components";
import { Link, useNavigate } from 'react-router-dom';
import { api } from "../utils/api";
import { validatePassword, getPasswordStrengthColor } from "../utils/passwordValidation";
import toast from "react-hot-toast";

const Register = () => {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [passwordConfirmation, setPasswordConfirmation] = useState("");
    const [termsAccepted, setTermsAccepted] = useState(false);
    const [passwordValidation, setPasswordValidation] = useState({ isValid: false, errors: [], strength: 'weak' });
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handlePasswordChange = (e) => {
        const newPassword = e.target.value;
        setPassword(newPassword);
        setPasswordValidation(validatePassword(newPassword));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        // Validate password strength
        const validation = validatePassword(password);
        if (!validation.isValid) {
            toast.error("Please fix password errors");
            return;
        }

        // Check password confirmation
        if (password !== passwordConfirmation) {
            toast.error("Passwords do not match");
            return;
        }

        // Check terms acceptance
        if (!termsAccepted) {
            toast.error("Please accept the terms and conditions");
            return;
        }

        setLoading(true);

        try {
            const response = await api.register(name, email, password, passwordConfirmation);
            if (response.emailVerificationRequired) {
                // Store email temporarily for email verification (NO userId since user doesn't exist yet)
                sessionStorage.setItem('pendingVerificationEmail', response.user.email);
                toast.success("Registration initiated. Please verify your email.");
                navigate("/verify-email");
            } else if (response.token) {
                toast.success("Registration successful!");
                navigate("/");
                window.location.reload();
            } else {
                if (response.details && Array.isArray(response.details)) {
                    toast.error(response.error || "Registration failed");
                    response.details.forEach(error => toast.error(error));
                } else {
                    toast.error(response.error || "Registration failed");
                }
            }
        } catch (error) {
            toast.error("An error occurred. Please try again.");
            console.error("Registration error:", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <Navbar />
            <div className="container my-3 py-3">
                <h1 className="text-center">Register</h1>
                <hr />
                <div className="row my-4 h-100">
                    <div className="col-md-4 col-lg-4 col-sm-8 mx-auto">
                        <form onSubmit={handleSubmit}>
                            <div className="form my-3">
                                <label htmlFor="Name">Full Name</label>
                                <input
                                    type="text"
                                    className="form-control"
                                    id="Name"
                                    placeholder="Enter Your Name"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="form my-3">
                                <label htmlFor="Email">Email address</label>
                                <input
                                    type="email"
                                    className="form-control"
                                    id="Email"
                                    placeholder="name@example.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="form my-3">
                                <label htmlFor="Password">Password</label>
                                <input
                                    type="password"
                                    className={`form-control ${password && !passwordValidation.isValid ? 'is-invalid' : password && passwordValidation.isValid ? 'is-valid' : ''}`}
                                    id="Password"
                                    placeholder="Password (min 12 characters)"
                                    value={password}
                                    onChange={handlePasswordChange}
                                    required
                                    minLength={12}
                                />
                                {password && (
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
                                <label htmlFor="PasswordConfirmation">Confirm Password</label>
                                <input
                                    type="password"
                                    className={`form-control ${passwordConfirmation && password !== passwordConfirmation ? 'is-invalid' : passwordConfirmation && password === passwordConfirmation ? 'is-valid' : ''}`}
                                    id="PasswordConfirmation"
                                    placeholder="Confirm Password"
                                    value={passwordConfirmation}
                                    onChange={(e) => setPasswordConfirmation(e.target.value)}
                                    required
                                />
                                {passwordConfirmation && password !== passwordConfirmation && (
                                    <div className="invalid-feedback">Passwords do not match</div>
                                )}
                            </div>
                            <div className="form-check my-3">
                                <input
                                    className="form-check-input"
                                    type="checkbox"
                                    id="terms"
                                    checked={termsAccepted}
                                    onChange={(e) => setTermsAccepted(e.target.checked)}
                                    required
                                />
                                <label className="form-check-label" htmlFor="terms">
                                    I accept the <Link to="/terms" target="_blank">Terms and Conditions</Link>
                                </label>
                            </div>
                            <div className="my-3">
                                <p>Already has an account? <Link to="/login" className="text-decoration-underline text-info">Login</Link> </p>
                            </div>
                            <div className="text-center">
                                <button 
                                    className="my-2 mx-auto btn btn-dark" 
                                    type="submit" 
                                    disabled={loading || !passwordValidation.isValid || !termsAccepted}
                                >
                                    {loading ? "Registering..." : "Register"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
            <Footer />
        </>
    )
}

export default Register